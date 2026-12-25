package com.bankerstable.service;

import com.bankerstable.model.Player;
import com.bankerstable.security.AuthPrincipal;
import com.bankerstable.web.ApiException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Predicate;

/** Everyone seated at one table, in the order they joined. */
record Roster(List<Player> players) {

    Player byId(UUID playerId) {
        return find(p -> p.getId().equals(playerId))
                .orElseThrow(() -> ApiException.notFound("That player isn't at this table."));
    }

    Player byIdOrPayCode(String value) {
        return find(p -> p.getId().toString().equalsIgnoreCase(value) || p.getPayCode().equalsIgnoreCase(value))
                .orElseThrow(() -> ApiException.notFound("No player here with that code."));
    }

    /** The player making this request. */
    Player actor(AuthPrincipal principal) {
        return find(p -> p.getUserId().equals(principal.userId()))
                .orElseThrow(() -> ApiException.forbidden("You aren't seated at this table."));
    }

    void requireBanker(AuthPrincipal principal) {
        if (!actor(principal).isBanker()) {
            throw ApiException.forbidden("Only the banker can do that.");
        }
    }

    Optional<Player> find(Predicate<Player> match) {
        return players.stream().filter(match).findFirst();
    }
}
