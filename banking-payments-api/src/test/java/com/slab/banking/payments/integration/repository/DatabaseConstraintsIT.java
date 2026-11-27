package com.slab.banking.payments.integration.repository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.slab.banking.payments.integration.AbstractIntegrationTest;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;


class DatabaseConstraintsIT extends AbstractIntegrationTest {
    private long customerId;
    private long accountId;
    private long merchantId;
    private long paymentId;

    DatabaseConstraintsIT(MockMvc mockMvc, JdbcTemplate jdbcTemplate) {
        super(mockMvc, jdbcTemplate);
    }

    @BeforeEach
    void createFixtures() {
        customerId = testData.createCustomer("Constraint Owner");
        accountId = testData.createAccount(customerId, "100.00");
        merchantId = testData.createMerchant("Merchant");
        paymentId = jdbcTemplate.queryForObject("""
                insert into payments (account_id, merchant_id, amount, payment_date, created_at, updated_at)
                values (?, ?, 10.00, now(), now(), now()) returning payment_id
                """, Long.class, accountId, merchantId);
    }

    @Test
    void flywayAppliedSchemaAndIndexMigrations() {
        assertThat(jdbcTemplate.queryForList(
                "select version from flyway_schema_history where success order by installed_rank", String.class))
                .containsExactly("1", "2");
    }

    @Test
    void accountBalanceCannotBeNegative() {
        assertRejected("update accounts set balance = -0.01 where account_id = " + accountId);
    }

    @Test
    void paymentAndRefundAmountsMustBePositive() {
        assertRejected("insert into payments (account_id, merchant_id, amount, payment_date, created_at, updated_at) "
                + "values (" + accountId + ", " + merchantId + ", 0, now(), now(), now())");
        assertRejected("insert into refunds (payment_id, amount, refund_date, created_at, updated_at) "
                + "values (" + paymentId + ", 0, now(), now(), now())");
    }

    @Test
    void paymentMovementMustHaveConsistentBalancesAndNoRefund() {
        assertRejected(paymentMovement(accountId, "100.00", "95.00"));
        assertThat(jdbcTemplate.update(paymentMovement(accountId, "100.00", "90.00"))).isEqualTo(1);
    }

    @Test
    void onlyOnePaymentMovementPerPayment() {
        jdbcTemplate.update(paymentMovement(accountId, "100.00", "90.00"));

        assertRejected(paymentMovement(accountId, "90.00", "80.00"));
    }

    @Test
    void movementAccountMustMatchPaymentAccount() {
        long otherAccountId = testData.createAccount(customerId, "100.00");

        assertRejected(paymentMovement(otherAccountId, "100.00", "90.00"));
    }

    @Test
    void refundMovementRequiresRefundOfSamePaymentAndIsUnique() {
        long refundId = jdbcTemplate.queryForObject("""
                insert into refunds (payment_id, amount, refund_date, created_at, updated_at)
                values (?, 5.00, now(), now(), now()) returning refund_id
                """, Long.class, paymentId);

        assertRejected(refundMovement(null, "90.00", "95.00"));
        assertRejected(refundMovement(refundId, "90.00", "96.00"));
        assertThat(jdbcTemplate.update(refundMovement(refundId, "90.00", "95.00"))).isEqualTo(1);
        assertRejected(refundMovement(refundId, "95.00", "100.00"));
    }

    @Test
    void idempotencyKeyIsUniquePerCustomerAndOperation() {
        UUID key = UUID.randomUUID();
        String insert = """
                insert into idempotency_records (idempotency_key, customer_id, operation_type, request_hash,
                    response_body, http_status, created_at, updated_at)
                values ('%s', %d, '%s', repeat('a', 64), '{}'::jsonb, 201, now(), now())
                """;
        jdbcTemplate.update(insert.formatted(key, customerId, "PAYMENT"));
        jdbcTemplate.update(insert.formatted(key, customerId, "REFUND"));

        assertRejected(insert.formatted(key, customerId, "PAYMENT"));
    }

    @Test
    void financialRecordsCannotBeDeletedWhileReferenced() {
        jdbcTemplate.update(paymentMovement(accountId, "100.00", "90.00"));

        assertRejected("delete from payments where payment_id = " + paymentId);
        assertRejected("delete from accounts where account_id = " + accountId);
    }

    private String paymentMovement(long movementAccountId, String previous, String current) {
        return """
                insert into movements (account_id, payment_id, refund_id, type, amount, previous_balance,
                    current_balance, movement_date, created_at, updated_at)
                values (%d, %d, null, 'PAYMENT', 10.00, %s, %s, now(), now(), now())
                """.formatted(movementAccountId, paymentId, previous, current);
    }

    private String refundMovement(Long refundId, String previous, String current) {
        return """
                insert into movements (account_id, payment_id, refund_id, type, amount, previous_balance,
                    current_balance, movement_date, created_at, updated_at)
                values (%d, %d, %s, 'REFUND', 5.00, %s, %s, now(), now(), now())
                """.formatted(accountId, paymentId, refundId, previous, current);
    }

    private void assertRejected(String sql) {
        assertThatThrownBy(() -> jdbcTemplate.update(sql)).isInstanceOf(DataIntegrityViolationException.class);
    }
}
