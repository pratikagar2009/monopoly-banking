package com.bankerstable.service;

import com.bankerstable.model.*;
import com.bankerstable.money.MoneyCatalog;
import com.bankerstable.money.MoneySet;
import com.bankerstable.realtime.GameBroadcaster;
import com.bankerstable.repo.*;
import com.bankerstable.security.AuthPrincipal;
import com.bankerstable.service.Ledger.Entry;
import com.bankerstable.web.ApiException;
import com.bankerstable.web.dto.*;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.function.Predicate;
import java.util.stream.Collectors;

/**
 * The rules of the bank. Every change locks the game row, checks the person asking is
 * allowed to make it, moves money through the {@link Ledger}, and sends the new state
 * to every device at the table.
 */
@Service
public class GameService {

    private static final int RECENT_TXNS = 60;
    private static final int RECENT_GAMES = 50;
    private static final int MAX_PLAYERS = 12;
    private static final int SYMBOL_MAX = 8;

    private final GameRepository games;
    private final PlayerRepository players;
    private final TxnRepository txns;
    private final AppUserRepository users;
    private final Ledger ledger;
    private final GameBroadcaster broadcaster;
    private final MoneyCatalog moneyCatalog;

    GameService(GameRepository games, PlayerRepository players, TxnRepository txns, AppUserRepository users,
                Ledger ledger, GameBroadcaster broadcaster, MoneyCatalog moneyCatalog) {
        this.games = games;
        this.players = players;
        this.txns = txns;
        this.users = users;
        this.ledger = ledger;
        this.broadcaster = broadcaster;
        this.moneyCatalog = moneyCatalog;
    }

    // ------------------------------------------------------------------ setup

    @Transactional
    public GameStateDto createGame(AuthPrincipal principal, CreateGameRequest request) {
        AppUser user = requireUser(principal);
        MoneySet money = moneyCatalog.moneySet();

        Game game = new Game();
        game.setId(UUID.randomUUID());
        game.setCode(unusedCode(games::existsByCode));
        game.setName(textOr(request.name(), "Table " + Instant.now().toString().substring(11, 16)));
        game.setStatus(GameStatus.ACTIVE);
        game.setStartingBalance(amountOr(request.startingBalance(), money.startingCash()));
        game.setBankBalance(amountOr(request.bankBalance(), money.bankFloat()));
        game.setPassGoAmount(amountOr(request.passGoAmount(), money.passGo()));
        String symbol = textOr(request.currencySymbol(), money.symbol());
        game.setCurrencySymbol(symbol.substring(0, Math.min(symbol.length(), SYMBOL_MAX)));
        game.setFreeParkingRule(Boolean.TRUE.equals(request.freeParkingRule()));
        game.setBankerUserId(user.getId());
        // save() returns the instance whose later changes are tracked; the one passed in is not.
        Game saved = games.save(game);

        seat(saved, user, request.tokenEmoji(), true);
        return publish(saved);
    }

    @Transactional
    public GameStateDto joinGame(AuthPrincipal principal, JoinGameRequest request) {
        AppUser user = requireUser(principal);
        Game game = lock(request.code());
        requireActive(game);
        if (players.findByGameIdAndUserId(game.getId(), user.getId()).isPresent()) {
            return state(game);   // re-joining from another device, nothing to change
        }
        seat(game, user, request.tokenEmoji(), false);
        return publish(game);
    }

    /** Gives someone a chair, a playing piece, and their starting cash from the bank. */
    private void seat(Game game, AppUser user, String wantedToken, boolean banker) {
        List<Player> seated = players.findByGameIdOrderByJoinedAtAsc(game.getId());
        if (seated.size() >= MAX_PLAYERS) {
            throw ApiException.conflict("This table is full (" + MAX_PLAYERS + " players).");
        }
        Set<String> taken = seated.stream().map(Player::getTokenEmoji).collect(Collectors.toSet());

        Player player = new Player();
        player.setId(UUID.randomUUID());
        player.setGameId(game.getId());
        player.setUserId(user.getId());
        player.setDisplayName(user.getDisplayName());
        player.setAvatarUrl(user.getAvatarUrl());
        player.setTokenEmoji(Tokens.pick(wantedToken, taken));
        player.setPayCode(unusedCode(code -> players.existsByGameIdAndPayCode(game.getId(), code)));
        player.setBanker(banker);
        Player saved = players.save(player);

        if (game.getStartingBalance() > 0) {
            ledger.pay(game, Party.BANK, Party.of(saved), game.getStartingBalance(),
                    new Entry(TxnReason.STARTING_CASH, "Starting cash", user.getId()));
        }
    }

    // ------------------------------------------------------------------ money

    @Transactional
    public GameStateDto transfer(AuthPrincipal principal, String code, TransferRequest request) {
        Game game = lockActive(code);
        Roster roster = roster(game);
        Player actor = roster.actor(principal);

        Party from = Party.parse(request.from(), roster);
        Party to = Party.parse(request.to(), roster);
        if (from.sameAs(to)) {
            throw ApiException.badRequest("Pick two different sides for the transfer.");
        }
        if (!actor.isBanker() && !from.sameAs(Party.of(actor))) {
            throw ApiException.forbidden("You can only send money from your own wallet.");
        }

        ledger.pay(game, from, to, request.amount(),
                new Entry(TxnReason.fromClient(request.reason()), request.note(), principal.userId()));
        return publish(game);
    }

    @Transactional
    public GameStateDto passGo(AuthPrincipal principal, String code, UUID playerId) {
        Game game = lockActive(code);
        Roster roster = roster(game);
        roster.requireBanker(principal);
        ledger.pay(game, Party.BANK, Party.of(roster.byId(playerId)), game.getPassGoAmount(),
                new Entry(TxnReason.PASS_GO, "Passed GO", principal.userId()));
        return publish(game);
    }

