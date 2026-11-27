package com.slab.banking.payments.service.impl;

import com.slab.banking.payments.dto.common.PageResponseDTO;
import com.slab.banking.payments.dto.request.PaymentRequestDTO;
import com.slab.banking.payments.dto.response.PaymentDetailResponseDTO;
import com.slab.banking.payments.dto.response.PaymentResponseDTO;
import com.slab.banking.payments.exception.AppException;
import com.slab.banking.payments.exception.ErrorMetadata;
import com.slab.banking.payments.model.Account;
import com.slab.banking.payments.model.Customer;
import com.slab.banking.payments.model.Merchant;
import com.slab.banking.payments.model.OperationType;
import com.slab.banking.payments.model.Payment;
import com.slab.banking.payments.repository.AccountRepository;
import com.slab.banking.payments.repository.CustomerRepository;
import com.slab.banking.payments.repository.MerchantRepository;
import com.slab.banking.payments.repository.PaymentRepository;
import com.slab.banking.payments.repository.PaymentView;
import com.slab.banking.payments.repository.RefundRepository;
import com.slab.banking.payments.service.AccountService;
import com.slab.banking.payments.service.CustomerService;
import com.slab.banking.payments.service.IdempotencyService;
import com.slab.banking.payments.service.MovementService;
import com.slab.banking.payments.service.PaymentService;
import com.slab.banking.payments.service.mapper.PaymentMapper;
import com.slab.banking.payments.service.mapper.RefundMapper;
import com.slab.banking.payments.utils.MoneyUtils;
import com.slab.banking.payments.utils.RequestHashUtils;
import com.slab.banking.payments.utils.TransactionUtils;
import java.math.BigDecimal;
import com.slab.banking.payments.utils.DateTimeUtils;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;


@Service
public class PaymentServiceImpl implements PaymentService {
    private final CustomerRepository customerRepository;
    private final AccountRepository accountRepository;
    private final MerchantRepository merchantRepository;
    private final PaymentRepository paymentRepository;
    private final RefundRepository refundRepository;
    private final CustomerService customerService;
    private final AccountService accountService;
    private final MovementService movementService;
    private final IdempotencyService idempotencyService;
    private final PaymentMapper paymentMapper;
    private final RefundMapper refundMapper;
    private final Logger logger;

    public PaymentServiceImpl(CustomerRepository customerRepository, AccountRepository accountRepository, MerchantRepository merchantRepository, PaymentRepository paymentRepository, RefundRepository refundRepository, CustomerService customerService, AccountService accountService, MovementService movementService, IdempotencyService idempotencyService, PaymentMapper paymentMapper, RefundMapper refundMapper, Logger logger) {
        this.customerRepository = customerRepository;
        this.accountRepository = accountRepository;
        this.merchantRepository = merchantRepository;
        this.paymentRepository = paymentRepository;
        this.refundRepository = refundRepository;
        this.customerService = customerService;
        this.accountService = accountService;
        this.movementService = movementService;
        this.idempotencyService = idempotencyService;
        this.paymentMapper = paymentMapper;
        this.refundMapper = refundMapper;
        this.logger = logger;
    }

    @Override
    @Transactional
    public PaymentResponseDTO createPayment(UUID idempotencyKey, PaymentRequestDTO request) {
        BigDecimal amount = MoneyUtils.normalize(request.amount());
        String requestHash = RequestHashUtils.paymentHash(request.customerId(), request.accountId(), request.merchantId(), amount);

        Customer customer = lockCustomer(request.customerId());
        Optional<PaymentResponseDTO> storedResponse = idempotencyService.findStoredResponse(customer.getCustomerId(), OperationType.PAYMENT, idempotencyKey, requestHash, PaymentResponseDTO.class);

        if (storedResponse.isPresent()) return storedResponse.get();


        Merchant merchant = findMerchant(request.merchantId());
        Account account = lockCustomerAccount(request.accountId(), customer.getCustomerId());
        BigDecimal previousBalance = debit(account, amount);

        Payment payment = paymentRepository.save(Payment.builder()
                .account(account)
                .merchant(merchant)
                .amount(amount)
                .paymentDate(DateTimeUtils.now())
                .build());
        movementService.registerPaymentMovement(account, payment, previousBalance);

        PaymentResponseDTO response = paymentMapper.toCreatedResponse(payment);
        idempotencyService.saveResponse(customer, OperationType.PAYMENT, idempotencyKey, requestHash, response, HttpStatus.CREATED.value());

        Long paymentId = payment.getPaymentId();
        TransactionUtils.afterCommit(() -> logger.info("Pago confirmado: paymentId={} accountId={} merchantId={}", paymentId, account.getAccountId(), merchant.getMerchantId()));
        return response;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponseDTO<PaymentResponseDTO> getPaymentsByCustomerId(Long customerId, Long accountId, int page, int size) {
        PageRequest pageRequest = PageRequest.of(page, size);
        Page<PaymentView> payments;
        if (accountId == null) {
            customerService.ensureCustomerExists(customerId);
            payments = paymentRepository.findViewsByCustomerId(customerId, pageRequest);
        } else {
            accountService.ensureAccountBelongsToCustomer(customerId, accountId);
            payments = paymentRepository.findViewsByCustomerIdAndAccountId(customerId, accountId, pageRequest);
        }
        logger.debug("Pagos consultados: customerId={} página={} total={}", customerId, page, payments.getTotalElements());
        return PageResponseDTO.from(payments, paymentMapper::toResponse);
    }

    @Override
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public PaymentDetailResponseDTO getPaymentById(Long paymentId, Long customerId) {
        PaymentView payment = paymentRepository.findViewById(paymentId)
                .filter(view -> view.getCustomerId().equals(customerId))
                .orElseThrow(() -> {
                    logger.warn("Pago no encontrado para el cliente: paymentId={} customerId={}", paymentId, customerId);
                    return new AppException(ErrorMetadata.PAYMENT_NOT_FOUND);
                });
        return paymentMapper.toDetailResponse(payment, refundMapper.toResponses(refundRepository.findByPaymentId(paymentId)));
    }

    private Customer lockCustomer(Long customerId) {
        return customerRepository.findByIdForUpdate(customerId).orElseThrow(() -> {
            logger.warn("Pago rechazado: cliente no encontrado: customerId={}", customerId);
            return new AppException(ErrorMetadata.CUSTOMER_NOT_FOUND);
        });
    }

    private Merchant findMerchant(Long merchantId) {
        return merchantRepository.findById(merchantId).orElseThrow(() -> {
            logger.warn("Pago rechazado: comercio no encontrado: merchantId={}", merchantId);
            return new AppException(ErrorMetadata.MERCHANT_NOT_FOUND);
        });
    }

    private Account lockCustomerAccount(Long accountId, Long customerId) {
        return accountRepository.findByIdForUpdate(accountId)
                .filter(account -> account.getCustomer().getCustomerId().equals(customerId))
                .orElseThrow(() -> {
                    logger.warn("Pago rechazado: cuenta no encontrada para el cliente: accountId={} customerId={}", accountId, customerId);
                    return new AppException(ErrorMetadata.ACCOUNT_NOT_FOUND);
                });
    }

    private BigDecimal debit(Account account, BigDecimal amount) {
        BigDecimal previousBalance = account.getBalance();
        if (previousBalance.compareTo(amount) < 0) {
            logger.warn("Pago rechazado por saldo insuficiente: accountId={}", account.getAccountId());
            throw new AppException(ErrorMetadata.INSUFFICIENT_BALANCE);
        }
        account.setBalance(previousBalance.subtract(amount));
        return previousBalance;
    }
}
