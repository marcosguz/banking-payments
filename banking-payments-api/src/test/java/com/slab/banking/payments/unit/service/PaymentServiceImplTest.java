package com.slab.banking.payments.unit.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.slab.banking.payments.dto.request.PaymentRequestDTO;
import com.slab.banking.payments.dto.response.PaymentResponseDTO;
import com.slab.banking.payments.exception.AppException;
import com.slab.banking.payments.exception.ErrorMetadata;
import com.slab.banking.payments.model.Account;
import com.slab.banking.payments.model.Customer;
import com.slab.banking.payments.model.Merchant;
import com.slab.banking.payments.model.OperationType;
import com.slab.banking.payments.model.Payment;
import com.slab.banking.payments.model.PaymentStatus;
import com.slab.banking.payments.repository.AccountRepository;
import com.slab.banking.payments.repository.CustomerRepository;
import com.slab.banking.payments.repository.MerchantRepository;
import com.slab.banking.payments.repository.PaymentRepository;
import com.slab.banking.payments.repository.RefundRepository;
import com.slab.banking.payments.service.AccountService;
import com.slab.banking.payments.service.CustomerService;
import com.slab.banking.payments.service.IdempotencyService;
import com.slab.banking.payments.service.MovementService;
import com.slab.banking.payments.service.impl.PaymentServiceImpl;
import com.slab.banking.payments.service.mapper.impl.PaymentMapperImpl;
import com.slab.banking.payments.service.mapper.impl.RefundMapperImpl;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.slf4j.LoggerFactory;

@ExtendWith(MockitoExtension.class)
class PaymentServiceImplTest {
    private static final UUID KEY = UUID.randomUUID();

    @Mock
    private CustomerRepository customerRepository;
    @Mock
    private AccountRepository accountRepository;
    @Mock
    private MerchantRepository merchantRepository;
    @Mock
    private PaymentRepository paymentRepository;
    @Mock
    private RefundRepository refundRepository;
    @Mock
    private CustomerService customerService;
    @Mock
    private AccountService accountService;
    @Mock
    private MovementService movementService;
    @Mock
    private IdempotencyService idempotencyService;

    private PaymentServiceImpl paymentService;
    private Customer customer;
    private Merchant merchant;

    @BeforeEach
    void setUp() {
        paymentService = new PaymentServiceImpl(customerRepository, accountRepository, merchantRepository,
                paymentRepository, refundRepository, customerService, accountService, movementService,
                idempotencyService, new PaymentMapperImpl(), new RefundMapperImpl(),
                LoggerFactory.getLogger(PaymentServiceImpl.class));
        customer = Customer.builder().customerId(1L).name("James Wilson").identityDocument("TEST000001").build();
        merchant = Merchant.builder().merchantId(2L).name("Supermarket").build();
    }

    @Test
    void createPayment_debitsAccountRegistersMovementAndStoresResponse() {
        Account account = account(customer, "100.00");
        givenLockedCustomerMerchantAndAccount(account);
        givenPaymentIsSavedWithId(10L);

        PaymentResponseDTO response = paymentService.createPayment(KEY, request("30.5"));

        assertThat(account.getBalance()).isEqualByComparingTo("69.50");
        assertThat(response.paymentId()).isEqualTo(10L);
        assertThat(response.amount()).isEqualTo(new BigDecimal("30.50"));
        assertThat(response.refundedAmount()).isEqualTo(new BigDecimal("0.00"));
        assertThat(response.refundableAmount()).isEqualTo(new BigDecimal("30.50"));
        assertThat(response.status()).isEqualTo(PaymentStatus.COMPLETED);
        assertThat(response.merchantName()).isEqualTo("Supermarket");
        assertThat(response.currency()).isEqualTo("USD");
        verify(movementService).registerPaymentMovement(eq(account), any(Payment.class), eq(new BigDecimal("100.00")));
        verify(idempotencyService).saveResponse(eq(customer), eq(OperationType.PAYMENT), eq(KEY), anyString(), eq(response), eq(201));
    }

    @Test
    void createPayment_allowsExactBalance() {
        Account account = account(customer, "100.00");
        givenLockedCustomerMerchantAndAccount(account);
        givenPaymentIsSavedWithId(11L);

        paymentService.createPayment(KEY, request("100.00"));

        assertThat(account.getBalance()).isEqualByComparingTo("0.00");
    }

