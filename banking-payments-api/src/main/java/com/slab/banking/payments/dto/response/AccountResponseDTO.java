package com.slab.banking.payments.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;

@Schema(description = "Customer account with its current balance")
public record AccountResponseDTO(
        @Schema(example = "1")
        Long accountId,
        @Schema(example = "1")
        Long customerId,
        @Schema(example = "1000000001")
        String accountNumber,
        @Schema(example = "5000.00")
        BigDecimal balance,
        @Schema(example = "USD")
        String currency) {
}
