package com.bankerstable.model;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "player")
public class Player {

    @Id
    private UUID id;

    @Column(name = "game_id", nullable = false)
    private UUID gameId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "display_name", nullable = false)
    private String displayName;

    @Column(name = "avatar_url")
    private String avatarUrl;

    @Column(name = "token_emoji", nullable = false)
    private String tokenEmoji;

    /** Short human-typable id, also encoded into the player's QR code. */
    @Column(name = "pay_code", nullable = false)
    private String payCode;

    @Column(nullable = false)
    private long balance;

    @Column(name = "is_banker", nullable = false)
    private boolean banker;

    @Column(nullable = false)
    private boolean bankrupt;

    @Column(name = "joined_at", nullable = false, insertable = false, updatable = false)
    private Instant joinedAt;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getGameId() { return gameId; }
    public void setGameId(UUID gameId) { this.gameId = gameId; }
    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }
    public String getAvatarUrl() { return avatarUrl; }
    public void setAvatarUrl(String avatarUrl) { this.avatarUrl = avatarUrl; }
    public String getTokenEmoji() { return tokenEmoji; }
    public void setTokenEmoji(String tokenEmoji) { this.tokenEmoji = tokenEmoji; }
    public String getPayCode() { return payCode; }
    public void setPayCode(String payCode) { this.payCode = payCode; }
    public long getBalance() { return balance; }
    public void setBalance(long balance) { this.balance = balance; }
    public boolean isBanker() { return banker; }
    public void setBanker(boolean banker) { this.banker = banker; }
    public boolean isBankrupt() { return bankrupt; }
    public void setBankrupt(boolean bankrupt) { this.bankrupt = bankrupt; }
    public Instant getJoinedAt() { return joinedAt; }
}
