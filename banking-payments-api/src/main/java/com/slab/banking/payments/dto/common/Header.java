package com.slab.banking.payments.dto.common;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

@Schema(description = "Response metadata")
public record Header(
        @Schema(example = "banking-payments-api")
        String applicationId,
        @Schema(description = "Request trace identifier, also written to the logs", example = "550e8400-e29b-41d4-a716-446655440000")
        String uuid,
        @Schema(example = "2026-11-26T23:30:00Z")
        Instant transactionTime) {
}
