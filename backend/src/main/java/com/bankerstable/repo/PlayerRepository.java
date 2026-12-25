package com.bankerstable.repo;

import com.bankerstable.model.Player;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PlayerRepository extends JpaRepository<Player, UUID> {

    List<Player> findByGameIdOrderByJoinedAtAsc(UUID gameId);

    Optional<Player> findByGameIdAndUserId(UUID gameId, UUID userId);

    boolean existsByGameIdAndPayCode(UUID gameId, String payCode);

    @Query("""
            select count(p) > 0 from Player p join Game g on g.id = p.gameId
            where g.code = :code and p.userId = :userId""")
    boolean isSeated(@Param("code") String code, @Param("userId") UUID userId);
}
