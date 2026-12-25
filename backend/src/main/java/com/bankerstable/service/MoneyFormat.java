package com.bankerstable.service;

/** Money the way a table writes it, for messages the player reads. */
final class MoneyFormat {

    private static final String RUPEE = "\u20B9";

    private MoneyFormat() {}

    static String format(String symbol, long amount) {
        return RUPEE.equals(symbol) ? RUPEE + indianGrouping(amount) : symbol + " " + String.format("%,d", amount);
    }

    /** 1500000 -> 15,00,000: the last three digits, then pairs. */
    static String indianGrouping(long amount) {
        String digits = Long.toString(Math.abs(amount));
        String sign = amount < 0 ? "-" : "";
        if (digits.length() <= 3) return sign + digits;
        int split = digits.length() - 3;
        String head = digits.substring(0, split).replaceAll("(?<=\\d)(?=(\\d\\d)+$)", ",");
        return sign + head + "," + digits.substring(split);
    }
}
