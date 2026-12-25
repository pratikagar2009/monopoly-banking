package com.bankerstable.service;

import com.bankerstable.money.MoneyCatalog;
import com.bankerstable.money.MoneySet;
import com.bankerstable.model.*;
import com.bankerstable.realtime.GameBroadcaster;
import com.bankerstable.repo.*;
import com.bankerstable.security.AuthPrincipal;
import com.bankerstable.web.ApiException;
import com.bankerstable.web.dto.*;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Every rupee in the game moves through this class. Each mutation locks the game row,
 * checks the mover is allowed to move it, writes a ledger row, and pushes the new
 * state to every device on the table.
 */
@Service
public class GameService {

    private static final int RECENT_TXN_LIMIT = 60;
    private static final int MAX_PLAYERS = 12;

    private final GameRepository games;
    private final PlayerRepository players;
    private final TxnRepository txns;
    private final AppUserRepository users;
    private final GameBroadcaster broadcaster;
    private final MoneyCatalog moneySets;

    public GameService(GameRepository games, PlayerRepository players, TxnRepository txns, AppUserRepository users,
                       GameBroadcaster broadcaster, MoneyCatalog moneySets) {
        this.games = games;
        this.players = players;
        this.txns = txns;
        this.users = users;
        this.broadcaster = broadcaster;
        this.moneySets = moneySets;
    }

    // ------------------------------------------------------------------ setup

    @Transactional
    public GameStateDto createGame(AuthPrincipal principal, CreateGameRequest request) {
        AppUser user = requireUser(principal);

        MoneySet money = moneySets.moneySet();

        Game game = new Game();
        game.setId(UUID.randomUUID());
        game.setCode(uniqueGameCode());
        game.setName(blankTo(request.name(), "Table " + Instant.now().toString().substring(11, 16)));
        game.setStatus(GameStatus.ACTIVE);
        game.setStartingBalance(positiveOr(request.startingBalance(), money.startingCash()));
        game.setBankBalance(positiveOr(request.bankBalance(), money.bankFloat()));
        game.setPassGoAmount(positiveOr(request.passGoAmount(), money.passGo()));
        game.setCurrencySymbol(trim(blankTo(request.currencySymbol(), money.symbol()), 8));
        game.setFreeParkingRule(Boolean.TRUE.equals(request.freeParkingRule()));
        game.setBankerUserId(user.getId());
        games.save(game);

        seatPlayer(game, user, request.tokenEmoji(), true);
        return publish(state(game));
    }

    @Transactional
    public GameStateDto joinGame(AuthPrincipal principal, JoinGameRequest request) {
        AppUser user = requireUser(principal);
        Game game = lockedGameByCode(request.code());
        if (game.getStatus() == GameStatus.ENDED) {
            throw ApiException.conflict("That game has already finished.");
        }
        Optional<Player> existing = players.findByGameIdAndUserId(game.getId(), user.getId());
        if (existing.isPresent()) {
            return state(game);   // re-joining from another device, nothing to change
        }
        if (players.countByGameId(game.getId()) >= MAX_PLAYERS) {
            throw ApiException.conflict("This table is full (" + MAX_PLAYERS + " players).");
        }
        seatPlayer(game, user, request.tokenEmoji(), false);
        return publish(state(game));
    }

    private void seatPlayer(Game game, AppUser user, String requestedToken, boolean banker) {
        List<Player> seated = players.findByGameIdOrderByJoinedAtAsc(game.getId());
        Set<String> taken = seated.stream().map(Player::getTokenEmoji).collect(Collectors.toSet());

        String token = Tokens.isKnown(requestedToken) && !taken.contains(requestedToken)
                ? requestedToken
                : Tokens.ALL.stream().filter(t -> !taken.contains(t)).findFirst().orElse(Tokens.forIndex(seated.size()));

        Player player = new Player();
        player.setId(UUID.randomUUID());
        player.setGameId(game.getId());
        player.setUserId(user.getId());
        player.setDisplayName(user.getDisplayName());
        player.setAvatarUrl(user.getAvatarUrl());
        player.setTokenEmoji(token);
        player.setPayCode(uniquePayCode(game.getId()));
        player.setBanker(banker);
        player.setBalance(0);
        players.save(player);

        // The bank deals this player in.
        long deal = game.getStartingBalance();
        if (deal > 0) {
            player.setBalance(deal);
            game.setBankBalance(game.getBankBalance() - deal);
            players.save(player);
            games.save(game);
            ledger(game, PartyKind.BANK, null, PartyKind.PLAYER, player.getId(), deal,
                    TxnReason.STARTING_CASH, "Starting cash", user.getId(), null);
        }
    }

