package com.slab.banking.payments.repository;

import com.slab.banking.payments.model.MovementType;
import java.math.BigDecimal;
import java.time.Instant;


public interface MovementView {
    Long getMovementId();
    Long getAccountId();
    Long getPaymentId();
    Long getRefundId();
    MovementType getType();
    BigDecimal getAmount();
    BigDecimal getPreviousBalance();
    BigDecimal getCurrentBalance();
    Instant getMovementDate();
}
