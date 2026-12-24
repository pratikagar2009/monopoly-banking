package com.bankerstable.service;

import java.util.List;

/** The playing pieces, in the order they get handed out. */
public final class Tokens {

    public static final List<String> ALL = List.of(
            "🚗", // car
            "🐕", // dog
            "🎩", // top hat
            "🚢", // ship
            "👞", // shoe
            "🐈", // cat
            "🚂", // train
            "🐘", // elephant
            "🏏", // cricket bat
            "🦚", // peacock
            "🛺", // auto rickshaw
            "🥁"  // drum
    );

    private Tokens() {}

    public static String forIndex(int index) {
        return ALL.get(Math.floorMod(index, ALL.size()));
    }

    public static boolean isKnown(String token) {
        return token != null && ALL.contains(token);
    }
}
