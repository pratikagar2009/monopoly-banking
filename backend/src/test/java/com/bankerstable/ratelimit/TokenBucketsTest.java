package com.bankerstable.ratelimit;

import org.junit.jupiter.api.Test;

import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;

class TokenBucketsTest {

    private final AtomicLong now = new AtomicLong();
    private final TokenBuckets buckets = new TokenBuckets(3, 6, now::get);   // one back every ten seconds

    @Test
    void allowsABurstThenSaysHowLongToWait() {
        for (int i = 0; i < 3; i++) assertThat(buckets.spend("a")).isZero();
        assertThat(buckets.spend("a")).isEqualTo(10);
        now.addAndGet(TimeUnit.SECONDS.toNanos(4));
        assertThat(buckets.spend("a")).isEqualTo(6);
        now.addAndGet(TimeUnit.SECONDS.toNanos(6));
        assertThat(buckets.spend("a")).isZero();
        assertThat(buckets.spend("a")).isPositive();
    }

    @Test
    void waitingNeverSavesUpMoreThanTheBurst() {
        now.addAndGet(TimeUnit.DAYS.toNanos(1));
        for (int i = 0; i < 3; i++) assertThat(buckets.spend("a")).isZero();
        assertThat(buckets.spend("a")).isPositive();
    }

    @Test
    void callersDoNotShareAnAllowance() {
        for (int i = 0; i < 4; i++) buckets.spend("a");
        assertThat(buckets.spend("b")).isZero();
    }

    @Test
    void checkingCostsNothing() {
        for (int i = 0; i < 10; i++) assertThat(buckets.secondsUntilAllowed("a")).isZero();
    }

    @Test
    void memoryIsCapped() {
        for (int i = 0; i < 25_000; i++) buckets.spend("caller" + i);
        assertThat(buckets.callers()).isEqualTo(10_000);
    }
}
