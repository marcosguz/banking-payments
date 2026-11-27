package com.slab.banking.payments.exception;

import com.slab.banking.payments.dto.common.EnvelopeResponse;
import com.slab.banking.payments.dto.common.Error;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;


@Component
public class ApiResponseFactory {
    private final HeaderConfig headerConfig;

    public ApiResponseFactory(HeaderConfig headerConfig) {
        this.headerConfig = headerConfig;
    }

    public <T> ResponseEntity<EnvelopeResponse<T>> ok(T data) {
        return success(HttpStatus.OK, data);
    }
    public <T> ResponseEntity<EnvelopeResponse<T>> created(T data) {
        return success(HttpStatus.CREATED, data);
    }

    public ResponseEntity<EnvelopeResponse<Void>> error(ErrorMetadata metadata) {
        return error(metadata, metadata.details());
    }

    public ResponseEntity<EnvelopeResponse<Void>> error(ErrorMetadata metadata, String details) {
        HttpStatus status = metadata.type().httpStatus();
        Error error = new Error(String.valueOf(status.value()), metadata.message(), details, Instant.now());
        return ResponseEntity.status(status).body(new EnvelopeResponse<>(headerConfig.createHeader(), null, error));
    }

    private <T> ResponseEntity<EnvelopeResponse<T>> success(HttpStatus status, T data) {
        return ResponseEntity.status(status).body(new EnvelopeResponse<>(headerConfig.createHeader(), data, null));
    }
}
