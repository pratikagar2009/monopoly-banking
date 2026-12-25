package com.bankerstable.web.dto;

import jakarta.validation.constraints.NotBlank;

public record JoinGameRequest(@NotBlank(message = "Enter the room code.") String code, String tokenEmoji) {}
