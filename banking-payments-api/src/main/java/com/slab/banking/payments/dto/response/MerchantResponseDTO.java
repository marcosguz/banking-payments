package com.slab.banking.payments.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Merchant that can receive payments")
public record MerchantResponseDTO(
        @Schema(example = "2")
        Long merchantId,
        @Schema(example = "Supermarket")
        String name) {
}
