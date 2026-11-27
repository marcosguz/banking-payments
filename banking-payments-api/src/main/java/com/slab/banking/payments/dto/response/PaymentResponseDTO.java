package com.slab.banking.payments.dto.response;

import com.slab.banking.payments.model.PaymentStatus;
import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.time.Instant;

@Schema(description = "Payment with its calculated refund state")
public record PaymentResponseDTO(
        @Schema(example = "1")
        Long paymentId,
        @Schema(example = "1")
        Long customerId,
        @Schema(example = "1")
        Long accountId,
        @Schema(example = "2")
        Long merchantId,
        @Schema(example = "Supermarket")
        String merchantName,
        @Schema(example = "150.00")
        BigDecimal amount,
        @Schema(example = "0.00")
        BigDecimal refundedAmount,
        @Schema(example = "150.00")
        BigDecimal refundableAmount,
        @Schema(example = "USD")
        String currency,
        @Schema(description = "Calculated, not persisted", example = "COMPLETED")
        PaymentStatus status,
        @Schema(example = "2026-11-26T23:30:00Z")
        Instant paymentDate) {
}
