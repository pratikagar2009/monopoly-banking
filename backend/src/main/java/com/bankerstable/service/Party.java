package com.bankerstable.service;

import com.bankerstable.model.PartyKind;
import com.bankerstable.model.Player;
import com.bankerstable.web.ApiException;

import java.util.Objects;
import java.util.UUID;

/** One side of a payment: the bank, the Free Parking pot, or a player. */
record Party(PartyKind kind, Player player) {

    static final Party BANK = new Party(PartyKind.BANK, null);
    static final Party FREE_PARKING = new Party(PartyKind.FREE_PARKING, null);

    static Party of(Player player) {
        return new Party(PartyKind.PLAYER, player);
    }

    /** Reads what a client sent: "BANK", "FREE_PARKING", a player id, or a pay code. */
    static Party parse(String value, Roster roster) {
        if (value == null || value.isBlank()) {
            throw ApiException.badRequest("Say who the money is going to.");
        }
        String wanted = value.trim();
        return switch (wanted.toUpperCase()) {
            case "BANK" -> BANK;
            case "FREE_PARKING" -> FREE_PARKING;
            default -> of(roster.byIdOrPayCode(wanted));
        };
    }

    UUID playerId() {
        return player == null ? null : player.getId();
    }

    boolean sameAs(Party other) {
        return kind == other.kind && Objects.equals(playerId(), other.playerId());
    }
}
