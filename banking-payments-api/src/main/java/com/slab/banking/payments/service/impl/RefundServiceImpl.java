package com.slab.banking.payments.service.impl;

import com.slab.banking.payments.dto.request.RefundRequestDTO;
import com.slab.banking.payments.dto.response.RefundResponseDTO;
import com.slab.banking.payments.exception.AppException;
import com.slab.banking.payments.exception.ErrorMetadata;
import com.slab.banking.payments.model.Account;
import com.slab.banking.payments.model.Customer;
import com.slab.banking.payments.model.OperationType;
import com.slab.banking.payments.model.Payment;
import com.slab.banking.payments.model.Refund;
import com.slab.banking.payments.repository.AccountRepository;
import com.slab.banking.payments.repository.CustomerRepository;
import com.slab.banking.payments.repository.PaymentRepository;
import com.slab.banking.payments.repository.PaymentView;
import com.slab.banking.payments.repository.RefundRepository;
import com.slab.banking.payments.service.IdempotencyService;
import com.slab.banking.payments.service.MovementService;
import com.slab.banking.payments.service.RefundService;
import com.slab.banking.payments.service.mapper.RefundMapper;
import com.slab.banking.payments.utils.MoneyUtils;
import com.slab.banking.payments.utils.RequestHashUtils;
import com.slab.banking.payments.utils.TransactionUtils;
import java.math.BigDecimal;
import com.slab.banking.payments.utils.DateTimeUtils;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;


@Service
public class RefundServiceImpl implements RefundService {
    private final CustomerRepository customerRepository;
    private final AccountRepository accountRepository;
    private final PaymentRepository paymentRepository;
    private final RefundRepository refundRepository;
    private final MovementService movementService;
    private final IdempotencyService idempotencyService;
    private final RefundMapper refundMapper;
    private final Logger logger;

    public RefundServiceImpl(CustomerRepository customerRepository, AccountRepository accountRepository, PaymentRepository paymentRepository, RefundRepository refundRepository, MovementService movementService, IdempotencyService idempotencyService, RefundMapper refundMapper, Logger logger) {
        this.customerRepository = customerRepository;
        this.accountRepository = accountRepository;
        this.paymentRepository = paymentRepository;
        this.refundRepository = refundRepository;
        this.movementService = movementService;
        this.idempotencyService = idempotencyService;
        this.refundMapper = refundMapper;
        this.logger = logger;
    }

    @Override
    @Transactional
    public RefundResponseDTO createRefund(UUID idempotencyKey, Long paymentId, RefundRequestDTO request) {
        BigDecimal amount = MoneyUtils.normalize(request.amount());
        String requestHash = RequestHashUtils.refundHash(paymentId, request.customerId(), amount);

        Customer customer = lockCustomer(request.customerId());
        Optional<RefundResponseDTO> storedResponse = idempotencyService.findStoredResponse(customer.getCustomerId(), OperationType.REFUND, idempotencyKey, requestHash, RefundResponseDTO.class);

        if (storedResponse.isPresent()) return storedResponse.get();


        PaymentView paymentView = findCustomerPayment(paymentId, customer.getCustomerId());
        Account account = accountRepository.findByIdForUpdate(paymentView.getAccountId()).orElseThrow(() -> new AppException(ErrorMetadata.PAYMENT_NOT_FOUND));
        Payment payment = paymentRepository.findByIdForUpdate(paymentId).orElseThrow(() -> new AppException(ErrorMetadata.PAYMENT_NOT_FOUND));

        validateRefundableAmount(payment, amount);
        BigDecimal previousBalance = account.getBalance();
        account.setBalance(previousBalance.add(amount));

        Refund refund = refundRepository.save(Refund.builder()
                .payment(payment)
                .amount(amount)
                .refundDate(DateTimeUtils.now())
                .build());
        movementService.registerRefundMovement(account, refund, previousBalance);

        RefundResponseDTO response = refundMapper.toResponse(refund);
        idempotencyService.saveResponse(customer, OperationType.REFUND, idempotencyKey, requestHash, response, HttpStatus.CREATED.value());

        Long refundId = refund.getRefundId();
        TransactionUtils.afterCommit(() -> logger.info("Devolución confirmada: refundId={} paymentId={} accountId={}", refundId, paymentId, account.getAccountId()));
        return response;
    }

    private Customer lockCustomer(Long customerId) {
        return customerRepository.findByIdForUpdate(customerId).orElseThrow(() -> {
            logger.warn("Devolución rechazada: cliente no encontrado: customerId={}", customerId);
            return new AppException(ErrorMetadata.CUSTOMER_NOT_FOUND);
        });
    }

    private PaymentView findCustomerPayment(Long paymentId, Long customerId) {
        return paymentRepository.findViewById(paymentId)
                .filter(view -> view.getCustomerId().equals(customerId))
                .orElseThrow(() -> {
                    logger.warn("Devolución rechazada: pago no encontrado para el cliente: paymentId={} customerId={}", paymentId, customerId);
                    return new AppException(ErrorMetadata.PAYMENT_NOT_FOUND);
                });
    }

    private void validateRefundableAmount(Payment payment, BigDecimal amount) {
        BigDecimal refundedAmount = refundRepository.sumAmountByPaymentId(payment.getPaymentId());
        BigDecimal refundableAmount = payment.getAmount().subtract(refundedAmount);
        if (refundableAmount.signum() == 0) {
            logger.warn("Devolución rechazada: el pago ya fue devuelto por completo: paymentId={}", payment.getPaymentId());
            throw new AppException(ErrorMetadata.PAYMENT_ALREADY_REFUNDED);
        }
        if (amount.compareTo(refundableAmount) > 0) {
            logger.warn("Devolución rechazada: el importe supera el saldo devolvible: paymentId={}", payment.getPaymentId());
            throw new AppException(ErrorMetadata.REFUND_EXCEEDS_REFUNDABLE_AMOUNT);
        }
    }
}
