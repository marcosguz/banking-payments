package com.slab.banking.payments.exception;


public class AppException extends RuntimeException {
    private final transient ErrorMetadata metadata;

    public AppException(ErrorMetadata metadata) {
        super(metadata.message());
        this.metadata = metadata;
    }

    public ErrorMetadata getMetadata() {
        return metadata;
    }
}
