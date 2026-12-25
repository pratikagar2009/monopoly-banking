package com.bankerstable.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record DevLoginRequest(
        @NotBlank(message = "Enter your name.") @Size(max = 80, message = "Keep your name under 80 characters.") String name,
        @Size(max = 200, message = "That email is too long.") String email) {}
