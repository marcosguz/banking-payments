package com.slab.banking.payments.integration.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.slab.banking.payments.integration.AbstractIntegrationTest;
import java.math.BigDecimal;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

class PaymentControllerIT extends AbstractIntegrationTest {
    private long customerId;
    private long accountId;
    private long merchantId;

    PaymentControllerIT(MockMvc mockMvc, JdbcTemplate jdbcTemplate) {
        super(mockMvc, jdbcTemplate);
    }

    @BeforeEach
    void createFixtures() {
        customerId = testData.createCustomer("Payer");
        accountId = testData.createAccount(customerId, "100.00");
        merchantId = testData.createMerchant("Supermarket");
    }

    @Test
    void createPayment_debitsAccountAndRecordsOneMovement() throws Exception {
        postPayment(customerId, accountId, merchantId, "30.50")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.error").value(nullValue()))
                .andExpect(jsonPath("$.data.paymentId").isNumber())
                .andExpect(jsonPath("$.data.customerId").value(customerId))
                .andExpect(jsonPath("$.data.accountId").value(accountId))
                .andExpect(jsonPath("$.data.merchantId").value(merchantId))
                .andExpect(jsonPath("$.data.merchantName").value("Supermarket"))
                .andExpect(jsonPath("$.data.amount").value(30.50))
                .andExpect(jsonPath("$.data.refundedAmount").value(0.00))
                .andExpect(jsonPath("$.data.refundableAmount").value(30.50))
                .andExpect(jsonPath("$.data.currency").value("USD"))
                .andExpect(jsonPath("$.data.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.paymentDate").exists());

        assertThat(testData.balanceOf(accountId)).isEqualByComparingTo("69.50");
        assertThat(testData.count("payments")).isEqualTo(1);
        assertThat(testData.countMovements("PAYMENT")).isEqualTo(1);
        assertThat(testData.count("idempotency_records")).isEqualTo(1);
    }

    @Test
    void createPayment_allowsUsingTheExactBalance() throws Exception {
        postPayment(customerId, accountId, merchantId, "100.00").andExpect(status().isCreated());

        assertThat(testData.balanceOf(accountId)).isEqualByComparingTo("0.00");
    }

    @Test
    void createPayment_rejectsInsufficientBalanceWithoutSideEffects() throws Exception {
        postPayment(customerId, accountId, merchantId, "100.01")
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.data").value(nullValue()))
                .andExpect(jsonPath("$.error.code").value("422"))
                .andExpect(jsonPath("$.error.message").value("Insufficient account balance"))
                .andExpect(jsonPath("$.error.details").value("The requested amount exceeds the available balance"))
                .andExpect(jsonPath("$.error.date").exists());

        assertNoFinancialEffects();
    }

    @Test
    void createPayment_rejectsPaymentFromZeroBalanceAccount() throws Exception {
        long emptyAccountId = testData.createAccount(customerId, "0.00");

        postPayment(customerId, emptyAccountId, merchantId, "0.01").andExpect(status().is(422));

        assertThat(testData.balanceOf(emptyAccountId)).isEqualByComparingTo("0.00");
        assertThat(testData.count("movements")).isZero();
    }

    @ParameterizedTest
    @ValueSource(strings = {"0", "0.00", "-1.00", "null", "10.001", "123456789012345678.00", "\"abc\""})
    void createPayment_rejectsInvalidAmounts(String amount) throws Exception {
        postPayment(customerId, accountId, merchantId, amount)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.code").value("400"));

        assertNoFinancialEffects();
    }

