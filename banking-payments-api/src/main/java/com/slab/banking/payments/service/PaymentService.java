package com.slab.banking.payments.service;

import com.slab.banking.payments.dto.common.PageResponseDTO;
import com.slab.banking.payments.dto.request.PaymentRequestDTO;
import com.slab.banking.payments.dto.response.PaymentDetailResponseDTO;
import com.slab.banking.payments.dto.response.PaymentResponseDTO;
import java.util.UUID;

public interface PaymentService {
    PaymentResponseDTO createPayment(UUID idempotencyKey, PaymentRequestDTO request);
    PageResponseDTO<PaymentResponseDTO> getPaymentsByCustomerId(Long customerId, Long accountId, int page, int size);
    PaymentDetailResponseDTO getPaymentById(Long paymentId, Long customerId);
}
