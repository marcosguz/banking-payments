package com.slab.banking.payments.exception;


public enum ErrorMetadata {

    INVALID_REQUEST(ExceptionType.VALIDATION, "Invalid request", "One or more request values are invalid"),
    MALFORMED_REQUEST(ExceptionType.VALIDATION, "Malformed request", "The request body is missing or is not valid JSON for this operation"),
    MISSING_IDEMPOTENCY_KEY(ExceptionType.VALIDATION, "Missing idempotency key", "The X-Idempotency-Key header is required for this operation"),
    INVALID_IDEMPOTENCY_KEY(ExceptionType.VALIDATION, "Invalid idempotency key", "The X-Idempotency-Key header must be a valid UUID"),

    RESOURCE_NOT_FOUND(ExceptionType.NOT_FOUND, "Resource not found", "No endpoint matches the requested method and path"),
    CUSTOMER_NOT_FOUND(ExceptionType.NOT_FOUND, "Customer not found", "No customer exists with the provided identifier"),
    ACCOUNT_NOT_FOUND(ExceptionType.NOT_FOUND, "Account not found", "No account with the provided identifier exists for the customer"),
    MERCHANT_NOT_FOUND(ExceptionType.NOT_FOUND, "Merchant not found", "No merchant exists with the provided identifier"),
    PAYMENT_NOT_FOUND(ExceptionType.NOT_FOUND, "Payment not found", "No payment with the provided identifier exists for the customer"),

    IDEMPOTENCY_KEY_CONFLICT(ExceptionType.CONFLICT, "Idempotency key conflict", "The idempotency key was already used with a different request payload"),
    DATA_CONFLICT(ExceptionType.CONFLICT, "Data conflict", "The request conflicts with the current state of the data"),

    INSUFFICIENT_BALANCE(ExceptionType.BUSINESS_RULE, "Insufficient account balance", "The requested amount exceeds the available balance"),
    PAYMENT_ALREADY_REFUNDED(ExceptionType.BUSINESS_RULE, "Payment already fully refunded", "The payment has no remaining refundable amount"),
    REFUND_EXCEEDS_REFUNDABLE_AMOUNT(ExceptionType.BUSINESS_RULE, "Refund amount exceeds refundable amount", "The requested amount exceeds the remaining refundable amount of the payment"),

    INTERNAL_ERROR(ExceptionType.INTERNAL_SERVER_ERROR, "Internal server error", "An unexpected error occurred while processing the request"),
    RESOURCE_BUSY(ExceptionType.SERVICE_UNAVAILABLE, "Service temporarily unavailable", "The resource is being used by another operation, please retry later");

    private final ExceptionType type;
    private final String message;
    private final String details;

    ErrorMetadata(ExceptionType type, String message, String details) {
        this.type = type;
        this.message = message;
        this.details = details;
    }

    public ExceptionType type() {
        return type;
    }

    public String message() {
        return message;
    }

    public String details() {
        return details;
    }
}
