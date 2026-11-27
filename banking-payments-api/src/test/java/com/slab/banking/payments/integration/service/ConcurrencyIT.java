package com.slab.banking.payments.integration.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.slab.banking.payments.dto.request.PaymentRequestDTO;
import com.slab.banking.payments.dto.request.RefundRequestDTO;
import com.slab.banking.payments.exception.AppException;
import com.slab.banking.payments.exception.ErrorMetadata;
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


class ConcurrencyIT extends AbstractIntegrationTest {
    private final PaymentService paymentService;
    private final RefundService refundService;

    private long customerId;
    private long accountId;
    private long merchantId;

    ConcurrencyIT(MockMvc mockMvc, JdbcTemplate jdbcTemplate, PaymentService paymentService, RefundService refundService) {
        super(mockMvc, jdbcTemplate);
        this.paymentService = paymentService;
        this.refundService = refundService;
    }

    @BeforeEach
    void createFixtures() {
        customerId = testData.createCustomer("Concurrent");
        accountId = testData.createAccount(customerId, "100.00");
        merchantId = testData.createMerchant("Store");
    }

    @Test
    void twoConcurrentPaymentsOf80OnBalance100_atMostOneCommits() throws Exception {
        List<Outcome<Object>> outcomes = ConcurrentExecutor.runConcurrently(List.of(payment("80.00"), payment("80.00")));

        assertThat(outcomes.stream().filter(Outcome::succeeded)).hasSize(1);
        assertThat(outcomes.stream().filter(outcome -> !outcome.succeeded()))
                .singleElement()
                .satisfies(outcome -> assertBusinessError(outcome, ErrorMetadata.INSUFFICIENT_BALANCE));
        assertThat(testData.balanceOf(accountId)).isEqualByComparingTo("20.00");
        assertThat(testData.count("payments")).isEqualTo(1);
        assertThat(testData.countMovements("PAYMENT")).isEqualTo(1);
    }

    @Test
    void manyConcurrentPayments_neverOverdrawTheAccount() throws Exception {
        List<Callable<Object>> tasks = IntStream.range(0, 8)
                .mapToObj(index -> payment("30.00")).toList();

        List<Outcome<Object>> outcomes = ConcurrentExecutor.runConcurrently(tasks);

        assertThat(outcomes.stream().filter(Outcome::succeeded)).hasSize(3);
        assertThat(testData.balanceOf(accountId)).isEqualByComparingTo("10.00");
        assertThat(testData.count("payments")).isEqualTo(3);
        assertThat(testData.count("movements")).isEqualTo(3);
    }

    @Test
    void twoConcurrentRefundsOf80OnPayment100_atMostOneCommits() throws Exception {
        long paymentId = paymentService.createPayment(UUID.randomUUID(), new PaymentRequestDTO(customerId, accountId, merchantId, new BigDecimal("100.00"))).paymentId();

        List<Outcome<Object>> outcomes = ConcurrentExecutor.runConcurrently(List.of(refund(paymentId, "80.00"), refund(paymentId, "80.00")));

        assertThat(outcomes.stream().filter(Outcome::succeeded)).hasSize(1);
        assertThat(outcomes.stream().filter(outcome -> !outcome.succeeded()))
                .singleElement()
                .satisfies(outcome -> assertBusinessError(outcome, ErrorMetadata.REFUND_EXCEEDS_REFUNDABLE_AMOUNT));
        assertThat(testData.refundedAmountOf(paymentId)).isEqualByComparingTo("80.00");
        assertThat(testData.balanceOf(accountId)).isEqualByComparingTo("80.00");
        assertThat(testData.countMovements("REFUND")).isEqualTo(1);
    }

    @Test
    void concurrentPaymentAndRefundOnSameAccount_keepBalanceAndLedgerConsistent() throws Exception {
        long paymentId = paymentService.createPayment(UUID.randomUUID(), new PaymentRequestDTO(customerId, accountId, merchantId, new BigDecimal("60.00"))).paymentId();

        List<Outcome<Object>> outcomes = ConcurrentExecutor.runConcurrently(List.of(payment("30.00"), refund(paymentId, "60.00")));

        assertThat(outcomes).allMatch(Outcome::succeeded);
        assertThat(testData.balanceOf(accountId)).isEqualByComparingTo("70.00");
        assertThat(testData.count("movements")).isEqualTo(3);
        assertLedgerChainsToCurrentBalance();
    }

    private void assertLedgerChainsToCurrentBalance() {
        List<BigDecimal[]> ledger = jdbcTemplate.query(
                "select previous_balance, current_balance from movements where account_id = ? order by movement_id",
                (resultSet, row) -> new BigDecimal[]{resultSet.getBigDecimal(1), resultSet.getBigDecimal(2)},
                accountId);
        assertThat(ledger.getFirst()[0]).isEqualByComparingTo("100.00");
        for (int index = 1; index < ledger.size(); index++) {
            assertThat(ledger.get(index)[0]).isEqualByComparingTo(ledger.get(index - 1)[1]);
        }
        assertThat(ledger.getLast()[1]).isEqualByComparingTo(testData.balanceOf(accountId));
    }

    private Callable<Object> payment(String amount) {
        return () -> paymentService.createPayment(UUID.randomUUID(), new PaymentRequestDTO(customerId, accountId, merchantId, new BigDecimal(amount)));
    }

    private Callable<Object> refund(long paymentId, String amount) {
        return () -> refundService.createRefund(UUID.randomUUID(), paymentId, new RefundRequestDTO(customerId, new BigDecimal(amount)));
    }

    private static void assertBusinessError(Outcome<Object> outcome, ErrorMetadata expected) {
        assertThat(outcome.failure()).isInstanceOf(AppException.class);
        assertThat(((AppException) outcome.failure()).getMetadata()).isEqualTo(expected);
    }
}
