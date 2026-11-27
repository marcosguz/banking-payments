package com.slab.banking.payments.model;

import java.math.BigDecimal;

public enum PaymentStatus {
    COMPLETED,
    PARTIALLY_REFUNDED,
    REFUNDED;

    public static PaymentStatus resolve(BigDecimal amount, BigDecimal refundedAmount) {
        if (refundedAmount.signum() == 0) return COMPLETED;
        return refundedAmount.compareTo(amount) < 0 ? PARTIALLY_REFUNDED : REFUNDED;
    }
}
