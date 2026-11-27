package com.slab.banking.payments.controller;

import com.slab.banking.payments.dto.common.EnvelopeResponse;
import com.slab.banking.payments.dto.response.AccountResponseDTO;
import com.slab.banking.payments.exception.ApiResponseFactory;
import com.slab.banking.payments.service.AccountService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Positive;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/customers/{customerId}/accounts")
@Tag(name = "Accounts", description = "Customer accounts and balances")
public class AccountController {
    private final AccountService accountService;
    private final ApiResponseFactory responseFactory;

    public AccountController(AccountService accountService, ApiResponseFactory responseFactory) {
        this.accountService = accountService;
        this.responseFactory = responseFactory;
    }

    @GetMapping
    @Operation(summary = "List customer accounts", description = "Returns the customer's accounts with balances.")
    @ApiResponse(responseCode = "200", description = "Accounts returned")
    @ApiResponse(responseCode = "400", description = "Invalid identifier")
    @ApiResponse(responseCode = "404", description = "Customer not found")
    public ResponseEntity<EnvelopeResponse<List<AccountResponseDTO>>> getAccountsByCustomerId(@Parameter(example = "1") @PathVariable @Positive(message = "must be greater than zero") Long customerId) {
        return responseFactory.ok(accountService.getAccountsByCustomerId(customerId));
    }

    @GetMapping("/{accountId}")
    @Operation(summary = "Get a customer account", description = "Returns one account that belongs to the customer.")
    @ApiResponse(responseCode = "200", description = "Account returned")
    @ApiResponse(responseCode = "400", description = "Invalid identifier")
    @ApiResponse(responseCode = "404", description = "Customer not found or account does not belong to the customer")
    public ResponseEntity<EnvelopeResponse<AccountResponseDTO>> getAccountById(
            @Parameter(example = "1") @PathVariable @Positive(message = "must be greater than zero") Long customerId,
            @Parameter(example = "1") @PathVariable @Positive(message = "must be greater than zero") Long accountId) {
        return responseFactory.ok(accountService.getAccountById(customerId, accountId));
    }
}