    @Test
    void createPayment_reportsFieldValidationDetails() throws Exception {
        postPayment(UUID.randomUUID(), "{\"customerId\":1,\"accountId\":1,\"merchantId\":1,\"amount\":10.001}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.details").value("amount: must have at most 17 integer digits and 2 decimals"));
    }

    @Test
    void createPayment_rejectsMalformedJson() throws Exception {
        postPayment(UUID.randomUUID(), "{\"customerId\":")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("Malformed request"));
    }

    @Test
    void createPayment_returns404ForUnknownCustomerAccountOrMerchant() throws Exception {
        postPayment(999, accountId, merchantId, "10.00")
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error.message").value("Customer not found"));
        postPayment(customerId, 999, merchantId, "10.00")
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error.message").value("Account not found"));
        postPayment(customerId, accountId, 999, "10.00")
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error.message").value("Merchant not found"));

        assertNoFinancialEffects();
    }

    @Test
    void createPayment_rejectsAccountOfAnotherCustomer() throws Exception {
        long otherCustomerId = testData.createCustomer("Other");
        long foreignAccountId = testData.createAccount(otherCustomerId, "500.00");

        postPayment(customerId, foreignAccountId, merchantId, "10.00")
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error.message").value("Account not found"));

        assertThat(testData.balanceOf(foreignAccountId)).isEqualByComparingTo("500.00");
        assertThat(testData.count("payments")).isZero();
    }

    @Test
    void createPayment_requiresIdempotencyHeader() throws Exception {
        mockMvc.perform(post("/api/v1/payments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(paymentBody(customerId, accountId, merchantId, "10.00")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("Missing idempotency key"));

        assertNoFinancialEffects();
    }

    @Test
    void createPayment_rejectsInvalidIdempotencyHeader() throws Exception {
        mockMvc.perform(post("/api/v1/payments")
                        .header(IDEMPOTENCY_HEADER, "not-a-uuid")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(paymentBody(customerId, accountId, merchantId, "10.00")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("Invalid idempotency key"));

        assertNoFinancialEffects();
    }

    @Test
    void createPayment_repeatedWithSameKeyAndData_returnsOriginalResultOnce() throws Exception {
        UUID key = UUID.randomUUID();
        String body = paymentBody(customerId, accountId, merchantId, "40.00");

        String first = postPayment(key, body).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String second = postPayment(key, paymentBody(customerId, accountId, merchantId, "40"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        assertThat((Object) JsonPath.read(second, "$.data")).isEqualTo(JsonPath.read(first, "$.data"));
        assertThat((String) JsonPath.read(second, "$.header.uuid"))
                .isNotEqualTo(JsonPath.read(first, "$.header.uuid"));
        assertThat(testData.balanceOf(accountId)).isEqualByComparingTo("60.00");
        assertThat(testData.count("payments")).isEqualTo(1);
        assertThat(testData.count("movements")).isEqualTo(1);
    }

    @Test
    void createPayment_repeatedWithSameKeyAndDifferentData_returns409() throws Exception {
        UUID key = UUID.randomUUID();
        postPayment(key, paymentBody(customerId, accountId, merchantId, "40.00")).andExpect(status().isCreated());

        postPayment(key, paymentBody(customerId, accountId, merchantId, "41.00"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error.code").value("409"))
                .andExpect(jsonPath("$.error.message").value("Idempotency key conflict"));

        assertThat(testData.balanceOf(accountId)).isEqualByComparingTo("60.00");
        assertThat(testData.count("payments")).isEqualTo(1);
    }

    @Test
    void createPayment_rejectedRequestIsNotStoredAndCanBeRetriedWithSameKey() throws Exception {
        UUID key = UUID.randomUUID();
        String body = paymentBody(customerId, accountId, merchantId, "150.00");
        postPayment(key, body).andExpect(status().is(422));
        jdbcTemplate.update("update accounts set balance = 200.00 where account_id = ?", accountId);

        postPayment(key, body).andExpect(status().isCreated());

        assertThat(testData.balanceOf(accountId)).isEqualByComparingTo("50.00");
    }

    @Test
    void getPayments_returnsPageOrderedByDateAndIdDescending() throws Exception {
        long first = createPaymentAndGetId(customerId, accountId, merchantId, "10.00");
        long second = createPaymentAndGetId(customerId, accountId, merchantId, "20.00");
        long third = createPaymentAndGetId(customerId, accountId, merchantId, "30.00");

        getJson("/api/v1/customers/{customerId}/payments?page=0&size=2", customerId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content", hasSize(2)))
                .andExpect(jsonPath("$.data.content[0].paymentId").value(third))
                .andExpect(jsonPath("$.data.content[1].paymentId").value(second))
                .andExpect(jsonPath("$.data.page").value(0))
                .andExpect(jsonPath("$.data.size").value(2))
                .andExpect(jsonPath("$.data.totalElements").value(3))
                .andExpect(jsonPath("$.data.totalPages").value(2))
                .andExpect(jsonPath("$.data.first").value(true))
                .andExpect(jsonPath("$.data.last").value(false));

        getJson("/api/v1/customers/{customerId}/payments?page=1&size=2", customerId)
                .andExpect(jsonPath("$.data.content", hasSize(1)))
                .andExpect(jsonPath("$.data.content[0].paymentId").value(first))
                .andExpect(jsonPath("$.data.last").value(true));
    }

    @Test
    void getPayments_usesDefaultPaginationAndReturnsEmptyPage() throws Exception {
        getJson("/api/v1/customers/{customerId}/payments", customerId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content", hasSize(0)))
                .andExpect(jsonPath("$.data.size").value(20))
                .andExpect(jsonPath("$.data.totalElements").value(0));
    }

    @Test
    void getPayments_filtersByAccountOfCustomer() throws Exception {
        long secondAccountId = testData.createAccount(customerId, "100.00");
        createPaymentAndGetId(customerId, accountId, merchantId, "10.00");
        long filtered = createPaymentAndGetId(customerId, secondAccountId, merchantId, "20.00");

        getJson("/api/v1/customers/{customerId}/payments?accountId={accountId}", customerId, secondAccountId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content", hasSize(1)))
                .andExpect(jsonPath("$.data.content[0].paymentId").value(filtered));
    }

    @Test
    void getPayments_rejectsForeignAccountFilterAndUnknownCustomer() throws Exception {
        long otherCustomerId = testData.createCustomer("Other");
        long foreignAccountId = testData.createAccount(otherCustomerId, "10.00");

        getJson("/api/v1/customers/{customerId}/payments?accountId={accountId}", customerId, foreignAccountId)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error.message").value("Account not found"));
        getJson("/api/v1/customers/{customerId}/payments", 999)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error.message").value("Customer not found"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"page=-1", "size=0", "size=101", "size=abc", "accountId=0"})
    void getPayments_rejectsInvalidQueryParameters(String query) throws Exception {
        getJson("/api/v1/customers/{customerId}/payments?" + query, customerId)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.code").value("400"));
    }

    @Test
    void getPaymentById_returnsDetailWithEmptyRefunds() throws Exception {
        long paymentId = createPaymentAndGetId(customerId, accountId, merchantId, "25.00");

        getJson("/api/v1/payments/{paymentId}?customerId={customerId}", paymentId, customerId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.paymentId").value(paymentId))
                .andExpect(jsonPath("$.data.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.refundedAmount").value(0.00))
                .andExpect(jsonPath("$.data.refundableAmount").value(25.00))
                .andExpect(jsonPath("$.data.refunds", hasSize(0)));
    }

    @Test
    void getPaymentById_returns404ForAnotherCustomerOrUnknownPayment() throws Exception {
        long paymentId = createPaymentAndGetId(customerId, accountId, merchantId, "25.00");
        long otherCustomerId = testData.createCustomer("Other");

        getJson("/api/v1/payments/{paymentId}?customerId={customerId}", paymentId, otherCustomerId)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error.message").value("Payment not found"));
        getJson("/api/v1/payments/{paymentId}?customerId={customerId}", 999, customerId)
                .andExpect(status().isNotFound());
    }

    @Test
    void getPaymentById_requiresCustomerId() throws Exception {
        getJson("/api/v1/payments/{paymentId}", 1)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.details").value("customerId: is required"));
    }

    private void assertNoFinancialEffects() {
        assertThat(testData.balanceOf(accountId)).isEqualByComparingTo(new BigDecimal("100.00"));
        assertThat(testData.count("payments")).isZero();
        assertThat(testData.count("movements")).isZero();
        assertThat(testData.count("idempotency_records")).isZero();
    }
}
