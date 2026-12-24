package com.bankerstable.web.dto;

import java.time.Instant;

public record GameDto(
        String id,
        String code,
        String name,
        String status,
        long bankBalance,
        long startingBalance,
        long passGoAmount,
        long freeParkingPot,
        boolean freeParkingRule,
        String currencySymbol,
        String bankerUserId,
        Instant createdAt) {}
