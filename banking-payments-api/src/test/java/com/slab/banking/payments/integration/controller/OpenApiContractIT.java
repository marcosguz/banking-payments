
package com.slab.banking.payments.integration.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.slab.banking.payments.integration.AbstractIntegrationTest;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

class OpenApiContractIT extends AbstractIntegrationTest {
    private static final String SCHEMA_PREFIX = "#/components/schemas/";
    private static final String ERROR_SCHEMA = SCHEMA_PREFIX + "ErrorEnvelopeResponse";

    OpenApiContractIT(MockMvc mockMvc, JdbcTemplate jdbcTemplate) {
        super(mockMvc, jdbcTemplate);
    }

    @Test
    void openApi_returnsAllBusinessEndpoints() throws Exception {
        String document = getOpenApiDocument();

        String version = JsonPath.read(document, "$.openapi");
        Map<String, Object> paths = JsonPath.read(document, "$.paths");

        assertThat(version).isEqualTo("3.1.0");

        assertThat(paths.keySet()).containsExactlyInAnyOrder(
                "/api/v1/customers",
                "/api/v1/customers/{customerId}/accounts",
                "/api/v1/customers/{customerId}/accounts/{accountId}",
                "/api/v1/merchants",
                "/api/v1/payments",
                "/api/v1/customers/{customerId}/payments",
                "/api/v1/payments/{paymentId}",
                "/api/v1/payments/{paymentId}/refunds",
                "/api/v1/customers/{customerId}/accounts/{accountId}/movements"
        );
    }

    @Test
    void openApi_successResponsesContainDataAndNullError() throws Exception {
        String document = getOpenApiDocument();

        Map<String, Map<String, Object>> schemas = JsonPath.read(document, "$.components.schemas");

        List<String> successSchemas = schemas.keySet().stream()
                .filter(name -> name.startsWith("EnvelopeResponse"))
                .toList();

        assertThat(successSchemas).hasSize(9);

        for (String name : successSchemas) {
            String path = "$.components.schemas['" + name + "']";

            List<String> required = JsonPath.read(document, path + ".required");
            String errorType = JsonPath.read(document, path + ".properties.error.type");
            Map<String, Object> data = JsonPath.read(document, path + ".properties.data");

            assertThat(required).containsExactlyInAnyOrder("header", "data", "error");

            assertThat(errorType).isEqualTo("null");
            assertThat(data).doesNotContainEntry("type", "null");
            assertThat(data).doesNotContainKeys("oneOf", "anyOf", "nullable");

            assertThat(data.containsKey("$ref") || "array".equals(data.get("type"))).isTrue();
        }
    }

    @Test
    void openApi_errorEnvelopeContainsNullDataAndTypedError() throws Exception {
        String document = getOpenApiDocument();
        String path = "$.components.schemas.ErrorEnvelopeResponse";

        String dataType = JsonPath.read(document, path + ".properties.data.type");
        String errorRef = JsonPath.read(document, path + ".properties.error['$ref']");
        String headerRef = JsonPath.read(document, path + ".properties.header['$ref']");
        List<String> required = JsonPath.read(document, path + ".required");

        assertThat(dataType).isEqualTo("null");
        assertThat(errorRef).isEqualTo(SCHEMA_PREFIX + "Error");
        assertThat(headerRef).isEqualTo(SCHEMA_PREFIX + "Header");

        assertThat(required).containsExactlyInAnyOrder("header", "data", "error");
    }

    @Test
    void openApi_allOperationsDocumentInternalServerError() throws Exception {
        String document = getOpenApiDocument();

        List<Map<String, Object>> responses = JsonPath.read(document, "$.paths.*.*.responses");

        assertThat(responses).hasSize(9);

        for (Map<String, Object> response : responses) {
            assertThat(response).containsKey("500");
            String schema = JsonPath.read(response, "$['500'].content['application/json'].schema['$ref']");
            assertThat(schema).isEqualTo(ERROR_SCHEMA);
        }
    }

    @Test
    void openApi_allErrorResponsesUseErrorEnvelope() throws Exception {
        String document = getOpenApiDocument();
        List<Map<String, Object>> responses = JsonPath.read(document, "$.paths.*.*.responses");

        int errorCount = 0;

        for (Map<String, Object> response : responses) {
            for (String code : response.keySet()) {
                if (!code.matches("[45][0-9]{2}")) continue;

                String path = "$['" + code + "'].content['application/json']";
                String schema = JsonPath.read(response, path + ".schema['$ref']");
                String exampleCode = JsonPath.read(response, path + ".example.error.code");
                Object exampleData = JsonPath.read(response, path + ".example.data");

                assertThat(schema).isEqualTo(ERROR_SCHEMA);
                assertThat(exampleCode).isEqualTo(code);
                assertThat(exampleData).isNull();

                errorCount++;
            }
        }

        assertThat(errorCount).isEqualTo(29);
    }

    @Test
    void openApi_movementRefundIdSupportsIntegerAndNull() throws Exception {
        String document = getOpenApiDocument();
        List<String> types = JsonPath.read(document, "$.components.schemas.MovementResponseDTO.properties.refundId.type");

        assertThat(types).containsExactlyInAnyOrder("integer", "null");
    }

    @Test
    void openApi_financialOperationsRequireIdempotencyKey() throws Exception {
        String document = getOpenApiDocument();

        assertIdempotencyHeader(document, "/api/v1/payments");
        assertIdempotencyHeader(document, "/api/v1/payments/{paymentId}/refunds");
    }

    private void assertIdempotencyHeader(String document, String endpoint) {
        List<Map<String, Object>> headers = JsonPath.read(document, "$.paths['" + endpoint + "'].post.parameters" + "[?(@.name == 'X-Idempotency-Key')]");

        assertThat(headers).hasSize(1);

        Map<String, Object> header = headers.getFirst();

        assertThat(header).containsEntry("in", "header").containsEntry("required", true);

        String format = JsonPath.read(header, "$.schema.format");

        assertThat(format).isEqualTo("uuid");
    }

    private String getOpenApiDocument() throws Exception {
        return getJson("/v3/api-docs")
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
    }
}
