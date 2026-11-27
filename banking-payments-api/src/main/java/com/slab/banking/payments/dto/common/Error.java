package com.slab.banking.payments.dto.common;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

@Schema(name = "Error", description = "Sanitized error detail")
public record Error(
        @Schema(description = "HTTP status code as string", example = "422")
        String code,
        @Schema(example = "Insufficient account balance")
        String message,
        @Schema(example = "The requested amount exceeds the available balance")
        String details,
        @Schema(example = "2026-11-26T23:30:00Z")
        Instant date) {
}
