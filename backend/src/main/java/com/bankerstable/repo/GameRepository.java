package com.bankerstable.repo;

import com.bankerstable.model.Game;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface GameRepository extends JpaRepository<Game, UUID> {

    Optional<Game> findByCode(String code);

    boolean existsByCode(String code);

    /** Serialises money movement inside a game: every change locks the game row first. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Game> findWithLockByCode(String code);

    @Query("""
            select g from Game g
            where g.id in (select p.gameId from Player p where p.userId = :userId)
            order by g.createdAt desc""")
    List<Game> findSeatedAt(@Param("userId") UUID userId, Limit limit);
}
