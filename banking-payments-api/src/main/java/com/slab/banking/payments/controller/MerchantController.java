package com.slab.banking.payments.controller;

import com.slab.banking.payments.dto.common.EnvelopeResponse;
import com.slab.banking.payments.dto.response.MerchantResponseDTO;
import com.slab.banking.payments.exception.ApiResponseFactory;
import com.slab.banking.payments.service.MerchantService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/merchants")
@Tag(name = "Merchants", description = "Merchants that can receive payments")
public class MerchantController {
    private final MerchantService merchantService;
    private final ApiResponseFactory responseFactory;

    public MerchantController(MerchantService merchantService, ApiResponseFactory responseFactory) {
        this.merchantService = merchantService;
        this.responseFactory = responseFactory;
    }

    @GetMapping
    @Operation(summary = "List merchants", description = "Returns every merchant ordered by identifier.")
    @ApiResponse(responseCode = "200", description = "Merchants returned")
    public ResponseEntity<EnvelopeResponse<List<MerchantResponseDTO>>> getMerchants() {
        return responseFactory.ok(merchantService.getMerchants());
    }
}
