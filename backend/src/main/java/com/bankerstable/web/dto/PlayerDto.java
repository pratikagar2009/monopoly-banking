package com.bankerstable.web.dto;

public record PlayerDto(
        String id,
        String userId,
        String name,
        String avatarUrl,
        String tokenEmoji,
        String payCode,
        long balance,
        boolean banker,
        boolean bankrupt) {}
