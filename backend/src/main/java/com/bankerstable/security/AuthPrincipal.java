package com.bankerstable.security;

import java.util.UUID;

/** The signed-in user for the current request. */
public record AuthPrincipal(UUID userId, String email, String displayName) {
    public static final String REQUEST_ATTRIBUTE = "bankersTable.principal";
}
