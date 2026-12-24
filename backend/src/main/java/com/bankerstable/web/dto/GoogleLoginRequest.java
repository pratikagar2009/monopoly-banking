package com.bankerstable.web.dto;

import jakarta.validation.constraints.NotBlank;

/** {@code credential} is the ID token from Google Identity Services. */
public record GoogleLoginRequest(@NotBlank String credential) {}
