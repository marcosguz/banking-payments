package com.slab.banking.payments.dto.common;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Uniform response envelope. Exactly one of data or error is populated.")
public record EnvelopeResponse<T>(
        @Schema(description = "Response metadata")
        Header header,
        @Schema(description = "Business payload, null when the request failed")
        T data,
        @Schema(description = "Error detail, null when the request succeeded")
        Error error) {
}
