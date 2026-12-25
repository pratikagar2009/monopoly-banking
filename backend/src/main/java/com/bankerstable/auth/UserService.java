package com.bankerstable.auth;

import com.bankerstable.model.AppUser;
import com.bankerstable.repo.AppUserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class UserService {

    private static final int NAME_MAX = 80;
    private static final int AVATAR_URL_MAX = 512;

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
        user.setDisplayName(g.name().substring(0, Math.min(g.name().length(), NAME_MAX)));
        user.setAvatarUrl(g.pictureUrl() != null && g.pictureUrl().length() <= AVATAR_URL_MAX ? g.pictureUrl() : null);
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