    @Test
    void createPayment_rejectsInsufficientBalanceWithoutWrites() {
        Account account = account(customer, "100.00");
        givenLockedCustomerMerchantAndAccount(account);

        assertThatThrownBy(() -> paymentService.createPayment(KEY, request("100.01")))
                .isInstanceOf(AppException.class)
                .extracting(exception -> ((AppException) exception).getMetadata())
                .isEqualTo(ErrorMetadata.INSUFFICIENT_BALANCE);

        assertThat(account.getBalance()).isEqualByComparingTo("100.00");
        verify(paymentRepository, never()).save(any());
        verify(movementService, never()).registerPaymentMovement(any(), any(), any());
        verify(idempotencyService, never()).saveResponse(any(), any(), any(), any(), any(), eq(201));
    }

    @Test
    void createPayment_rejectsAccountOfAnotherCustomer() {
        Customer otherCustomer = Customer.builder().customerId(99L).build();
        givenLockedCustomerMerchantAndAccount(account(otherCustomer, "500.00"));

        assertError(() -> paymentService.createPayment(KEY, request("10.00")), ErrorMetadata.ACCOUNT_NOT_FOUND);
        verify(paymentRepository, never()).save(any());
    }

    @Test
    void createPayment_rejectsUnknownCustomer() {
        when(customerRepository.findByIdForUpdate(1L)).thenReturn(Optional.empty());

        assertError(() -> paymentService.createPayment(KEY, request("10.00")), ErrorMetadata.CUSTOMER_NOT_FOUND);
    }

    @Test
    void createPayment_rejectsUnknownMerchant() {
        when(customerRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(customer));
        when(idempotencyService.findStoredResponse(anyLong(), any(), any(), anyString(), any())).thenReturn(Optional.empty());
        when(merchantRepository.findById(2L)).thenReturn(Optional.empty());

        assertError(() -> paymentService.createPayment(KEY, request("10.00")), ErrorMetadata.MERCHANT_NOT_FOUND);
        verify(accountRepository, never()).findByIdForUpdate(anyLong());
    }

    @Test
    void createPayment_returnsStoredResponseForRepeatedKeyWithoutNewEffects() {
        PaymentResponseDTO stored = new PaymentResponseDTO(7L, 1L, 3L, 2L, "Supermarket", new BigDecimal("10.00"), new BigDecimal("0.00"), new BigDecimal("10.00"), "USD", PaymentStatus.COMPLETED, Instant.now());
        when(customerRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(customer));
        when(idempotencyService.findStoredResponse(eq(1L), eq(OperationType.PAYMENT), eq(KEY), anyString(), eq(PaymentResponseDTO.class))).thenReturn(Optional.of(stored));

        PaymentResponseDTO response = paymentService.createPayment(KEY, request("10.00"));

        assertThat(response).isSameAs(stored);
        verify(accountRepository, never()).findByIdForUpdate(anyLong());
        verify(paymentRepository, never()).save(any());
    }

    private void givenLockedCustomerMerchantAndAccount(Account account) {
        when(customerRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(customer));
        when(idempotencyService.findStoredResponse(anyLong(), any(), any(), anyString(), any())).thenReturn(Optional.empty());
        when(merchantRepository.findById(2L)).thenReturn(Optional.of(merchant));
        when(accountRepository.findByIdForUpdate(3L)).thenReturn(Optional.of(account));
    }

    private void givenPaymentIsSavedWithId(long paymentId) {
        when(paymentRepository.save(any(Payment.class))).thenAnswer(invocation -> {
            Payment payment = invocation.getArgument(0);
            return Payment.builder().paymentId(paymentId).account(payment.getAccount())
                    .merchant(payment.getMerchant()).amount(payment.getAmount())
                    .paymentDate(payment.getPaymentDate()).build();
        });
    }

    private static Account account(Customer owner, String balance) {
        return Account.builder().accountId(3L).customer(owner).accountNumber("1000000001").balance(new BigDecimal(balance)).build();
    }

    private static PaymentRequestDTO request(String amount) {
        return new PaymentRequestDTO(1L, 3L, 2L, new BigDecimal(amount));
    }

    private static void assertError(Runnable action, ErrorMetadata expected) {
        assertThatThrownBy(action::run)
                .isInstanceOf(AppException.class)
                .extracting(exception -> ((AppException) exception).getMetadata())
                .isEqualTo(expected);
    }
}
