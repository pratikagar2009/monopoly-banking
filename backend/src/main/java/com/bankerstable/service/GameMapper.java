package com.bankerstable.service;

import com.bankerstable.model.Game;
import com.bankerstable.model.PartyKind;
import com.bankerstable.model.Player;
import com.bankerstable.model.Txn;
import com.bankerstable.web.dto.GameDto;
import com.bankerstable.web.dto.GameStateDto;
import com.bankerstable.web.dto.PartyDto;
import com.bankerstable.web.dto.PlayerDto;
import com.bankerstable.web.dto.TxnDto;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/** Turns stored rows into what the devices receive. */
final class GameMapper {

    private GameMapper() {}

    static GameStateDto state(Game game, List<Player> players, List<Txn> recent) {
        Map<UUID, String> names = players.stream().collect(Collectors.toMap(Player::getId, Player::getDisplayName));
        return new GameStateDto(
                game(game),
                players.stream().map(GameMapper::player).toList(),
                recent.stream().map(txn -> txn(txn, names)).toList());
    }

    static GameDto game(Game game) {
        return new GameDto(
                game.getId().toString(), game.getCode(), game.getName(), game.getStatus().name(),
                game.getBankBalance(), game.getStartingBalance(), game.getPassGoAmount(),
                game.getFreeParkingPot(), game.isFreeParkingRule(), game.getCurrencySymbol(),
                game.getBankerUserId().toString(), game.getCreatedAt());
    }

    private static PlayerDto player(Player p) {
        return new PlayerDto(
                p.getId().toString(), p.getUserId().toString(), p.getDisplayName(), p.getAvatarUrl(),
                p.getTokenEmoji(), p.getPayCode(), p.getBalance(), p.isBanker(), p.isBankrupt());
    }

    private static TxnDto txn(Txn txn, Map<UUID, String> names) {
        return new TxnDto(
                txn.getId().toString(), txn.getSeq(),
                party(txn.getFromKind(), txn.getFromPlayerId(), names),
                party(txn.getToKind(), txn.getToPlayerId(), names),
                txn.getAmount(), txn.getReason().name(), txn.getNote(),
                txn.isReversed(), txn.getCreatedAt());
    }

    private static PartyDto party(PartyKind kind, UUID playerId, Map<UUID, String> names) {
        return switch (kind) {
            case BANK -> new PartyDto("BANK", null, "The Bank");
            case FREE_PARKING -> new PartyDto("FREE_PARKING", null, "Free Parking");
            case PLAYER -> playerId == null
                    ? new PartyDto("PLAYER", null, "A player")
                    : new PartyDto("PLAYER", playerId.toString(), names.getOrDefault(playerId, "A player"));
        };
    }
}
