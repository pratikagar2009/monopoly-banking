package com.bankerstable.auth;

import com.bankerstable.model.AppUser;
import com.bankerstable.repo.AppUserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class UserService {

    private final AppUserRepository users;

    public UserService(AppUserRepository users) {
        this.users = users;
    }

    @Transactional
    public AppUser upsertGoogleUser(GoogleTokenVerifier.GoogleUser g) {
        AppUser user = users.findByGoogleSub(g.subject())
                .or(() -> users.findByEmailIgnoreCase(g.email()))
                .orElseGet(AppUser::new);
        if (user.getId() == null) {
            user.setId(UUID.randomUUID());
        }
        user.setGoogleSub(g.subject());
        user.setEmail(g.email());
        user.setDisplayName(g.name());
        user.setAvatarUrl(g.pictureUrl());
        return users.save(user);
    }

    /** Local-only sign-in so you can test a full table without several Google accounts. */
    @Transactional
    public AppUser upsertDevUser(String name, String email) {
        String safeEmail = (email == null || email.isBlank())
                ? name.trim().toLowerCase().replaceAll("[^a-z0-9]+", ".") + "@dev.local"
                : email.trim();
        AppUser user = users.findByEmailIgnoreCase(safeEmail).orElseGet(AppUser::new);
        if (user.getId() == null) {
            user.setId(UUID.randomUUID());
        }
        user.setEmail(safeEmail);
        user.setDisplayName(name.trim());
        return users.save(user);
    }
}
