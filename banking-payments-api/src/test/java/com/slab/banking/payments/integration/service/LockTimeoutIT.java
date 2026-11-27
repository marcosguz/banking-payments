package com.slab.banking.payments.integration.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.slab.banking.payments.integration.AbstractIntegrationTest;
import java.math.BigDecimal;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.support.TransactionTemplate;


class LockTimeoutIT extends AbstractIntegrationTest {
    private final TransactionTemplate transactionTemplate;

    LockTimeoutIT(MockMvc mockMvc, JdbcTemplate jdbcTemplate, TransactionTemplate transactionTemplate) {
        super(mockMvc, jdbcTemplate);
        this.transactionTemplate = transactionTemplate;
    }

    @Test
    void paymentWaitingForLockedAccount_returns503AfterLockTimeout() throws Exception {
        long customerId = testData.createCustomer("Locked");
        long accountId = testData.createAccount(customerId, "100.00");
        long merchantId = testData.createMerchant("Store");
        CountDownLatch lockAcquired = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);

        CompletableFuture<Void> lockHolder = CompletableFuture.runAsync(() -> transactionTemplate.executeWithoutResult(
                status -> {
                    jdbcTemplate.queryForObject("select balance from accounts where account_id = ? for update",
                            BigDecimal.class, accountId);
                    lockAcquired.countDown();
                    awaitQuietly(release);
                }));
        try {
            assertThat(lockAcquired.await(10, TimeUnit.SECONDS)).isTrue();

            postPayment(customerId, accountId, merchantId, "10.00")
                    .andExpect(status().isServiceUnavailable())
                    .andExpect(jsonPath("$.error.code").value("503"))
                    .andExpect(jsonPath("$.error.message").value("Service temporarily unavailable"));
        } finally {
            release.countDown();
            lockHolder.get(10, TimeUnit.SECONDS);
        }

        assertThat(testData.balanceOf(accountId)).isEqualByComparingTo("100.00");
        assertThat(testData.count("payments")).isZero();
    }

    private static void awaitQuietly(CountDownLatch latch) {
        try {
            latch.await(30, TimeUnit.SECONDS);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
        }
    }
}
