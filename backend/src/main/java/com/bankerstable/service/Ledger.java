package com.bankerstable.service;

import com.bankerstable.model.Game;
import com.bankerstable.model.Player;
import com.bankerstable.model.Txn;
import com.bankerstable.model.TxnReason;
import com.bankerstable.repo.TxnRepository;
import com.bankerstable.web.ApiException;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * The only place a balance changes. Money leaves one side, arrives at the other, and a row
 * records it, so the table's total never drifts and the history always explains it.
 * Callers hold the lock on the game row.
 */
@Component
class Ledger {

    private static final int NOTE_MAX = 160;

    private final TxnRepository txns;

    Ledger(TxnRepository txns) {
        this.txns = txns;
    }

    /** What a payment was for, and who made it. */
    record Entry(TxnReason reason, String note, UUID actorUserId, UUID reverses) {
        Entry(TxnReason reason, String note, UUID actorUserId) {
            this(reason, note, actorUserId, null);
        }
    }

    void pay(Game game, Party from, Party to, long amount, Entry entry) {
        if (amount <= 0) {
            throw ApiException.badRequest("Enter an amount above zero.");
        }
        withdraw(game, from, amount);
        deposit(game, to, amount);

        Txn txn = new Txn();
        txn.setId(UUID.randomUUID());
        txn.setGameId(game.getId());
        txn.setFromKind(from.kind());
        txn.setFromPlayerId(from.playerId());
        txn.setToKind(to.kind());
        txn.setToPlayerId(to.playerId());
        txn.setAmount(amount);
        txn.setReason(entry.reason());
        txn.setNote(shorten(entry.note()));
        txn.setActorUserId(entry.actorUserId());
        txn.setReversesTxnId(entry.reverses());
        txns.save(txn);
    }

    /** The bank may go below zero: a real box runs out of notes and the game carries on. */
    private void withdraw(Game game, Party from, long amount) {
        switch (from.kind()) {
            case BANK -> game.setBankBalance(game.getBankBalance() - amount);
            case FREE_PARKING -> {
                if (game.getFreeParkingPot() < amount) {
                    throw ApiException.badRequest("The Free Parking pot only holds " + show(game, game.getFreeParkingPot()) + ".");
                }
                game.setFreeParkingPot(game.getFreeParkingPot() - amount);
            }
            case PLAYER -> {
                Player player = from.player();
                if (player.getBalance() < amount) {
                    throw ApiException.badRequest(player.getDisplayName() + " only has " + show(game, player.getBalance()) + ".");
                }
                player.setBalance(player.getBalance() - amount);
            }
        }
    }

    private void deposit(Game game, Party to, long amount) {
        switch (to.kind()) {
            case BANK -> game.setBankBalance(game.getBankBalance() + amount);
            case FREE_PARKING -> game.setFreeParkingPot(game.getFreeParkingPot() + amount);
            case PLAYER -> to.player().setBalance(to.player().getBalance() + amount);
        }
    }

    private static String show(Game game, long amount) {
        return MoneyFormat.format(game.getCurrencySymbol(), amount);
    }

    private static String shorten(String note) {
        if (note == null) return null;
        String trimmed = note.trim();
        return trimmed.length() <= NOTE_MAX ? trimmed : trimmed.substring(0, NOTE_MAX);
    }
}
