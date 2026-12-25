package com.bankerstable.service;

import java.util.List;
import java.util.Set;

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

    /** The piece asked for if it is free, otherwise the next one in the box. */
    static String pick(String wanted, Set<String> taken) {
        if (wanted != null && ALL.contains(wanted) && !taken.contains(wanted)) {
            return wanted;
        }
        return ALL.stream().filter(token -> !taken.contains(token)).findFirst().orElse(ALL.get(0));
    }
}
