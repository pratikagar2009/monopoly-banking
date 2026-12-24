package com.bankerstable.web.dto;

public record CreateGameRequest(
        String name,
        Long startingBalance,
        Long bankBalance,
        Long passGoAmount,
        Boolean freeParkingRule,
        String currencySymbol,
        String tokenEmoji) {}
