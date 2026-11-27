package com.slab.banking.payments.repository;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Read projection of a payment with its merchant name and refunded total, resolved in a single query.
 */
public interface PaymentView {
    Long getPaymentId();
    Long getCustomerId();
    Long getAccountId();
    Long getMerchantId();
    String getMerchantName();
    BigDecimal getAmount();
    BigDecimal getRefundedAmount();
    Instant getPaymentDate();
}
