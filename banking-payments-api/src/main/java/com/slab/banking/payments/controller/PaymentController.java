package com.slab.banking.payments.controller;

import com.slab.banking.payments.dto.common.EnvelopeResponse;
import com.slab.banking.payments.dto.common.PageResponseDTO;
import com.slab.banking.payments.dto.request.PaymentRequestDTO;
import com.slab.banking.payments.dto.request.RefundRequestDTO;
import com.slab.banking.payments.dto.response.PaymentDetailResponseDTO;
import com.slab.banking.payments.dto.response.PaymentResponseDTO;
import com.slab.banking.payments.dto.response.RefundResponseDTO;
import com.slab.banking.payments.exception.ApiResponseFactory;
import com.slab.banking.payments.service.PaymentService;
import com.slab.banking.payments.service.RefundService;
import com.slab.banking.payments.utils.IdempotencyConstants;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.enums.ParameterIn;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Payments", description = "Payments, refunds and payment queries")
public class PaymentController {
    private static final String IDEMPOTENCY_DESCRIPTION = """
            Client generated UUID. Repeating the same request with the same key returns the original result \
            without new financial effects; reusing the key with different data returns 409.""";

    private final PaymentService paymentService;
    private final RefundService refundService;
    private final ApiResponseFactory responseFactory;

    public PaymentController(PaymentService paymentService, RefundService refundService, ApiResponseFactory responseFactory) {
        this.paymentService = paymentService;
        this.refundService = refundService;
        this.responseFactory = responseFactory;
    }

    @PostMapping("/payments")
    @Operation(summary = "Create a payment", description = "Debits the customer's account and records exactly one PAYMENT movement.")
    @ApiResponse(responseCode = "201", description = "Payment created, or original result of a repeated request")
    @ApiResponse(responseCode = "400", description = "Invalid body, amount or idempotency key")
    @ApiResponse(responseCode = "404", description = "Customer, account or merchant not found")
    @ApiResponse(responseCode = "409", description = "Idempotency key reused with different data")
    @ApiResponse(responseCode = "422", description = "Insufficient account balance")
    @ApiResponse(responseCode = "503", description = "Account busy, retry later")
    public ResponseEntity<EnvelopeResponse<PaymentResponseDTO>> createPayment(
            @Parameter(in = ParameterIn.HEADER, description = IDEMPOTENCY_DESCRIPTION, required = true, example = "3fa85f64-5717-4562-b3fc-2c963f66afa6")
            @RequestHeader(IdempotencyConstants.IDEMPOTENCY_KEY_HEADER) UUID idempotencyKey,
            @Valid @RequestBody PaymentRequestDTO request) {
        return responseFactory.created(paymentService.createPayment(idempotencyKey, request));
    }

    @GetMapping("/customers/{customerId}/payments")
    @Operation(summary = "List customer payments", description = "Returns a zero-based page ordered by paymentDate DESC and paymentId DESC, optionally filtered by one of the customer's accounts.")
    @ApiResponse(responseCode = "200", description = "Page returned, possibly empty")
    @ApiResponse(responseCode = "400", description = "Invalid identifier or pagination parameter")
    @ApiResponse(responseCode = "404", description = "Customer not found or account does not belong to the customer")
    public ResponseEntity<EnvelopeResponse<PageResponseDTO<PaymentResponseDTO>>> getPaymentsByCustomerId(
            @Parameter(example = "1") @PathVariable @Positive(message = "must be greater than zero") Long customerId,
            @Parameter(description = "Optional account filter", example = "1")
            @RequestParam(required = false) @Positive(message = "must be greater than zero") Long accountId,
            @Parameter(description = "Zero-based page index", example = "0")
            @RequestParam(defaultValue = "0") @PositiveOrZero(message = "must be zero or greater") int page,
            @Parameter(description = "Page size between 1 and 100", example = "20")
            @RequestParam(defaultValue = "20") @Min(value = 1, message = "must be between 1 and 100")
            @Max(value = 100, message = "must be between 1 and 100") int size) {
        return responseFactory.ok(paymentService.getPaymentsByCustomerId(customerId, accountId, page, size));
    }

    @GetMapping("/payments/{paymentId}")
    @Operation(summary = "Get payment detail", description = "Returns the payment, its calculated status and its refunds.")
    @ApiResponse(responseCode = "200", description = "Payment returned")
    @ApiResponse(responseCode = "400", description = "Invalid or missing identifier")
    @ApiResponse(responseCode = "404", description = "Payment not found for the customer")
    public ResponseEntity<EnvelopeResponse<PaymentDetailResponseDTO>> getPaymentById(
            @Parameter(example = "1") @PathVariable @Positive(message = "must be greater than zero") Long paymentId,
            @Parameter(description = "Owner of the payment", required = true, example = "1")
            @RequestParam @Positive(message = "must be greater than zero") Long customerId) {
        return responseFactory.ok(paymentService.getPaymentById(paymentId, customerId));
    }

    @PostMapping("/payments/{paymentId}/refunds")
    @Operation(summary = "Refund a payment", description = "Credits the payment's source account with a total or partial refund and records exactly one REFUND movement. The sum of refunds never exceeds the payment amount.")
    @ApiResponse(responseCode = "201", description = "Refund created, or original result of a repeated request")
    @ApiResponse(responseCode = "400", description = "Invalid body, amount or idempotency key")
    @ApiResponse(responseCode = "404", description = "Customer not found or payment not found for the customer")
    @ApiResponse(responseCode = "409", description = "Idempotency key reused with different data")
    @ApiResponse(responseCode = "422", description = "Refund exceeds the refundable amount or payment fully refunded")
    @ApiResponse(responseCode = "503", description = "Payment busy, retry later")
    public ResponseEntity<EnvelopeResponse<RefundResponseDTO>> createRefund(
            @Parameter(in = ParameterIn.HEADER, description = IDEMPOTENCY_DESCRIPTION, required = true, example = "6fa459ea-ee8a-3ca4-894e-db77e160355e")
            @RequestHeader(IdempotencyConstants.IDEMPOTENCY_KEY_HEADER) UUID idempotencyKey,
            @Parameter(example = "1") @PathVariable @Positive(message = "must be greater than zero") Long paymentId,
            @Valid @RequestBody RefundRequestDTO request) {
        return responseFactory.created(refundService.createRefund(idempotencyKey, paymentId, request));
    }
}
