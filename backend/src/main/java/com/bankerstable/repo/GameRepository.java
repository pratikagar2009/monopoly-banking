package com.bankerstable.repo;

import com.bankerstable.model.Game;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.Optional;
import java.util.UUID;

public interface GameRepository extends JpaRepository<Game, UUID> {
    Optional<Game> findByCodeIgnoreCase(String code);
    boolean existsByCode(String code);

    /** Serialises money movement inside a game: every mutation locks the game row first. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Game> findWithLockById(UUID id);
}
