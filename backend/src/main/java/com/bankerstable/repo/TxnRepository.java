package com.bankerstable.repo;

import com.bankerstable.model.Txn;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface TxnRepository extends JpaRepository<Txn, UUID> {
    List<Txn> findByGameIdOrderBySeqDesc(UUID gameId, Limit limit);
}
