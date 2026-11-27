package com.slab.banking.payments.service.impl;

import com.slab.banking.payments.dto.common.PageResponseDTO;
import com.slab.banking.payments.dto.response.MovementResponseDTO;
import com.slab.banking.payments.model.Account;
import com.slab.banking.payments.model.Movement;
import com.slab.banking.payments.model.MovementType;
import com.slab.banking.payments.model.Payment;
import com.slab.banking.payments.model.Refund;
import com.slab.banking.payments.repository.MovementRepository;
import com.slab.banking.payments.service.AccountService;
import com.slab.banking.payments.service.MovementService;
import com.slab.banking.payments.service.mapper.MovementMapper;
import java.math.BigDecimal;
import org.slf4j.Logger;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MovementServiceImpl implements MovementService {
    private final MovementRepository movementRepository;
    private final AccountService accountService;
    private final MovementMapper movementMapper;
    private final Logger logger;

    public MovementServiceImpl(MovementRepository movementRepository, AccountService accountService, MovementMapper movementMapper, Logger logger) {
        this.movementRepository = movementRepository;
        this.accountService = accountService;
        this.movementMapper = movementMapper;
        this.logger = logger;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponseDTO<MovementResponseDTO> getMovementsByAccountId(Long customerId, Long accountId, int page, int size) {
        accountService.ensureAccountBelongsToCustomer(customerId, accountId);
        PageResponseDTO<MovementResponseDTO> movements = PageResponseDTO.from(movementRepository.findViewsByAccountId(accountId, PageRequest.of(page, size)), movementMapper::toResponse);
        logger.debug("Movimientos consultados: accountId={} página={} total={}", accountId, page, movements.totalElements());
        return movements;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public Movement registerPaymentMovement(Account account, Payment payment, BigDecimal previousBalance) {
        Movement movement = movementRepository.save(Movement.builder()
                .account(account)
                .payment(payment)
                .type(MovementType.PAYMENT)
                .amount(payment.getAmount())
                .previousBalance(previousBalance)
                .currentBalance(account.getBalance())
                .movementDate(payment.getPaymentDate())
                .build());
        logger.debug("Movimiento de pago registrado: movementId={} paymentId={}", movement.getMovementId(), payment.getPaymentId());
        return movement;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public Movement registerRefundMovement(Account account, Refund refund, BigDecimal previousBalance) {
        Movement movement = movementRepository.save(Movement.builder()
                .account(account)
                .payment(refund.getPayment())
                .refund(refund)
                .type(MovementType.REFUND)
                .amount(refund.getAmount())
                .previousBalance(previousBalance)
                .currentBalance(account.getBalance())
                .movementDate(refund.getRefundDate())
                .build());
        logger.debug("Movimiento de devolución registrado: movementId={} refundId={}", movement.getMovementId(), refund.getRefundId());
        return movement;
    }
}
