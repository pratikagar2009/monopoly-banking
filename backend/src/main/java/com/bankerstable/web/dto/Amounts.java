package com.bankerstable.web.dto;

/** Far beyond any board, and far below where a balance could overflow or a browser would round it. */
final class Amounts {

    static final long MAX = 1_000_000_000_000L;
    static final String TOO_BIG = "That amount is too large.";

    private Amounts() {}
}
