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
import com.slab.banking.payments.service.impl.RefundServiceImpl;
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
class RefundServiceImplTest {
    private static final UUID KEY = UUID.randomUUID();
    private static final long PAYMENT_ID = 20L;

    @Mock
    private CustomerRepository customerRepository;
    @Mock
    private AccountRepository accountRepository;
    @Mock
    private PaymentRepository paymentRepository;
    @Mock
    private RefundRepository refundRepository;
    @Mock
    private MovementService movementService;
    @Mock
    private IdempotencyService idempotencyService;
    @Mock
    private PaymentView paymentView;

    private RefundServiceImpl refundService;
    private Customer customer;
    private Account account;
    private Payment payment;

    @BeforeEach
    void setUp() {
        refundService = new RefundServiceImpl(customerRepository, accountRepository, paymentRepository,
                refundRepository, movementService, idempotencyService, new RefundMapperImpl(),
                LoggerFactory.getLogger(RefundServiceImpl.class));
        customer = Customer.builder().customerId(1L).build();
        account = Account.builder().accountId(3L).customer(customer).balance(new BigDecimal("400.00")).build();
        payment = Payment.builder().paymentId(PAYMENT_ID).account(account).amount(new BigDecimal("100.00"))
                .paymentDate(Instant.now()).build();
    }

    @Test
    void createRefund_totalRefundCreditsSourceAccount() {
        givenRefundablePayment("0.00");
        givenRefundIsSavedWithId(5L);

        RefundResponseDTO response = refundService.createRefund(KEY, PAYMENT_ID, request("100.00"));

        assertThat(account.getBalance()).isEqualByComparingTo("500.00");
        assertThat(response.refundId()).isEqualTo(5L);
        assertThat(response.paymentId()).isEqualTo(PAYMENT_ID);
        assertThat(response.amount()).isEqualTo(new BigDecimal("100.00"));
        verify(movementService).registerRefundMovement(eq(account), any(Refund.class), eq(new BigDecimal("400.00")));
        verify(idempotencyService).saveResponse(eq(customer), eq(OperationType.REFUND), eq(KEY), anyString(), eq(response), eq(201));
    }

    @Test
    void createRefund_allowsRefundingTheExactRemainder() {
        givenRefundablePayment("60.00");
        givenRefundIsSavedWithId(6L);

        refundService.createRefund(KEY, PAYMENT_ID, request("40.00"));

        assertThat(account.getBalance()).isEqualByComparingTo("440.00");
    }

    @Test
    void createRefund_rejectsAmountAboveRemainder() {
        givenRefundablePayment("60.00");

        assertError(() -> refundService.createRefund(KEY, PAYMENT_ID, request("40.01")), ErrorMetadata.REFUND_EXCEEDS_REFUNDABLE_AMOUNT);
        assertThat(account.getBalance()).isEqualByComparingTo("400.00");
        verify(refundRepository, never()).save(any());
    }

    @Test
    void createRefund_rejectsFullyRefundedPayment() {
        givenRefundablePayment("100.00");

        assertError(() -> refundService.createRefund(KEY, PAYMENT_ID, request("0.01")), ErrorMetadata.PAYMENT_ALREADY_REFUNDED);
    }

    @Test
    void createRefund_rejectsPaymentOfAnotherCustomer() {
        givenLockedCustomerWithoutStoredResponse();
        when(paymentView.getCustomerId()).thenReturn(99L);
        when(paymentRepository.findViewById(PAYMENT_ID)).thenReturn(Optional.of(paymentView));

        assertError(() -> refundService.createRefund(KEY, PAYMENT_ID, request("10.00")), ErrorMetadata.PAYMENT_NOT_FOUND);
        verify(accountRepository, never()).findByIdForUpdate(anyLong());
    }

    @Test
    void createRefund_rejectsUnknownPayment() {
        givenLockedCustomerWithoutStoredResponse();
        when(paymentRepository.findViewById(PAYMENT_ID)).thenReturn(Optional.empty());

        assertError(() -> refundService.createRefund(KEY, PAYMENT_ID, request("10.00")), ErrorMetadata.PAYMENT_NOT_FOUND);
    }

    @Test
    void createRefund_returnsStoredResponseForRepeatedKey() {
        RefundResponseDTO stored = new RefundResponseDTO(5L, PAYMENT_ID, new BigDecimal("10.00"), Instant.now());
        when(customerRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(customer));
        when(idempotencyService.findStoredResponse(eq(1L), eq(OperationType.REFUND), eq(KEY), anyString(), eq(RefundResponseDTO.class))).thenReturn(Optional.of(stored));

        assertThat(refundService.createRefund(KEY, PAYMENT_ID, request("10.00"))).isSameAs(stored);
        verify(paymentRepository, never()).findByIdForUpdate(anyLong());
    }

    private void givenRefundablePayment(String alreadyRefunded) {
        givenLockedCustomerWithoutStoredResponse();
        when(paymentView.getCustomerId()).thenReturn(1L);
        when(paymentView.getAccountId()).thenReturn(3L);
        when(paymentRepository.findViewById(PAYMENT_ID)).thenReturn(Optional.of(paymentView));
        when(accountRepository.findByIdForUpdate(3L)).thenReturn(Optional.of(account));
        when(paymentRepository.findByIdForUpdate(PAYMENT_ID)).thenReturn(Optional.of(payment));
        when(refundRepository.sumAmountByPaymentId(PAYMENT_ID)).thenReturn(new BigDecimal(alreadyRefunded));
    }

    private void givenLockedCustomerWithoutStoredResponse() {
        when(customerRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(customer));
        when(idempotencyService.findStoredResponse(anyLong(), any(), any(), anyString(), any())).thenReturn(Optional.empty());
    }

    private void givenRefundIsSavedWithId(long refundId) {
        when(refundRepository.save(any(Refund.class))).thenAnswer(invocation -> {
            Refund refund = invocation.getArgument(0);
            return Refund.builder().refundId(refundId).payment(refund.getPayment()).amount(refund.getAmount()).refundDate(refund.getRefundDate()).build();
        });
    }

    private static RefundRequestDTO request(String amount) {
        return new RefundRequestDTO(1L, new BigDecimal(amount));
    }

    private static void assertError(Runnable action, ErrorMetadata expected) {
        assertThatThrownBy(action::run)
                .isInstanceOf(AppException.class)
                .extracting(exception -> ((AppException) exception).getMetadata())
                .isEqualTo(expected);
    }
}