    // ------------------------------------------------------------------ money

    @Transactional
    public GameStateDto transfer(AuthPrincipal principal, String gameCode, TransferRequest request) {
        Game game = lockedGameByCode(gameCode);
        requireActive(game);
        List<Player> roster = players.findByGameIdOrderByJoinedAtAsc(game.getId());
        Player actor = actorPlayer(game, roster, principal);

        Party from = resolveParty(roster, request.from());
        Party to = resolveParty(roster, request.to());
        if (from.sameAs(to)) {
            throw ApiException.badRequest("Pick two different sides for the transfer.");
        }
        if (request.amount() <= 0) {
            throw ApiException.badRequest("Enter an amount above zero.");
        }

        boolean bankerActing = actor.isBanker();
        if (!bankerActing && !(from.kind() == PartyKind.PLAYER && from.player().getId().equals(actor.getId()))) {
            throw ApiException.forbidden("You can only send money from your own wallet.");
        }

        TxnReason reason = parseReason(request.reason(), TxnReason.TRANSFER);
        move(game, from, to, request.amount());
        ledger(game, from.kind(), from.playerId(), to.kind(), to.playerId(), request.amount(),
                reason, request.note(), principal.userId(), null);

        return publish(state(game));
    }

    @Transactional
    public GameStateDto passGo(AuthPrincipal principal, String gameCode, UUID playerId) {
        Game game = lockedGameByCode(gameCode);
        requireActive(game);
        List<Player> roster = players.findByGameIdOrderByJoinedAtAsc(game.getId());
        Player actor = actorPlayer(game, roster, principal);
        Player target = roster.stream().filter(p -> p.getId().equals(playerId)).findFirst()
                .orElseThrow(() -> ApiException.notFound("That player isn't at this table."));
        if (!actor.isBanker() && !actor.getId().equals(target.getId())) {
            throw ApiException.forbidden("Only the banker can collect GO for someone else.");
        }
        move(game, Party.bank(), Party.of(target), game.getPassGoAmount());
        ledger(game, PartyKind.BANK, null, PartyKind.PLAYER, target.getId(), game.getPassGoAmount(),
                TxnReason.PASS_GO, "Passed GO", principal.userId(), null);
        return publish(state(game));
    }

    @Transactional
    public GameStateDto collectFreeParking(AuthPrincipal principal, String gameCode, UUID playerId) {
        Game game = lockedGameByCode(gameCode);
        requireActive(game);
        List<Player> roster = players.findByGameIdOrderByJoinedAtAsc(game.getId());
        requireBanker(game, roster, principal);
        Player target = roster.stream().filter(p -> p.getId().equals(playerId)).findFirst()
                .orElseThrow(() -> ApiException.notFound("That player isn't at this table."));
        long pot = game.getFreeParkingPot();
        if (pot <= 0) {
            throw ApiException.badRequest("The Free Parking pot is empty.");
        }
        move(game, Party.freeParking(), Party.of(target), pot);
        ledger(game, PartyKind.FREE_PARKING, null, PartyKind.PLAYER, target.getId(), pot,
                TxnReason.FREE_PARKING_PAYOUT, "Free Parking pot", principal.userId(), null);
        return publish(state(game));
    }

    @Transactional
    public GameStateDto undo(AuthPrincipal principal, String gameCode, UUID txnId) {
        Game game = lockedGameByCode(gameCode);
        List<Player> roster = players.findByGameIdOrderByJoinedAtAsc(game.getId());
        requireBanker(game, roster, principal);

        Txn original = txns.findById(txnId)
                .filter(t -> t.getGameId().equals(game.getId()))
                .orElseThrow(() -> ApiException.notFound("That transaction isn't in this game."));
        if (original.isReversed()) {
            throw ApiException.conflict("That transaction has already been undone.");
        }

        Map<UUID, Player> byId = roster.stream().collect(Collectors.toMap(Player::getId, p -> p));
        Party from = party(original.getFromKind(), original.getFromPlayerId(), byId);
        Party to = party(original.getToKind(), original.getToPlayerId(), byId);

        move(game, to, from, original.getAmount());   // reverse direction
        original.setReversed(true);
        txns.save(original);
        ledger(game, to.kind(), to.playerId(), from.kind(), from.playerId(), original.getAmount(),
                TxnReason.REVERSAL, "Undo: " + describe(original), principal.userId(), original.getId());

        return publish(state(game));
    }

