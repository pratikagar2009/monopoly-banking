package com.bankerstable.security;

import java.lang.annotation.*;

/** Injects the signed-in {@link AuthPrincipal}; 401s when there is no valid token. */
@Target(ElementType.PARAMETER)
@Retention(RetentionPolicy.RUNTIME)
@Documented
public @interface Auth {
}
