package com.slab.banking.payments.unit.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.slab.banking.payments.utils.MoneyUtils;
import com.slab.banking.payments.utils.RequestHashUtils;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class RequestHashUtilsTest {

    @Test
    void paymentHash_isStableForEquivalentAmounts() {
        String plain = RequestHashUtils.paymentHash(1L, 2L, 3L, new BigDecimal("150"));
        String scaled = RequestHashUtils.paymentHash(1L, 2L, 3L, new BigDecimal("150.00"));

        assertThat(plain).isEqualTo(scaled).hasSize(64).matches("[0-9a-f]{64}");
    }

    @Test
    void paymentHash_changesWhenAnyFieldChanges() {
        String base = RequestHashUtils.paymentHash(1L, 2L, 3L, new BigDecimal("150.00"));

        assertThat(RequestHashUtils.paymentHash(9L, 2L, 3L, new BigDecimal("150.00"))).isNotEqualTo(base);
        assertThat(RequestHashUtils.paymentHash(1L, 9L, 3L, new BigDecimal("150.00"))).isNotEqualTo(base);
        assertThat(RequestHashUtils.paymentHash(1L, 2L, 9L, new BigDecimal("150.00"))).isNotEqualTo(base);
        assertThat(RequestHashUtils.paymentHash(1L, 2L, 3L, new BigDecimal("150.01"))).isNotEqualTo(base);
    }

    @Test
    void refundHash_includesPaymentIdFromPath() {
        assertThat(RequestHashUtils.refundHash(1L, 5L, new BigDecimal("10.00"))).isNotEqualTo(RequestHashUtils.refundHash(2L, 5L, new BigDecimal("10.00")));
    }

    @Test
    void normalize_neverRoundsAmountsWithMoreThanTwoDecimals() {
        assertThat(MoneyUtils.normalize(new BigDecimal("1.5"))).isEqualTo(new BigDecimal("1.50"));
        assertThatThrownBy(() -> MoneyUtils.normalize(new BigDecimal("1.005"))).isInstanceOf(ArithmeticException.class);
    }
}
