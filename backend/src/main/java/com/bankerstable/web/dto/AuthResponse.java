package com.bankerstable.web.dto;

public record AuthResponse(String token, long expiresInSeconds, UserDto user) {}
