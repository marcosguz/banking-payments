package com.slab.banking.payments.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Fictitious customer")
public record CustomerResponseDTO(
        @Schema(example = "1")
        Long customerId,
        @Schema(example = "James Wilson")
        String name,
        @Schema(example = "TEST000001")
        String identityDocument) {
}
