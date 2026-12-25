package com.bankerstable.service;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class MoneyFormatTest {

    @Test
    void rupeesGroupInLakhsAndEverythingElseInThousands() {
        assertThat(MoneyFormat.format("₹", 500)).isEqualTo("₹500");
        assertThat(MoneyFormat.format("₹", 1_500_000)).isEqualTo("₹15,00,000");
        assertThat(MoneyFormat.format("₹", -20_580_000)).isEqualTo("₹-2,05,80,000");
        assertThat(MoneyFormat.format("M", 1_500_000)).isEqualTo("M 1,500,000");
    }
}
