package com.slab.banking.payments.service;

import com.slab.banking.payments.dto.request.RefundRequestDTO;
import com.slab.banking.payments.dto.response.RefundResponseDTO;
import java.util.UUID;

public interface RefundService {
    RefundResponseDTO createRefund(UUID idempotencyKey, Long paymentId, RefundRequestDTO request);
}
