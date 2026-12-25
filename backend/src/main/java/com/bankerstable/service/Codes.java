package com.bankerstable.service;

import java.security.SecureRandom;

/** Short, unambiguous codes: no O/0, no I/1, no confusion across the table. */
public final class Codes {

    private static final char[] ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789".toCharArray();
    private static final SecureRandom RANDOM = new SecureRandom();

    private Codes() {}

    /** Codes are stored in capitals, however they were typed. */
    public static String normalise(String code) {
        return code == null ? "" : code.trim().toUpperCase();
    }

    public static String random(int length) {
        StringBuilder sb = new StringBuilder(length);
        for (int i = 0; i < length; i++) {
            sb.append(ALPHABET[RANDOM.nextInt(ALPHABET.length)]);
        }
        return sb.toString();
    }
}
