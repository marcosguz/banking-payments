package com.slab.banking.payments.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.time.Instant;

@Schema(description = "Refund credited to the payment's source account")
public record RefundResponseDTO(
        @Schema(example = "1")
        Long refundId,
        @Schema(example = "1")
        Long paymentId,
        @Schema(example = "50.00")
        BigDecimal amount,
        @Schema(example = "2026-11-26T23:45:00Z")
        Instant refundDate) {
}
