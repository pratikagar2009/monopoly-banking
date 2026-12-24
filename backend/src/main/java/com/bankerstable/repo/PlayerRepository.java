package com.bankerstable.repo;

import com.bankerstable.model.Player;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PlayerRepository extends JpaRepository<Player, UUID> {
    List<Player> findByGameIdOrderByJoinedAtAsc(UUID gameId);
    Optional<Player> findByGameIdAndUserId(UUID gameId, UUID userId);
    Optional<Player> findByGameIdAndPayCodeIgnoreCase(UUID gameId, String payCode);
    long countByGameId(UUID gameId);
    boolean existsByGameIdAndPayCode(UUID gameId, String payCode);
}
