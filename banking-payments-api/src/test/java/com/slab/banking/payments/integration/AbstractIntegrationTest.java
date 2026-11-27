package com.slab.banking.payments.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.jayway.jsonpath.JsonPath;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;


@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
public abstract class AbstractIntegrationTest {
    protected static final String IDEMPOTENCY_HEADER = "X-Idempotency-Key";

    protected final MockMvc mockMvc;
    protected final JdbcTemplate jdbcTemplate;
    protected final TestDataFactory testData;

    protected AbstractIntegrationTest(MockMvc mockMvc, JdbcTemplate jdbcTemplate) {
        this.mockMvc = mockMvc;
        this.jdbcTemplate = jdbcTemplate;
        this.testData = new TestDataFactory(jdbcTemplate);
    }

    @BeforeEach
    void cleanDatabase() {
        jdbcTemplate.execute("""
                truncate table movements, refunds, idempotency_records, payments, accounts, merchants, customers
                restart identity
                """);
    }

    protected ResultActions postPayment(UUID key, String body) throws Exception {
        return mockMvc.perform(post("/api/v1/payments")
                .header(IDEMPOTENCY_HEADER, key.toString())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    protected ResultActions postPayment(long customerId, long accountId, long merchantId, String amount) throws Exception {
        return postPayment(UUID.randomUUID(), paymentBody(customerId, accountId, merchantId, amount));
    }

    protected ResultActions postRefund(UUID key, long paymentId, String body) throws Exception {
        return mockMvc.perform(post("/api/v1/payments/{paymentId}/refunds", paymentId)
                .header(IDEMPOTENCY_HEADER, key.toString())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    protected ResultActions postRefund(long paymentId, long customerId, String amount) throws Exception {
        return postRefund(UUID.randomUUID(), paymentId, refundBody(customerId, amount));
    }

    protected ResultActions getJson(String uriTemplate, Object... uriVariables) throws Exception {
        return mockMvc.perform(get(uriTemplate, uriVariables));
    }

    protected long createPaymentAndGetId(long customerId, long accountId, long merchantId, String amount) throws Exception {
        String response = postPayment(customerId, accountId, merchantId, amount).andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(response, "$.data.paymentId")).longValue();
    }

    protected static String paymentBody(long customerId, long accountId, long merchantId, String amount) {
        return """
                {"customerId":%d,"accountId":%d,"merchantId":%d,"amount":%s}
                """.formatted(customerId, accountId, merchantId, amount);
    }

    protected static String refundBody(long customerId, String amount) {
        return """
                {"customerId":%d,"amount":%s}
                """.formatted(customerId, amount);
    }
}
