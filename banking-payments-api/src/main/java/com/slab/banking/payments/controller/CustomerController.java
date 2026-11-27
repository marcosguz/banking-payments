package com.slab.banking.payments.controller;

import com.slab.banking.payments.dto.common.EnvelopeResponse;
import com.slab.banking.payments.dto.response.CustomerResponseDTO;
import com.slab.banking.payments.exception.ApiResponseFactory;
import com.slab.banking.payments.service.CustomerService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/customers")
@Tag(name = "Customers", description = "Fictitious customers available for the demo")
public class CustomerController {
    private final CustomerService customerService;
    private final ApiResponseFactory responseFactory;

    public CustomerController(CustomerService customerService, ApiResponseFactory responseFactory) {
        this.customerService = customerService;
        this.responseFactory = responseFactory;
    }

    @GetMapping
    @Operation(summary = "List customers", description = "Returns every preloaded customer ordered by identifier.")
    @ApiResponse(responseCode = "200", description = "Customers returned")
    public ResponseEntity<EnvelopeResponse<List<CustomerResponseDTO>>> getCustomers() {
        return responseFactory.ok(customerService.getCustomers());
    }
}
