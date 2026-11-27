package com.slab.banking.payments.exception;

import org.springframework.http.HttpStatus;


public enum ExceptionType {
    VALIDATION,
    NOT_FOUND,
    CONFLICT,
    BUSINESS_RULE,
    INTERNAL_SERVER_ERROR,
    SERVICE_UNAVAILABLE;

    public HttpStatus httpStatus() {
        return switch (this) {
            case VALIDATION -> HttpStatus.BAD_REQUEST;
            case NOT_FOUND -> HttpStatus.NOT_FOUND;
            case CONFLICT -> HttpStatus.CONFLICT;
            case BUSINESS_RULE -> HttpStatus.UNPROCESSABLE_CONTENT;
            case INTERNAL_SERVER_ERROR -> HttpStatus.INTERNAL_SERVER_ERROR;
            case SERVICE_UNAVAILABLE -> HttpStatus.SERVICE_UNAVAILABLE;
        };
    }
}
