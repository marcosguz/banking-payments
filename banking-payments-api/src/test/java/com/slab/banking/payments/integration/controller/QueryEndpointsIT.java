package com.slab.banking.payments.integration.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.matchesPattern;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.slab.banking.payments.integration.AbstractIntegrationTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

@ExtendWith(OutputCaptureExtension.class)
class QueryEndpointsIT extends AbstractIntegrationTest {
    private static final String UUID_PATTERN = "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$";

    QueryEndpointsIT(MockMvc mockMvc, JdbcTemplate jdbcTemplate) {
        super(mockMvc, jdbcTemplate);
    }

    @Test
    void getCustomers_returnsCustomersInEnvelope() throws Exception {
        long firstId = testData.createCustomer("Customer One");
        testData.createCustomer("Customer Two");

        getJson("/api/v1/customers")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.header.applicationId").value("banking-payments-api"))
                .andExpect(jsonPath("$.header.uuid").value(matchesPattern(UUID_PATTERN)))
                .andExpect(jsonPath("$.header.transactionTime").exists())
                .andExpect(jsonPath("$.error").value(nullValue()))
                .andExpect(jsonPath("$.data", hasSize(2)))
                .andExpect(jsonPath("$.data[0].customerId").value(firstId))
                .andExpect(jsonPath("$.data[0].name").value("Customer One"))
                .andExpect(jsonPath("$.data[0].identityDocument").exists());
    }

    @Test
    void getAccounts_returnsAccountsAndBalancesOfCustomer() throws Exception {
        long customerId = testData.createCustomer("Owner");
        long otherCustomerId = testData.createCustomer("Other");
        long accountId = testData.createAccount(customerId, "5000.00");
        testData.createAccount(otherCustomerId, "10.00");

        getJson("/api/v1/customers/{customerId}/accounts", customerId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].accountId").value(accountId))
                .andExpect(jsonPath("$.data[0].customerId").value(customerId))
                .andExpect(jsonPath("$.data[0].balance").value(5000.00))
                .andExpect(jsonPath("$.data[0].currency").value("USD"));
    }

    @Test
    void getAccounts_returnsEmptyListForCustomerWithoutAccounts() throws Exception {
        long customerId = testData.createCustomer("No accounts");

        getJson("/api/v1/customers/{customerId}/accounts", customerId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(0)));
    }

    @Test
    void getAccounts_returns404ForUnknownCustomer() throws Exception {
        getJson("/api/v1/customers/{customerId}/accounts", 999)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.data").value(nullValue()))
                .andExpect(jsonPath("$.error.code").value("404"))
                .andExpect(jsonPath("$.error.message").value("Customer not found"));
    }

    @Test
    void getAccountById_returnsAccountOfCustomer() throws Exception {
        long customerId = testData.createCustomer("Owner");
        long accountId = testData.createAccount(customerId, "100.00");

        getJson("/api/v1/customers/{customerId}/accounts/{accountId}", customerId, accountId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accountId").value(accountId))
                .andExpect(jsonPath("$.data.balance").value(100.00));
    }

    @Test
    void getAccountById_returns404WhenAccountBelongsToAnotherCustomer() throws Exception {
        long customerId = testData.createCustomer("Owner");
        long otherCustomerId = testData.createCustomer("Other");
        long foreignAccountId = testData.createAccount(otherCustomerId, "100.00");

        getJson("/api/v1/customers/{customerId}/accounts/{accountId}", customerId, foreignAccountId)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error.message").value("Account not found"));
    }

    @Test
    void getAccountById_returns400ForNonPositiveIdentifier() throws Exception {
        getJson("/api/v1/customers/{customerId}/accounts/{accountId}", 0, -1)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.code").value("400"))
                .andExpect(jsonPath("$.error.details").value(
                        "accountId: must be greater than zero; customerId: must be greater than zero"));
    }

    @Test
    void getAccountById_returns400ForNonNumericIdentifier() throws Exception {
        getJson("/api/v1/customers/{customerId}/accounts", "abc")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.details").value("customerId: has an invalid format"));
    }

    @Test
    void getMerchants_returnsMerchants() throws Exception {
        long merchantId = testData.createMerchant("Tech Store");

        getJson("/api/v1/merchants")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].merchantId").value(merchantId))
                .andExpect(jsonPath("$.data[0].name").value("Tech Store"));
    }

    @Test
    void unsupportedMethod_returnsUniform404Envelope() throws Exception {
        mockMvc.perform(delete("/api/v1/merchants"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error.message").value("Resource not found"));
    }

    @Test
    void responseUuid_isTheTraceIdWrittenToLogs(CapturedOutput output) throws Exception {
        String response = getJson("/api/v1/merchants").andReturn().getResponse().getContentAsString();
        String uuid = JsonPath.read(response, "$.header.uuid");

        assertThat(output.getOut()).contains("[" + uuid + "]").contains("Solicitud finalizada");
    }
}
