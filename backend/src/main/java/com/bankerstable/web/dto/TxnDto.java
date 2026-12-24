package com.bankerstable.web.dto;

import java.time.Instant;

public record TxnDto(
        String id,
        Long seq,
        PartyDto from,
        PartyDto to,
        long amount,
        String reason,
        String note,
        boolean reversed,
        Instant createdAt) {}
