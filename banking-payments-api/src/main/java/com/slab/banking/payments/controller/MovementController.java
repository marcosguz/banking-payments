package com.slab.banking.payments.controller;

import com.slab.banking.payments.dto.common.EnvelopeResponse;
import com.slab.banking.payments.dto.common.PageResponseDTO;
import com.slab.banking.payments.dto.response.MovementResponseDTO;
import com.slab.banking.payments.exception.ApiResponseFactory;
import com.slab.banking.payments.service.MovementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/customers/{customerId}/accounts/{accountId}/movements")
@Tag(name = "Movements", description = "Account ledger movements")
public class MovementController {
    private final MovementService movementService;
    private final ApiResponseFactory responseFactory;

    public MovementController(MovementService movementService, ApiResponseFactory responseFactory) {
        this.movementService = movementService;
        this.responseFactory = responseFactory;
    }

    @GetMapping
    @Operation(summary = "List account movements", description = "Returns a zero-based page of movements ordered by movementDate DESC and movementId DESC.")
    @ApiResponse(responseCode = "200", description = "Page returned, possibly empty")
    @ApiResponse(responseCode = "400", description = "Invalid identifier or pagination parameter")
    @ApiResponse(responseCode = "404", description = "Customer not found or account does not belong to the customer")
    public ResponseEntity<EnvelopeResponse<PageResponseDTO<MovementResponseDTO>>> getMovementsByAccountId(
            @Parameter(example = "1") @PathVariable @Positive(message = "must be greater than zero") Long customerId,
            @Parameter(example = "1") @PathVariable @Positive(message = "must be greater than zero") Long accountId,
            @Parameter(description = "Zero-based page index", example = "0")
            @RequestParam(defaultValue = "0") @PositiveOrZero(message = "must be zero or greater") int page,
            @Parameter(description = "Page size between 1 and 100", example = "20")
            @RequestParam(defaultValue = "20") @Min(value = 1, message = "must be between 1 and 100")
            @Max(value = 100, message = "must be between 1 and 100") int size) {
        return responseFactory.ok(movementService.getMovementsByAccountId(customerId, accountId, page, size));
    }
}
