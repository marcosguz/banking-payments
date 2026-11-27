package com.slab.banking.payments.integration.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.slab.banking.payments.dto.request.PaymentRequestDTO;
import com.slab.banking.payments.dto.request.RefundRequestDTO;
import com.slab.banking.payments.dto.response.PaymentDetailResponseDTO;
import com.slab.banking.payments.integration.AbstractIntegrationTest;
import com.slab.banking.payments.model.PaymentStatus;
import com.slab.banking.payments.repository.RefundRepository;
import com.slab.banking.payments.service.PaymentService;
import com.slab.banking.payments.service.RefundService;
import java.math.BigDecimal;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.aopalliance.intercept.MethodInterceptor;
import org.junit.jupiter.api.Test;
import org.springframework.aop.framework.Advised;
import org.springframework.aop.support.DefaultPointcutAdvisor;
import org.springframework.aop.support.NameMatchMethodPointcut;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

class PaymentDetailConsistencyIT extends AbstractIntegrationTest {
    private static final long TIMEOUT_SECONDS = 30;

    private final PaymentService paymentService;
    private final RefundService refundService;
    private final RefundRepository refundRepository;

    PaymentDetailConsistencyIT(MockMvc mockMvc, JdbcTemplate jdbcTemplate, PaymentService paymentService, RefundService refundService, RefundRepository refundRepository) {
        super(mockMvc, jdbcTemplate);
        this.paymentService = paymentService;
        this.refundService = refundService;
        this.refundRepository = refundRepository;
    }

    @Test
    void concurrentRefund_paymentDetailUsesConsistentSnapshot() throws Exception {
        long customerId = testData.createCustomer("Snapshot Customer");
        long accountId = testData.createAccount(customerId, "100.00");
        long merchantId = testData.createMerchant("Snapshot Store");
        long paymentId = paymentService.createPayment(UUID.randomUUID(), new PaymentRequestDTO(customerId, accountId, merchantId, new BigDecimal("100.00"))).paymentId();

        CountDownLatch refundQueryReached = new CountDownLatch(1);
        CountDownLatch refundCommitted = new CountDownLatch(1);

        NameMatchMethodPointcut pointcut = new NameMatchMethodPointcut();
        pointcut.setMappedName("findByPaymentId");

        MethodInterceptor interceptor = invocation -> {
            refundQueryReached.countDown();
            if (!refundCommitted.await(TIMEOUT_SECONDS, TimeUnit.SECONDS)) throw new IllegalStateException("Refund transaction did not complete in time");
            return invocation.proceed();
        };

        DefaultPointcutAdvisor advisor = new DefaultPointcutAdvisor(pointcut, interceptor);
        Advised repositoryProxy = (Advised) refundRepository;
        ExecutorService executor = Executors.newSingleThreadExecutor();

        repositoryProxy.addAdvisor(0, advisor);

        try {
            Future<PaymentDetailResponseDTO> readFuture = executor.submit(() -> paymentService.getPaymentById(paymentId, customerId));

            assertThat(refundQueryReached.await(TIMEOUT_SECONDS, TimeUnit.SECONDS)).as("Reader reached the refund query").isTrue();

            refundService.createRefund(UUID.randomUUID(), paymentId, new RefundRequestDTO(customerId, new BigDecimal("40.00")));
            refundCommitted.countDown();

            PaymentDetailResponseDTO snapshot = readFuture.get(TIMEOUT_SECONDS, TimeUnit.SECONDS);

            assertThat(snapshot.status()).isEqualTo(PaymentStatus.COMPLETED);
            assertThat(snapshot.refundedAmount()).isEqualByComparingTo("0.00");
            assertThat(snapshot.refundableAmount()).isEqualByComparingTo("100.00");
            assertThat(snapshot.refunds()).isEmpty();

            PaymentDetailResponseDTO updated = paymentService.getPaymentById(paymentId, customerId);

            assertThat(updated.status()).isEqualTo(PaymentStatus.PARTIALLY_REFUNDED);
            assertThat(updated.refundedAmount()).isEqualByComparingTo("40.00");
            assertThat(updated.refundableAmount()).isEqualByComparingTo("60.00");

            assertThat(updated.refunds())
                    .singleElement()
                    .satisfies(refund -> assertThat(refund.amount()).isEqualByComparingTo("40.00"));

            assertThat(testData.balanceOf(accountId)).isEqualByComparingTo("40.00");
            assertThat(testData.refundedAmountOf(paymentId)).isEqualByComparingTo("40.00");
            assertThat(testData.count("payments")).isEqualTo(1);
            assertThat(testData.count("refunds")).isEqualTo(1);
            assertThat(testData.countMovements("PAYMENT")).isEqualTo(1);
            assertThat(testData.countMovements("REFUND")).isEqualTo(1);
            assertThat(testData.count("idempotency_records")).isEqualTo(2);

        } finally {
            refundCommitted.countDown();
            executor.shutdownNow();

            try {
                executor.awaitTermination(TIMEOUT_SECONDS, TimeUnit.SECONDS);
            } finally {
                repositoryProxy.removeAdvisor(advisor);
            }
        }
    }
}