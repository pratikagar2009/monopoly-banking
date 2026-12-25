package com.bankerstable.model;

import java.util.Set;

/** Why money moved. Board-agnostic: anything specific to a square goes in the note instead. */
public enum TxnReason {
    STARTING_CASH,
    TRANSFER,
    RENT,
    PASS_GO,
    TAX,
    FEE,
    BONUS,
    FREE_PARKING_PAYOUT,
    REVERSAL;

    private static final Set<TxnReason> CLIENT_MAY_CLAIM = Set.of(TRANSFER, RENT, TAX, FEE, BONUS);

    /** The rest are written by the bank itself, so a payment can't pass itself off as GO money or an undo. */
    public static TxnReason fromClient(String value) {
        if (value != null) {
            for (TxnReason reason : CLIENT_MAY_CLAIM) {
                if (reason.name().equalsIgnoreCase(value.trim())) return reason;
            }
        }
        return TRANSFER;
    }
}
