package com.bankerstable.ratelimit;

import com.bankerstable.security.AuthPrincipal;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/**
 * Turns away callers who ask too often, before the request reaches the database. Runs after
 * AuthFilter: someone signed in is counted by account, so twelve phones on one Wi-Fi don't share
 * an allowance, and anyone else is counted by address.
 *
 * The limits sit well above the fastest real table. The first number is how many can come at
 * once, the second how many a minute after that.
 */
@Component
@Order(2)
public class RateLimitFilter extends OncePerRequestFilter {

    private final TokenBuckets reads = limit(120, 240);
    private final TokenBuckets payments = limit(30, 60);
    private final TokenBuckets newTables = limit(10, 0.5);
    private final TokenBuckets signIns = limit(20, 20);
    private final TokenBuckets connections = limit(60, 120);
    /** Spent only by naming a table that doesn't exist, which is what hunting for room codes looks like. */
    private final TokenBuckets wrongCodes = limit(10, 10);

    private final ClientAddress clientAddress;
    private final ObjectMapper mapper;

    RateLimitFilter(ClientAddress clientAddress, ObjectMapper mapper) {
        this.clientAddress = clientAddress;
        this.mapper = mapper;
    }

    private static TokenBuckets limit(int burst, double perMinute) {
        return new TokenBuckets(burst, perMinute, System::nanoTime);
    }

    /** The web app's own files are static, and the host polls the health check. */
    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = path(request);
        return !(path.startsWith("/api/") || path.equals("/ws")) || path.equals("/api/health");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = path(request);
        String caller = caller(request);
        boolean namesTable = path.startsWith("/api/games/");

        int wait = bucketFor(request.getMethod(), path).spend(caller);
        if (wait == 0 && namesTable) {
            wait = wrongCodes.secondsUntilAllowed(caller);
        }
        if (wait > 0) {
            refuse(response, wait);
            return;
        }

        chain.doFilter(request, response);

        if (namesTable && response.getStatus() == HttpStatus.NOT_FOUND.value()) {
            wrongCodes.spend(caller);
        }
    }

    private TokenBuckets bucketFor(String method, String path) {
        if (path.equals("/ws")) return connections;
        if (!method.equals("POST")) return reads;
        if (path.startsWith("/api/auth/")) return signIns;
        if (path.equals("/api/games")) return newTables;
        return payments;
    }

    private String caller(HttpServletRequest request) {
        return request.getAttribute(AuthPrincipal.REQUEST_ATTRIBUTE) instanceof AuthPrincipal principal
                ? "user:" + principal.userId()
                : "ip:" + clientAddress.of(request);
    }

    private static String path(HttpServletRequest request) {
        return request.getServletPath();
    }

    private void refuse(HttpServletResponse response, int wait) throws IOException {
        response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(wait));
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        mapper.writeValue(response.getWriter(), Map.of(
                "error", "That’s too many requests at once. Try again in " + wait + (wait == 1 ? " second." : " seconds."),
                "status", HttpStatus.TOO_MANY_REQUESTS.value()));
    }
}
