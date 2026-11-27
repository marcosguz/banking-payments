package com.slab.banking.payments.integration.controller;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.slab.banking.payments.integration.AbstractIntegrationTest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

class MovementControllerIT extends AbstractIntegrationTest {
    private static final String MOVEMENTS_URI = "/api/v1/customers/{customerId}/accounts/{accountId}/movements";

    private long customerId;
    private long accountId;
    private long merchantId;

    MovementControllerIT(MockMvc mockMvc, JdbcTemplate jdbcTemplate) {
        super(mockMvc, jdbcTemplate);
    }

    @BeforeEach
    void createFixtures() {
        customerId = testData.createCustomer("Holder");
        accountId = testData.createAccount(customerId, "200.00");
        merchantId = testData.createMerchant("Digital Services");
    }

    @Test
    void getMovements_returnsLedgerWithBalancesTypesAndReferencesNewestFirst() throws Exception {
        long paymentId = createPaymentAndGetId(customerId, accountId, merchantId, "80.00");
        String refund = postRefund(paymentId, customerId, "30.00").andReturn().getResponse().getContentAsString();
        long refundId = ((Number) JsonPath.read(refund, "$.data.refundId")).longValue();

        getJson(MOVEMENTS_URI, customerId, accountId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content", hasSize(2)))
                .andExpect(jsonPath("$.data.content[0].type").value("REFUND"))
                .andExpect(jsonPath("$.data.content[0].accountId").value(accountId))
                .andExpect(jsonPath("$.data.content[0].paymentId").value(paymentId))
                .andExpect(jsonPath("$.data.content[0].refundId").value(refundId))
                .andExpect(jsonPath("$.data.content[0].amount").value(30.00))
                .andExpect(jsonPath("$.data.content[0].previousBalance").value(120.00))
                .andExpect(jsonPath("$.data.content[0].currentBalance").value(150.00))
                .andExpect(jsonPath("$.data.content[0].currency").value("USD"))
                .andExpect(jsonPath("$.data.content[1].type").value("PAYMENT"))
                .andExpect(jsonPath("$.data.content[1].paymentId").value(paymentId))
                .andExpect(jsonPath("$.data.content[1].refundId").value(nullValue()))
                .andExpect(jsonPath("$.data.content[1].amount").value(80.00))
                .andExpect(jsonPath("$.data.content[1].previousBalance").value(200.00))
                .andExpect(jsonPath("$.data.content[1].currentBalance").value(120.00))
                .andExpect(jsonPath("$.data.totalElements").value(2));
    }

    @Test
    void getMovements_paginatesWithStableOrder() throws Exception {
        createPaymentAndGetId(customerId, accountId, merchantId, "1.00");
        createPaymentAndGetId(customerId, accountId, merchantId, "2.00");
        createPaymentAndGetId(customerId, accountId, merchantId, "3.00");

        getJson(MOVEMENTS_URI + "?page=1&size=2", customerId, accountId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content", hasSize(1)))
                .andExpect(jsonPath("$.data.content[0].amount").value(1.00))
                .andExpect(jsonPath("$.data.page").value(1))
                .andExpect(jsonPath("$.data.totalPages").value(2))
                .andExpect(jsonPath("$.data.last").value(true));
    }

    @Test
    void getMovements_returnsEmptyPageForAccountWithoutMovements() throws Exception {
        getJson(MOVEMENTS_URI, customerId, accountId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content", hasSize(0)))
                .andExpect(jsonPath("$.data.totalElements").value(0));
    }

    @Test
    void getMovements_returns404ForAccountOfAnotherCustomer() throws Exception {
        long otherCustomerId = testData.createCustomer("Other");

        getJson(MOVEMENTS_URI, otherCustomerId, accountId)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error.message").value("Account not found"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"page=-1", "size=0", "size=101"})
    void getMovements_rejectsInvalidPagination(String query) throws Exception {
        getJson(MOVEMENTS_URI + "?" + query, customerId, accountId)
                .andExpect(status().isBadRequest());
    }
}
