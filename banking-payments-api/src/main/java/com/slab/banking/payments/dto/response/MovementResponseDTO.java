package com.slab.banking.payments.dto.response;

import com.slab.banking.payments.model.MovementType;
import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.time.Instant;

@Schema(description = "Financial movement of an account")
public record MovementResponseDTO(
        @Schema(example = "1")
        Long movementId,
        @Schema(example = "1")
        Long accountId,
        @Schema(example = "1")
        Long paymentId,
        @Schema(description = "Present only for REFUND movements", types = {"integer", "null"}, format = "int64")
        Long refundId,
        @Schema(example = "PAYMENT")
        MovementType type,
        @Schema(example = "150.00")
        BigDecimal amount,
        @Schema(example = "5000.00")
        BigDecimal previousBalance,
        @Schema(example = "4850.00")
        BigDecimal currentBalance,
        @Schema(example = "USD")
        String currency,
        @Schema(example = "2026-11-26T23:30:00Z")
        Instant movementDate) {
}
