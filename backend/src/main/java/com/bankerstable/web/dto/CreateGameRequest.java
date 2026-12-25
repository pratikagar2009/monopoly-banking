package com.bankerstable.web.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

/** Anything left out falls back to the server's money file. */
public record CreateGameRequest(
        @Size(max = 80, message = "Keep the table name under 80 characters.") String name,
        @PositiveOrZero(message = "Starting cash can't be negative.") @Max(value = Amounts.MAX, message = Amounts.TOO_BIG) Long startingBalance,
        @PositiveOrZero(message = "The bank float can't be negative.") @Max(value = Amounts.MAX, message = Amounts.TOO_BIG) Long bankBalance,
        @PositiveOrZero(message = "GO money can't be negative.") @Max(value = Amounts.MAX, message = Amounts.TOO_BIG) Long passGoAmount,
        Boolean freeParkingRule,
        String currencySymbol,
        String tokenEmoji) {}