    @Transactional
    public GameStateDto collectFreeParking(AuthPrincipal principal, String code, UUID playerId) {
        Game game = lockActive(code);
        Roster roster = roster(game);
        roster.requireBanker(principal);
        Player winner = roster.byId(playerId);
        if (game.getFreeParkingPot() <= 0) {
            throw ApiException.badRequest("The Free Parking pot is empty.");
        }
        ledger.pay(game, Party.FREE_PARKING, Party.of(winner), game.getFreeParkingPot(),
                new Entry(TxnReason.FREE_PARKING_PAYOUT, "Free Parking pot", principal.userId()));
        return publish(game);
    }

    /** Nothing is ever deleted: undoing pays the money back and marks the original row. */
    @Transactional
    public GameStateDto undo(AuthPrincipal principal, String code, UUID txnId) {
        Game game = lockActive(code);
        Roster roster = roster(game);
        roster.requireBanker(principal);

        Txn original = txns.findById(txnId)
                .filter(t -> t.getGameId().equals(game.getId()))
                .orElseThrow(() -> ApiException.notFound("That transaction isn't in this game."));
        if (original.isReversed()) {
            throw ApiException.conflict("That transaction has already been undone.");
        }
        if (original.getReason() == TxnReason.REVERSAL) {
            throw ApiException.conflict("An undo can't be undone. Make the payment again instead.");
        }

        original.setReversed(true);
        ledger.pay(game,
                party(original.getToKind(), original.getToPlayerId(), roster),
                party(original.getFromKind(), original.getFromPlayerId(), roster),
                original.getAmount(),
                new Entry(TxnReason.REVERSAL, "Undo: " + describe(original), principal.userId(), original.getId()));
        return publish(game);
    }

    // ------------------------------------------------------------ table admin

    @Transactional
    public GameStateDto setBankrupt(AuthPrincipal principal, String code, UUID playerId, boolean bankrupt) {
        Game game = lockActive(code);
        Roster roster = roster(game);
        roster.requireBanker(principal);
        Player player = roster.byId(playerId);

        if (bankrupt && player.getBalance() > 0) {
            ledger.pay(game, Party.of(player), Party.BANK, player.getBalance(),
                    new Entry(TxnReason.FEE, "Bankrupt — cash returned to the bank", principal.userId()));
        }
        player.setBankrupt(bankrupt);
        return publish(game);
    }

    @Transactional
    public GameStateDto endGame(AuthPrincipal principal, String code) {
        Game game = lock(code);
        roster(game).requireBanker(principal);
        if (game.getStatus() != GameStatus.ENDED) {
            game.setStatus(GameStatus.ENDED);
            game.setEndedAt(Instant.now());
        }
        return publish(game);
    }

    // ------------------------------------------------------------------ reads

    @Transactional(readOnly = true)
    public GameStateDto stateByCode(AuthPrincipal principal, String code) {
        Game game = games.findByCode(Codes.normalise(code)).orElseThrow(GameService::noSuchTable);
        if (players.findByGameIdAndUserId(game.getId(), principal.userId()).isEmpty()) {
            throw ApiException.forbidden("Join this table before you can see it.");
        }
        return state(game);
    }

    @Transactional(readOnly = true)
    public List<GameDto> myGames(AuthPrincipal principal) {
        return games.findSeatedAt(principal.userId(), Limit.of(RECENT_GAMES)).stream().map(GameMapper::game).toList();
    }

    // -------------------------------------------------------------- internals

    /** Taking the row lock first means two payments at one table can never overlap. */
    private Game lock(String code) {
        return games.findWithLockByCode(Codes.normalise(code)).orElseThrow(GameService::noSuchTable);
    }

    private Game lockActive(String code) {
        Game game = lock(code);
        requireActive(game);
        return game;
    }

    private static void requireActive(Game game) {
        if (game.getStatus() == GameStatus.ENDED) {
            throw ApiException.conflict("This game has finished, so no more money can move.");
        }
    }

    private static ApiException noSuchTable() {
        return ApiException.notFound("No table with that code.");
    }

    private AppUser requireUser(AuthPrincipal principal) {
        return users.findById(principal.userId())
                .orElseThrow(() -> ApiException.notFound("That account no longer exists."));
    }

    private Roster roster(Game game) {
        return new Roster(players.findByGameIdOrderByJoinedAtAsc(game.getId()));
    }

    private GameStateDto state(Game game) {
        return GameMapper.state(game,
                players.findByGameIdOrderByJoinedAtAsc(game.getId()),
                txns.findByGameIdOrderBySeqDesc(game.getId(), Limit.of(RECENT_TXNS)));
    }

    private GameStateDto publish(Game game) {
        GameStateDto state = state(game);
        broadcaster.publishAfterCommit(state);
        return state;
    }

    private static Party party(PartyKind kind, UUID playerId, Roster roster) {
        return switch (kind) {
            case BANK -> Party.BANK;
            case FREE_PARKING -> Party.FREE_PARKING;
            case PLAYER -> Party.of(roster.byId(playerId));
        };
    }

    private static String describe(Txn txn) {
        String note = txn.getNote();
        return note != null && !note.isBlank() ? note : txn.getReason().name().toLowerCase().replace('_', ' ');
    }

    private static String unusedCode(Predicate<String> taken) {
        for (int attempt = 0; attempt < 25; attempt++) {
            String code = Codes.random(4);
            if (!taken.test(code)) {
                return code;
            }
        }
        return Codes.random(6);
    }

    private static long amountOr(Long value, long fallback) {
        return value == null ? fallback : value;
    }

    private static String textOr(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value.trim();
    }
}
