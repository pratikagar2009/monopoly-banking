package com.bankerstable.model;

import jakarta.persistence.*;
import org.hibernate.annotations.Generated;
import org.hibernate.generator.EventType;
import java.time.Instant;
import java.util.UUID;

/** Append-only ledger entry. Undo writes a reversing row, it never deletes one. */
@Entity
@Table(name = "txn")
public class Txn {

    @Id
    private UUID id;

    @Column(name = "game_id", nullable = false)
    private UUID gameId;

    @Generated(event = EventType.INSERT)
    @Column(insertable = false, updatable = false)
    private Long seq;

    @Enumerated(EnumType.STRING)
    @Column(name = "from_kind", nullable = false)
    private PartyKind fromKind;

    @Column(name = "from_player_id")
    private UUID fromPlayerId;

    @Enumerated(EnumType.STRING)
    @Column(name = "to_kind", nullable = false)
    private PartyKind toKind;

    @Column(name = "to_player_id")
    private UUID toPlayerId;

    @Column(nullable = false)
    private long amount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TxnReason reason;

    private String note;

    @Column(name = "actor_user_id")
    private UUID actorUserId;

    @Column(name = "reverses_txn_id")
    private UUID reversesTxnId;

    @Column(nullable = false)
    private boolean reversed;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getGameId() { return gameId; }
    public void setGameId(UUID gameId) { this.gameId = gameId; }
    public Long getSeq() { return seq; }
    public PartyKind getFromKind() { return fromKind; }
    public void setFromKind(PartyKind fromKind) { this.fromKind = fromKind; }
    public UUID getFromPlayerId() { return fromPlayerId; }
    public void setFromPlayerId(UUID fromPlayerId) { this.fromPlayerId = fromPlayerId; }
    public PartyKind getToKind() { return toKind; }
    public void setToKind(PartyKind toKind) { this.toKind = toKind; }
    public UUID getToPlayerId() { return toPlayerId; }
    public void setToPlayerId(UUID toPlayerId) { this.toPlayerId = toPlayerId; }
    public long getAmount() { return amount; }
    public void setAmount(long amount) { this.amount = amount; }
    public TxnReason getReason() { return reason; }
    public void setReason(TxnReason reason) { this.reason = reason; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
    public UUID getActorUserId() { return actorUserId; }
    public void setActorUserId(UUID actorUserId) { this.actorUserId = actorUserId; }
    public UUID getReversesTxnId() { return reversesTxnId; }
    public void setReversesTxnId(UUID reversesTxnId) { this.reversesTxnId = reversesTxnId; }
    public boolean isReversed() { return reversed; }
    public void setReversed(boolean reversed) { this.reversed = reversed; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
