package com.slab.banking.payments.integration.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.slab.banking.payments.dto.request.PaymentRequestDTO;
import com.slab.banking.payments.dto.request.RefundRequestDTO;
import com.slab.banking.payments.dto.response.PaymentResponseDTO;
import com.slab.banking.payments.dto.response.RefundResponseDTO;
import com.slab.banking.payments.integration.AbstractIntegrationTest;
import com.slab.banking.payments.integration.ConcurrentExecutor;
import com.slab.banking.payments.integration.ConcurrentExecutor.Outcome;
import com.slab.banking.payments.service.PaymentService;
import com.slab.banking.payments.service.RefundService;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;


class IdempotencyConcurrencyIT extends AbstractIntegrationTest {
    private final PaymentService paymentService;
    private final RefundService refundService;

    private long customerId;
    private long accountId;
    private long merchantId;

    IdempotencyConcurrencyIT(MockMvc mockMvc, JdbcTemplate jdbcTemplate, PaymentService paymentService, RefundService refundService) {
        super(mockMvc, jdbcTemplate);
        this.paymentService = paymentService;
        this.refundService = refundService;
    }

    @BeforeEach
    void createFixtures() {
        customerId = testData.createCustomer("Duplicated");
        accountId = testData.createAccount(customerId, "1000.00");
        merchantId = testData.createMerchant("Store");
    }

    @Test
    void concurrentPaymentsWithSameKey_executeOnceAndReturnTheSameResult() throws Exception {
        UUID key = UUID.randomUUID();
        PaymentRequestDTO request = new PaymentRequestDTO(customerId, accountId, merchantId, new BigDecimal("75.00"));
        List<Callable<PaymentResponseDTO>> tasks = IntStream.range(0, 5)
                .mapToObj(index -> (Callable<PaymentResponseDTO>) () -> paymentService.createPayment(key, request))
                .toList();

        List<Outcome<PaymentResponseDTO>> outcomes = ConcurrentExecutor.runConcurrently(tasks);

        assertThat(outcomes).allMatch(Outcome::succeeded);
        assertThat(outcomes.stream().map(outcome -> outcome.result().paymentId()).distinct()).hasSize(1);
        assertThat(testData.balanceOf(accountId)).isEqualByComparingTo("925.00");
        assertThat(testData.count("payments")).isEqualTo(1);
        assertThat(testData.count("movements")).isEqualTo(1);
        assertThat(testData.count("idempotency_records")).isEqualTo(1);
    }

    @Test
    void concurrentRefundsWithSameKey_executeOnce() throws Exception {
        long paymentId = paymentService.createPayment(UUID.randomUUID(), new PaymentRequestDTO(customerId, accountId, merchantId, new BigDecimal("100.00"))).paymentId();
        UUID key = UUID.randomUUID();
        RefundRequestDTO request = new RefundRequestDTO(customerId, new BigDecimal("40.00"));
        List<Callable<RefundResponseDTO>> tasks = IntStream.range(0, 5)
                .mapToObj(index -> (Callable<RefundResponseDTO>) () -> refundService.createRefund(key, paymentId, request))
                .toList();

        List<Outcome<RefundResponseDTO>> outcomes = ConcurrentExecutor.runConcurrently(tasks);

        assertThat(outcomes).allMatch(Outcome::succeeded);
        assertThat(outcomes.stream().map(outcome -> outcome.result().refundId()).distinct()).hasSize(1);
        assertThat(testData.refundedAmountOf(paymentId)).isEqualByComparingTo("40.00");
        assertThat(testData.balanceOf(accountId)).isEqualByComparingTo("940.00");
        assertThat(testData.countMovements("REFUND")).isEqualTo(1);
    }
}
