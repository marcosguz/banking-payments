package com.slab.banking.payments.service;

import com.slab.banking.payments.dto.common.PageResponseDTO;
import com.slab.banking.payments.dto.response.MovementResponseDTO;
import com.slab.banking.payments.model.Account;
import com.slab.banking.payments.model.Movement;
import com.slab.banking.payments.model.Payment;
import com.slab.banking.payments.model.Refund;
import java.math.BigDecimal;

public interface MovementService {
    PageResponseDTO<MovementResponseDTO> getMovementsByAccountId(Long customerId, Long accountId, int page, int size);
    Movement registerPaymentMovement(Account account, Payment payment, BigDecimal previousBalance);
    Movement registerRefundMovement(Account account, Refund refund, BigDecimal previousBalance);
}