    // ------------------------------------------------------------ table admin

    @Transactional
    public GameStateDto setBankrupt(AuthPrincipal principal, String gameCode, UUID playerId, boolean bankrupt) {
        Game game = lockedGameByCode(gameCode);
        List<Player> roster = players.findByGameIdOrderByJoinedAtAsc(game.getId());
        requireBanker(game, roster, principal);
        Player target = roster.stream().filter(p -> p.getId().equals(playerId)).findFirst()
                .orElseThrow(() -> ApiException.notFound("That player isn't at this table."));

        if (bankrupt) {
            if (target.getBalance() > 0) {
                long remaining = target.getBalance();
                move(game, Party.of(target), Party.bank(), remaining);
                ledger(game, PartyKind.PLAYER, target.getId(), PartyKind.BANK, null, remaining,
                        TxnReason.FEE, "Bankrupt — cash returned to the bank", principal.userId(), null);
            }
        }
        target.setBankrupt(bankrupt);
        players.save(target);
        return publish(state(game));
    }

    @Transactional
    public GameStateDto endGame(AuthPrincipal principal, String gameCode) {
        Game game = lockedGameByCode(gameCode);
        List<Player> roster = players.findByGameIdOrderByJoinedAtAsc(game.getId());
        requireBanker(game, roster, principal);
        game.setStatus(GameStatus.ENDED);
        game.setEndedAt(Instant.now());
        games.save(game);
        return publish(state(game));
    }

    // ------------------------------------------------------------------ reads

    @Transactional(readOnly = true)
    public GameStateDto stateByCode(AuthPrincipal principal, String gameCode) {
        Game game = games.findByCodeIgnoreCase(gameCode)
                .orElseThrow(() -> ApiException.notFound("No table with the code " + gameCode.toUpperCase() + "."));
        players.findByGameIdAndUserId(game.getId(), principal.userId())
                .orElseThrow(() -> ApiException.forbidden("Join this table before you can see it."));
        return state(game);
    }

