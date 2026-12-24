package com.bankerstable.model;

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
    REVERSAL
}
