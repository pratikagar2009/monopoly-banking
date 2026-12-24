package com.bankerstable.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/** Turns the bearer token into a request-scoped {@link AuthPrincipal}. Never rejects on its own. */
@Component
@Order(1)
public class AuthFilter extends OncePerRequestFilter {

    private final JwtService jwtService;

    public AuthFilter(JwtService jwtService) {
        this.jwtService = jwtService;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.regionMatches(true, 0, "Bearer ", 0, 7)) {
            AuthPrincipal principal = jwtService.parse(header.substring(7).trim());
            if (principal != null) {
                request.setAttribute(AuthPrincipal.REQUEST_ATTRIBUTE, principal);
            }
        }
        chain.doFilter(request, response);
    }
}
