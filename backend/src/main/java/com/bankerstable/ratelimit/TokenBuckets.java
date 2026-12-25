package com.bankerstable.ratelimit;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.LongSupplier;

/**
 * One allowance per caller. Each may spend a burst at once, then gets it back at a steady rate,
 * so a flurry of real taps goes through and a script does not. Callers not seen for longest are
 * forgotten first, which caps the memory an attacker can make this use.
 *
 * Counts live in this process: running several copies of the server multiplies the limits.
 */
final class TokenBuckets {

    private static final int MAX_CALLERS = 10_000;
    private static final double NANOS_PER_SECOND = 1_000_000_000d;

    private final int burst;
    private final double perSecond;
    private final LongSupplier nanoClock;
    private final Map<String, Bucket> buckets = new LinkedHashMap<>(16, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Bucket> eldest) {
            return size() > MAX_CALLERS;
        }
    };

    private static final class Bucket {
        double tokens;
        long updated;
    }

    TokenBuckets(int burst, double perMinute, LongSupplier nanoClock) {
        this.burst = burst;
        this.perSecond = perMinute / 60;
        this.nanoClock = nanoClock;
    }

    /** Spends one token. @return 0 if there was one, otherwise the seconds until there will be. */
    synchronized int spend(String caller) {
        int wait = secondsUntilAllowed(caller);
        if (wait == 0) {
            buckets.get(caller).tokens -= 1;
        }
        return wait;
    }

    /** The same answer as {@link #spend} without spending anything. */
    synchronized int secondsUntilAllowed(String caller) {
        long now = nanoClock.getAsLong();
        Bucket bucket = buckets.computeIfAbsent(caller, key -> {
            Bucket fresh = new Bucket();
            fresh.tokens = burst;
            fresh.updated = now;
            return fresh;
        });
        double earned = (now - bucket.updated) / NANOS_PER_SECOND * perSecond;
        bucket.tokens = Math.min(burst, bucket.tokens + earned);
        bucket.updated = now;
        return bucket.tokens >= 1 ? 0 : (int) Math.ceil((1 - bucket.tokens) / perSecond);
    }

    synchronized int callers() {
        return buckets.size();
    }
}
