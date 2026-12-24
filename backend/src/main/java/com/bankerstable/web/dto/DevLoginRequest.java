package com.bankerstable.web.dto;

import jakarta.validation.constraints.NotBlank;

public record DevLoginRequest(@NotBlank String name, String email) {}
