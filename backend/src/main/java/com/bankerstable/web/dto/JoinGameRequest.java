package com.bankerstable.web.dto;

import jakarta.validation.constraints.NotBlank;

public record JoinGameRequest(@NotBlank String code, String tokenEmoji) {}
