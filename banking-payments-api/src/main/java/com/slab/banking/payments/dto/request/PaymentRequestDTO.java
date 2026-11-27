package com.slab.banking.payments.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.math.BigDecimal;

@Schema(description = "Payment request. The amount is debited from the account and paid to the merchant.")
public record PaymentRequestDTO(
        @Schema(example = "1")
        @NotNull(message = "is required")
        @Positive(message = "must be greater than zero")
        Long customerId,

        @Schema(example = "1")
        @NotNull(message = "is required")
        @Positive(message = "must be greater than zero")
        Long accountId,

        @Schema(example = "2")
        @NotNull(message = "is required")
        @Positive(message = "must be greater than zero")
        Long merchantId,

        @Schema(example = "150.00", description = "Positive amount in USD with at most 2 decimals")
        @NotNull(message = "is required")
        @Positive(message = "must be greater than zero")
        @Digits(integer = 17, fraction = 2, message = "must have at most 17 integer digits and 2 decimals")
        BigDecimal amount) {
}
