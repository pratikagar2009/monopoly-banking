package com.bankerstable.auth;

import com.bankerstable.config.AppProperties;
import com.bankerstable.model.AppUser;
import com.bankerstable.repo.AppUserRepository;
import com.bankerstable.security.Auth;
import com.bankerstable.security.AuthPrincipal;
import com.bankerstable.security.JwtService;
import com.bankerstable.web.ApiException;
import com.bankerstable.web.dto.*;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final GoogleTokenVerifier googleVerifier;
    private final UserService userService;
    private final JwtService jwtService;
    private final AppUserRepository users;
    private final AppProperties props;

    public AuthController(GoogleTokenVerifier googleVerifier, UserService userService, JwtService jwtService,
                          AppUserRepository users, AppProperties props) {
        this.googleVerifier = googleVerifier;
        this.userService = userService;
        this.jwtService = jwtService;
        this.users = users;
        this.props = props;
    }

    @GetMapping("/config")
    public Map<String, Object> config() {
        return Map.of(
                "googleClientId", props.getGoogle().getClientId(),
                "googleEnabled", !props.getGoogle().getClientId().isBlank(),
                "devLoginEnabled", props.isDevLoginEnabled());
    }

    @PostMapping("/google")
    public AuthResponse google(@Valid @RequestBody GoogleLoginRequest request) {
        AppUser user = userService.upsertGoogleUser(googleVerifier.verify(request.credential()));
        return respond(user);
    }

    @PostMapping("/dev")
    public AuthResponse dev(@Valid @RequestBody DevLoginRequest request) {
        if (!props.isDevLoginEnabled()) {
            throw ApiException.forbidden("Dev sign-in is switched off on this server.");
        }
        return respond(userService.upsertDevUser(request.name(), request.email()));
    }

    @GetMapping("/me")
    public UserDto me(@Auth AuthPrincipal principal) {
        AppUser user = users.findById(principal.userId())
                .orElseThrow(() -> ApiException.notFound("That account no longer exists."));
        return toDto(user);
    }

    private AuthResponse respond(AppUser user) {
        String token = jwtService.issue(user.getId(), user.getEmail(), user.getDisplayName());
        return new AuthResponse(token, jwtService.ttlSeconds(), toDto(user));
    }

    private UserDto toDto(AppUser user) {
        return new UserDto(user.getId().toString(), user.getEmail(), user.getDisplayName(), user.getAvatarUrl());
    }
}
