package com.slab.banking.payments.integration.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.slab.banking.payments.integration.AbstractIntegrationTest;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

class RefundControllerIT extends AbstractIntegrationTest {
    private long customerId;
    private long accountId;
    private long paymentId;

    RefundControllerIT(MockMvc mockMvc, JdbcTemplate jdbcTemplate) {
        super(mockMvc, jdbcTemplate);
    }

    @BeforeEach
    void createPaidFixture() throws Exception {
        customerId = testData.createCustomer("Payer");
        accountId = testData.createAccount(customerId, "500.00");
        long merchantId = testData.createMerchant("Tech Store");
        paymentId = createPaymentAndGetId(customerId, accountId, merchantId, "100.00");
    }

    @Test
    void createRefund_totalRefundRestoresBalanceAndMarksPaymentRefunded() throws Exception {
        postRefund(paymentId, customerId, "100.00")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.refundId").isNumber())
                .andExpect(jsonPath("$.data.paymentId").value(paymentId))
                .andExpect(jsonPath("$.data.amount").value(100.00))
                .andExpect(jsonPath("$.data.refundDate").exists());

        assertThat(testData.balanceOf(accountId)).isEqualByComparingTo("500.00");
        assertThat(testData.countMovements("REFUND")).isEqualTo(1);
        getJson("/api/v1/payments/{paymentId}?customerId={customerId}", paymentId, customerId)
                .andExpect(jsonPath("$.data.status").value("REFUNDED"))
                .andExpect(jsonPath("$.data.refundedAmount").value(100.00))
                .andExpect(jsonPath("$.data.refundableAmount").value(0.00))
                .andExpect(jsonPath("$.data.refunds", hasSize(1)));
    }

    @Test
    void createRefund_multiplePartialRefundsUpToTheExactRemainder() throws Exception {
        postRefund(paymentId, customerId, "30.00").andExpect(status().isCreated());
        getJson("/api/v1/payments/{paymentId}?customerId={customerId}", paymentId, customerId)
                .andExpect(jsonPath("$.data.status").value("PARTIALLY_REFUNDED"))
                .andExpect(jsonPath("$.data.refundableAmount").value(70.00));

        postRefund(paymentId, customerId, "45.50").andExpect(status().isCreated());
        postRefund(paymentId, customerId, "24.50").andExpect(status().isCreated());

        assertThat(testData.refundedAmountOf(paymentId)).isEqualByComparingTo("100.00");
        assertThat(testData.balanceOf(accountId)).isEqualByComparingTo("500.00");
        assertThat(testData.countMovements("REFUND")).isEqualTo(3);
        getJson("/api/v1/payments/{paymentId}?customerId={customerId}", paymentId, customerId)
                .andExpect(jsonPath("$.data.status").value("REFUNDED"))
                .andExpect(jsonPath("$.data.refunds", hasSize(3)));
    }

    @Test
    void createRefund_rejectsAmountAboveRefundableRemainder() throws Exception {
        postRefund(paymentId, customerId, "60.00").andExpect(status().isCreated());

        postRefund(paymentId, customerId, "40.01")
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.error.message").value("Refund amount exceeds refundable amount"));

        assertThat(testData.refundedAmountOf(paymentId)).isEqualByComparingTo("60.00");
        assertThat(testData.balanceOf(accountId)).isEqualByComparingTo("460.00");
        assertThat(testData.countMovements("REFUND")).isEqualTo(1);
    }

    @Test
    void createRefund_rejectsDirectRefundAbovePaymentAmount() throws Exception {
        postRefund(paymentId, customerId, "100.01").andExpect(status().is(422));

        assertThat(testData.count("refunds")).isZero();
    }

    @Test
    void createRefund_rejectsFullyRefundedPayment() throws Exception {
        postRefund(paymentId, customerId, "100.00").andExpect(status().isCreated());

        postRefund(paymentId, customerId, "0.01")
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.error.message").value("Payment already fully refunded"));

        assertThat(testData.count("refunds")).isEqualTo(1);
    }

    @Test
    void createRefund_returns404ForPaymentOfAnotherCustomerOrUnknownPayment() throws Exception {
        long otherCustomerId = testData.createCustomer("Other");

        postRefund(paymentId, otherCustomerId, "10.00")
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error.message").value("Payment not found"));
        postRefund(999, customerId, "10.00").andExpect(status().isNotFound());
        postRefund(paymentId, 999, "10.00")
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error.message").value("Customer not found"));

        assertThat(testData.count("refunds")).isZero();
        assertThat(testData.balanceOf(accountId)).isEqualByComparingTo("400.00");
    }

    @ParameterizedTest
    @ValueSource(strings = {"0", "-5.00", "null", "1.999", "123456789012345678.00"})
    void createRefund_rejectsInvalidAmounts(String amount) throws Exception {
        postRefund(paymentId, customerId, amount).andExpect(status().isBadRequest());

        assertThat(testData.count("refunds")).isZero();
    }

    @Test
    void createRefund_repeatedWithSameKey_returnsOriginalRefundOnce() throws Exception {
        UUID key = UUID.randomUUID();
        String first = postRefund(key, paymentId, refundBody(customerId, "10.00"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String second = postRefund(key, paymentId, refundBody(customerId, "10.0"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();

        assertThat((Object) JsonPath.read(second, "$.data")).isEqualTo(JsonPath.read(first, "$.data"));
        assertThat(testData.count("refunds")).isEqualTo(1);
        assertThat(testData.balanceOf(accountId)).isEqualByComparingTo("410.00");
    }

    @Test
    void createRefund_sameKeyForAnotherPayment_returns409BecausePaymentIdIsHashed() throws Exception {
        long secondPaymentId = createPaymentAndGetId(customerId, accountId,
                testData.createMerchant("Energy Services"), "50.00");
        UUID key = UUID.randomUUID();
        postRefund(key, paymentId, refundBody(customerId, "10.00")).andExpect(status().isCreated());

        postRefund(key, secondPaymentId, refundBody(customerId, "10.00"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error.message").value("Idempotency key conflict"));

        assertThat(testData.count("refunds")).isEqualTo(1);
    }

    @Test
    void paymentAndRefund_canShareTheSameKeyBecauseScopesDiffer() throws Exception {
        UUID key = UUID.randomUUID();
        long merchantId = testData.createMerchant("Telecommunications");
        postPayment(key, paymentBody(customerId, accountId, merchantId, "5.00")).andExpect(status().isCreated());

        postRefund(key, paymentId, refundBody(customerId, "5.00")).andExpect(status().isCreated());
    }
}