    @Transactional(readOnly = true)
    public List<GameDto> myGames(AuthPrincipal principal) {
        return players.findAll().stream()
                .filter(p -> p.getUserId().equals(principal.userId()))
                .map(p -> games.findById(p.getGameId()).orElse(null))
                .filter(Objects::nonNull)
                .sorted(Comparator.comparing(Game::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .map(this::gameDto)
                .toList();
    }

    // -------------------------------------------------------------- internals

    private GameStateDto state(Game game) {
        List<Player> roster = players.findByGameIdOrderByJoinedAtAsc(game.getId());
        Map<UUID, Player> playersById = roster.stream().collect(Collectors.toMap(Player::getId, p -> p));

        List<PlayerDto> playerDtos = roster.stream()
                .map(p -> new PlayerDto(
                        p.getId().toString(),
                        p.getUserId().toString(),
                        p.getDisplayName(),
                        p.getAvatarUrl(),
                        p.getTokenEmoji(),
                        p.getPayCode(),
                        p.getBalance(),
                        p.isBanker(),
                        p.isBankrupt()))
                .toList();

        List<TxnDto> ledger = txns.findByGameIdOrderBySeqDesc(game.getId(), Limit.of(RECENT_TXN_LIMIT)).stream()
                .map(t -> txnDto(t, playersById))
                .toList();

        return new GameStateDto(gameDto(game), playerDtos, ledger);
    }

    /** Broadcast after the transaction commits, so nobody ever sees uncommitted money. */
    private GameStateDto publish(GameStateDto state) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    broadcaster.publish(state);
                }
            });
        } else {
            broadcaster.publish(state);
        }
        return state;
    }

    private void move(Game game, Party from, Party to, long amount) {
        if (amount <= 0) {
            throw ApiException.badRequest("Enter an amount above zero.");
        }
        switch (from.kind()) {
            case PLAYER -> {
                Player p = from.player();
                if (p.getBalance() < amount) {
                    throw ApiException.badRequest(p.getDisplayName() + " only has " + display(game, p.getBalance()) + ".");
                }
                p.setBalance(p.getBalance() - amount);
                players.save(p);
            }
            case BANK -> game.setBankBalance(game.getBankBalance() - amount);
            case FREE_PARKING -> {
                if (game.getFreeParkingPot() < amount) {
                    throw ApiException.badRequest("The Free Parking pot only holds "
                            + display(game, game.getFreeParkingPot()) + ".");
                }
                game.setFreeParkingPot(game.getFreeParkingPot() - amount);
            }
        }
        switch (to.kind()) {
            case PLAYER -> {
                Player p = to.player();
                p.setBalance(p.getBalance() + amount);
                players.save(p);
            }
            case BANK -> game.setBankBalance(game.getBankBalance() + amount);
            case FREE_PARKING -> game.setFreeParkingPot(game.getFreeParkingPot() + amount);
        }
        games.save(game);
    }

    private void ledger(Game game, PartyKind fromKind, UUID fromPlayerId, PartyKind toKind, UUID toPlayerId,
                        long amount, TxnReason reason, String note, UUID actorUserId,
                        UUID reversesTxnId) {
        Txn txn = new Txn();
        txn.setId(UUID.randomUUID());
        txn.setGameId(game.getId());
        txn.setFromKind(fromKind);
        txn.setFromPlayerId(fromPlayerId);
        txn.setToKind(toKind);
        txn.setToPlayerId(toPlayerId);
        txn.setAmount(amount);
        txn.setReason(reason);
        txn.setNote(trim(note, 160));
        txn.setActorUserId(actorUserId);
        txn.setReversesTxnId(reversesTxnId);
        txn.setCreatedAt(Instant.now());
        txns.save(txn);
    }

    // --- parties -------------------------------------------------------------

    private record Party(PartyKind kind, Player player) {
        static Party bank() { return new Party(PartyKind.BANK, null); }
        static Party freeParking() { return new Party(PartyKind.FREE_PARKING, null); }
        static Party of(Player p) { return new Party(PartyKind.PLAYER, p); }
        UUID playerId() { return player == null ? null : player.getId(); }
        boolean sameAs(Party other) {
            return kind == other.kind && Objects.equals(playerId(), other.playerId());
        }
    }

    private Party resolveParty(List<Player> roster, String token) {
        if (token == null || token.isBlank()) {
            throw ApiException.badRequest("Say who the money is going to.");
        }
        String value = token.trim();
        if (value.equalsIgnoreCase("BANK")) return Party.bank();
        if (value.equalsIgnoreCase("FREE_PARKING") || value.equalsIgnoreCase("PARKING")) return Party.freeParking();

        Optional<Player> byId = tryUuid(value).flatMap(id -> roster.stream().filter(p -> p.getId().equals(id)).findFirst());
        if (byId.isPresent()) return Party.of(byId.get());

        return roster.stream()
                .filter(p -> p.getPayCode().equalsIgnoreCase(value))
                .findFirst()
                .map(Party::of)
                .orElseThrow(() -> ApiException.notFound("No player here with the code " + value.toUpperCase() + "."));
    }

    private Party party(PartyKind kind, UUID playerId, Map<UUID, Player> byId) {
        return switch (kind) {
            case BANK -> Party.bank();
            case FREE_PARKING -> Party.freeParking();
            case PLAYER -> {
                Player p = byId.get(playerId);
                if (p == null) throw ApiException.conflict("That player has left the table.");
                yield Party.of(p);
            }
        };
    }

    // --- guards --------------------------------------------------------------

    private Game lockedGameByCode(String code) {
        Game game = games.findByCodeIgnoreCase(code.trim())
                .orElseThrow(() -> ApiException.notFound("No table with the code " + code.trim().toUpperCase() + "."));
        return games.findWithLockById(game.getId()).orElseThrow(() -> ApiException.notFound("That table is gone."));
    }

    private void requireActive(Game game) {
        if (game.getStatus() == GameStatus.ENDED) {
            throw ApiException.conflict("This game has finished — no more money can move.");
        }
    }

    private Player actorPlayer(Game game, List<Player> roster, AuthPrincipal principal) {
        return roster.stream().filter(p -> p.getUserId().equals(principal.userId())).findFirst()
                .orElseThrow(() -> ApiException.forbidden("You aren't seated at this table."));
    }

    private Player requireBanker(Game game, List<Player> roster, AuthPrincipal principal) {
        Player actor = actorPlayer(game, roster, principal);
        if (!actor.isBanker()) {
            throw ApiException.forbidden("Only the banker can do that.");
        }
        return actor;
    }

    private AppUser requireUser(AuthPrincipal principal) {
        return users.findById(principal.userId())
                .orElseThrow(() -> ApiException.notFound("That account no longer exists."));
    }

    // --- mapping -------------------------------------------------------------

    private GameDto gameDto(Game game) {
        return new GameDto(
                game.getId().toString(), game.getCode(), game.getName(), game.getStatus().name(),
                game.getBankBalance(), game.getStartingBalance(), game.getPassGoAmount(),
                game.getFreeParkingPot(), game.isFreeParkingRule(), game.getCurrencySymbol(),
                game.getBankerUserId().toString(), game.getCreatedAt());
    }

    private TxnDto txnDto(Txn txn, Map<UUID, Player> playersById) {
        return new TxnDto(
                txn.getId().toString(), txn.getSeq(),
                partyDto(txn.getFromKind(), txn.getFromPlayerId(), playersById),
                partyDto(txn.getToKind(), txn.getToPlayerId(), playersById),
                txn.getAmount(), txn.getReason().name(), txn.getNote(),
                txn.isReversed(), txn.getCreatedAt());
    }

    private PartyDto partyDto(PartyKind kind, UUID playerId, Map<UUID, Player> playersById) {
        return switch (kind) {
            case BANK -> new PartyDto("BANK", null, "The Bank");
            case FREE_PARKING -> new PartyDto("FREE_PARKING", null, "Free Parking");
            case PLAYER -> {
                Player p = playerId == null ? null : playersById.get(playerId);
                yield new PartyDto("PLAYER", playerId == null ? null : playerId.toString(),
                        p == null ? "A player" : p.getDisplayName());
            }
        };
    }

    private String describe(Txn txn) {
        String note = txn.getNote();
        return note != null && !note.isBlank() ? note : txn.getReason().name().toLowerCase().replace('_', ' ');
    }

    /** Money the way this table writes it, for messages the player reads. */
    private String display(Game game, long amount) {
        String symbol = game.getCurrencySymbol();
        return RUPEE.equals(symbol) ? RUPEE + indianGrouping(amount) : symbol + " " + String.format("%,d", amount);
    }

    private static final String RUPEE = "\u20B9";

    /** 1500000 -> 15,00,000: the last three digits, then pairs. */
    static String indianGrouping(long amount) {
        String digits = Long.toString(Math.abs(amount));
        String sign = amount < 0 ? "-" : "";
        if (digits.length() <= 3) return sign + digits;
        int split = digits.length() - 3;
        String head = digits.substring(0, split).replaceAll("(?<=\\d)(?=(\\d\\d)+$)", ",");
        return sign + head + "," + digits.substring(split);
    }

    // --- small helpers -------------------------------------------------------

    private String uniqueGameCode() {
        for (int attempt = 0; attempt < 25; attempt++) {
            String code = Codes.random(4);
            if (!games.existsByCode(code)) {
                return code;
            }
        }
        return Codes.random(6);
    }

    private String uniquePayCode(UUID gameId) {
        for (int attempt = 0; attempt < 25; attempt++) {
            String code = Codes.random(4);
            if (!players.existsByGameIdAndPayCode(gameId, code)) {
                return code;
            }
        }
        return Codes.random(6);
    }

    private static TxnReason parseReason(String value, TxnReason fallback) {
        if (value == null || value.isBlank()) return fallback;
        try {
            return TxnReason.valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return fallback;
        }
    }

    private static long positiveOr(Long value, long fallback) {
        return value != null && value >= 0 ? value : fallback;
    }

    private static String blankTo(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value.trim();
    }

    private static String trim(String value, int max) {
        if (value == null) return null;
        String v = value.trim();
        return v.length() <= max ? v : v.substring(0, max);
    }

    private static Optional<UUID> tryUuid(String value) {
        try {
            return Optional.of(UUID.fromString(value));
        } catch (IllegalArgumentException e) {
            return Optional.empty();
        }
    }

    public static UUID uuid(String value, String what) {
        return tryUuid(value).orElseThrow(() -> ApiException.badRequest("That isn't a valid " + what + "."));
    }
}
