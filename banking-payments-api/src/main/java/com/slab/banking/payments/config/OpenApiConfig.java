package com.slab.banking.payments.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import io.swagger.v3.oas.models.media.JsonSchema;
import io.swagger.v3.oas.models.media.ObjectSchema;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.responses.ApiResponses;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
public class OpenApiConfig {
    private static final String SCHEMA_PREFIX = "#/components/schemas/";
    private static final String ERROR_ENVELOPE = "ErrorEnvelopeResponse";
    private static final List<String> ENVELOPE_FIELDS = List.of("header", "data", "error");

    @Bean
    public OpenAPI bankingPaymentsOpenApi() {
        return new OpenAPI().info(new Info()
                .title("Banking Payments API")
                .version("v1")
                .description("""
                        REST API to query customers, accounts and merchants, create payments, \
                        register total or partial refunds and query movements. \
                        Financial POST operations require the X-Idempotency-Key header (UUID). \
                        All business responses are wrapped in an envelope with header, data and error. \
                        This demo has no authentication and is not production ready.""")
                .license(new License().name(
                        "Technical assessment - demo only")));
    }

    @Bean
    public OpenApiCustomizer envelopeSchemaCustomizer() {
        return openApi -> {
            customizeSuccessSchemas(openApi);
            registerErrorSchema(openApi);
            customizeErrorResponses(openApi);
        };
    }

    private void customizeSuccessSchemas(OpenAPI openApi) {
        openApi.getComponents().getSchemas()
                .forEach((name, schema) -> customizeSuccessSchema(name, schema));
    }

    private void customizeSuccessSchema(String name, Schema<?> schema) {
        if (!name.startsWith("EnvelopeResponse") || schema.getProperties() == null) return;

        schema.addProperty("error", nullSchema());
        schema.setRequired(ENVELOPE_FIELDS);
        schema.setDescription("Successful response envelope");

        if (schema.getProperties().get("data") instanceof Schema<?> dataSchema) dataSchema.setDescription("Successful business payload");
    }
    private void registerErrorSchema(OpenAPI openApi) {
        var schema = new ObjectSchema();

        schema.setDescription("Failed response envelope");
        schema.addProperty("header", schemaReference("Header"));
        schema.addProperty("data", nullSchema());
        schema.addProperty("error", schemaReference("Error"));
        schema.setRequired(ENVELOPE_FIELDS);

        openApi.getComponents().addSchemas(ERROR_ENVELOPE, schema);
    }

    private void customizeErrorResponses(OpenAPI openApi) {
        openApi.getPaths().forEach((path, pathItem) -> {
            if (path.startsWith("/api/v1/")) pathItem.readOperations().forEach(operation -> customizeOperationErrors(operation.getResponses()));
        });
    }

    private boolean isErrorResponse(String code) {
        return code.matches("[45][0-9]{2}");
    }

    private Schema<?> schemaReference(String name) {
        return new Schema<>().$ref(SCHEMA_PREFIX + name);
    }

    private Schema<?> nullSchema() {
        var schema = new JsonSchema();
        schema.setTypes(Set.of("null"));
        return schema;
    }

    private Map<String, Object> errorExample(String code, String description) {
        Map<String, Object> example = new LinkedHashMap<>();

        example.put("header", Map.of(
                "applicationId", "banking-payments-api",
                "uuid", "550e8400-e29b-41d4-a716-446655440000",
                "transactionTime", "2026-11-26T23:30:00Z"));

        example.put("data", null);

        example.put("error", Map.of(
                "code", code,
                "message", description,
                "details", "The request could not be processed",
                "date", "2026-11-26T23:30:00Z"));

        return example;
    }

    private ApiResponse internalServerErrorResponse() {
        return new ApiResponse()
                .description("Unexpected internal server error")
                .content(new Content().addMediaType("application/json", new MediaType().schema(schemaReference(ERROR_ENVELOPE))));
    }

    private void customizeOperationErrors(ApiResponses responses) {
        responses.putIfAbsent("500", internalServerErrorResponse());

        responses.forEach((code, response) -> {
            if (isErrorResponse(code) && response.getContent() != null) {
                response.getContent().values().forEach(mediaType -> {
                    mediaType.setSchema(schemaReference(ERROR_ENVELOPE));
                    mediaType.setExample(errorExample(code, response.getDescription()));
                });
            }
        });
    }
}
