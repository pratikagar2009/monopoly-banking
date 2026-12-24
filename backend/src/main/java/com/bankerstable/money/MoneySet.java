package com.bankerstable.money;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

/**
 * The money in the box: what it is called, what a player is dealt, what passing GO pays,
 * and the notes it is printed in. Nothing here describes a board — this app banks for any of them.
 * Swap the JSON file in resources/money and you have swapped the currency.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record MoneySet(
        String id,
        String name,
        String note,
        String symbol,
        long startingCash,
        long passGo,
        List<Denomination> denominations) {

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Denomination(int value, int count, String paper, String ink,
                               @JsonProperty("short") String shortLabel) {}

    /** Everything the bank holds when the box is opened. */
    public long bankFloat() {
        return denominations == null ? 0L
                : denominations.stream().mapToLong(d -> (long) d.value() * d.count()).sum();
    }
}
