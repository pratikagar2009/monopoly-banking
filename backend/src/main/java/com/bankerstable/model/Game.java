package com.bankerstable.model;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "game")
public class Game {

    @Id
    private UUID id;

    @Column(nullable = false, unique = true)
    private String code;

    @Column(nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private GameStatus status = GameStatus.ACTIVE;

    @Column(name = "bank_balance", nullable = false)
    private long bankBalance;

    @Column(name = "starting_balance", nullable = false)
    private long startingBalance;

    @Column(name = "pass_go_amount", nullable = false)
    private long passGoAmount;

    @Column(name = "free_parking_pot", nullable = false)
    private long freeParkingPot;

    @Column(name = "free_parking_rule", nullable = false)
    private boolean freeParkingRule;

    /** What this table calls its money, copied from the money file when the game is created. */
    @Column(name = "currency_symbol", nullable = false)
    private String currencySymbol = "\u20B9";

    @Column(name = "banker_user_id", nullable = false)
    private UUID bankerUserId;

    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "ended_at")
    private Instant endedAt;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public GameStatus getStatus() { return status; }
    public void setStatus(GameStatus status) { this.status = status; }
    public long getBankBalance() { return bankBalance; }
    public void setBankBalance(long bankBalance) { this.bankBalance = bankBalance; }
    public long getStartingBalance() { return startingBalance; }
    public void setStartingBalance(long startingBalance) { this.startingBalance = startingBalance; }
    public long getPassGoAmount() { return passGoAmount; }
    public void setPassGoAmount(long passGoAmount) { this.passGoAmount = passGoAmount; }
    public long getFreeParkingPot() { return freeParkingPot; }
    public void setFreeParkingPot(long freeParkingPot) { this.freeParkingPot = freeParkingPot; }
    public String getCurrencySymbol() { return currencySymbol; }
    public void setCurrencySymbol(String currencySymbol) { this.currencySymbol = currencySymbol; }
    public boolean isFreeParkingRule() { return freeParkingRule; }
    public void setFreeParkingRule(boolean freeParkingRule) { this.freeParkingRule = freeParkingRule; }
    public UUID getBankerUserId() { return bankerUserId; }
    public void setBankerUserId(UUID bankerUserId) { this.bankerUserId = bankerUserId; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getEndedAt() { return endedAt; }
    public void setEndedAt(Instant endedAt) { this.endedAt = endedAt; }
}
