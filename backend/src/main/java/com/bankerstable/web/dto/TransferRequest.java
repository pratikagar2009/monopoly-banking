package com.bankerstable.web.dto;

import jakarta.validation.constraints.Positive;

/**
 * {@code from} / {@code to} accept "BANK", "FREE_PARKING", a player id, or a player's pay code
 * (the four characters behind their QR).
 */
public record TransferRequest(
        String from,
        String to,
        @Positive(message = "must be more than zero") long amount,
        String reason,
        String note) {}
