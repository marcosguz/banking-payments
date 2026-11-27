package com.slab.banking.payments.unit.exception;

import static org.assertj.core.api.Assertions.assertThat;

import com.slab.banking.payments.dto.common.EnvelopeResponse;
import com.slab.banking.payments.exception.ApiResponseFactory;
import com.slab.banking.payments.exception.AppException;
import com.slab.banking.payments.exception.ErrorMetadata;
import com.slab.banking.payments.exception.ExceptionType;
import com.slab.banking.payments.exception.GlobalExceptionHandler;
import com.slab.banking.payments.exception.HeaderConfig;
import com.slab.banking.payments.logs.RequestLoggingFilter;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.dao.CannotAcquireLockException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import org.junit.jupiter.api.BeforeEach;

import java.util.UUID;

class GlobalExceptionHandlerTest {
    private final GlobalExceptionHandler handler = new GlobalExceptionHandler(new ApiResponseFactory(new HeaderConfig("banking-payments-api")), LoggerFactory.getLogger(GlobalExceptionHandler.class));
    private final Logger capturedLogger = (Logger) LoggerFactory.getLogger(GlobalExceptionHandler.class);

    private final ListAppender<ILoggingEvent> logAppender = new ListAppender<>();

    @BeforeEach
    void configureLogCapture() {
        logAppender.start();
        capturedLogger.addAppender(logAppender);
    }

    @AfterEach
    void clearMdc() {
        capturedLogger.detachAppender(logAppender);
        logAppender.stop();
        MDC.clear();
    }

    @ParameterizedTest
    @CsvSource({
            "VALIDATION, 400",
            "NOT_FOUND, 404",
            "CONFLICT, 409",
            "BUSINESS_RULE, 422",
            "INTERNAL_SERVER_ERROR, 500",
            "SERVICE_UNAVAILABLE, 503"
    })
    void exceptionTypes_mapToApprovedHttpStatuses(ExceptionType type, int expectedStatus) {
        assertThat(type.httpStatus().value()).isEqualTo(expectedStatus);
    }

    @Test
    void appException_buildsErrorEnvelopeWithCorrelatedHeader() {
        MDC.put(RequestLoggingFilter.TRACE_ID, "550e8400-e29b-41d4-a716-446655440001");

        ResponseEntity<EnvelopeResponse<Void>> response = handler.handleAppException(new AppException(ErrorMetadata.INSUFFICIENT_BALANCE));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.UNPROCESSABLE_CONTENT);
        EnvelopeResponse<Void> body = response.getBody();
        assertThat(body).isNotNull();
        assertThat(body.data()).isNull();
        assertThat(body.header().applicationId()).isEqualTo("banking-payments-api");
        assertThat(body.header().uuid()).isEqualTo("550e8400-e29b-41d4-a716-446655440001");
        assertThat(body.error().code()).isEqualTo("422");
        assertThat(body.error().message()).isEqualTo("Insufficient account balance");
        assertThat(body.error().details()).isEqualTo("The requested amount exceeds the available balance");
        assertThat(body.error().date()).isNotNull();
    }

    @Test
    void unexpectedException_isSanitized() {
        ResponseEntity<EnvelopeResponse<Void>> response = handler.handleUnexpected(new IllegalStateException("SELECT * FROM accounts failed at line 42"));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
        assertThat(response.getBody().error().details()).doesNotContain("SELECT").doesNotContain("accounts");
    }

    @Test
    void integrityViolation_hidesConstraintNames() {
        ResponseEntity<EnvelopeResponse<Void>> response = handler.handleDataIntegrity(new DataIntegrityViolationException("violates check constraint ck_accounts_balance_non_negative"));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(response.getBody().error().details()).doesNotContain("ck_accounts");
    }

    @Test
    void lockFailure_mapsTo503() {
        ResponseEntity<EnvelopeResponse<Void>> response = handler.handleLockFailure(new CannotAcquireLockException("canceling statement due to lock timeout"));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
        assertThat(response.getBody().error().details()).doesNotContain("lock timeout");
    }

    @Test
    void unexpectedException_doesNotExposeSensitiveDataInLogs() {
        IllegalStateException exception = new IllegalStateException("password=TEST_SECRET", new RuntimeException("accountNumber=1234567890"));

        handler.handleUnexpected(exception);

        assertThat(logAppender.list)
                .singleElement()
                .satisfies(event -> {
                    assertThat(event.getLevel()).isEqualTo(Level.ERROR);
                    assertThat(event.getFormattedMessage())
                            .contains("IllegalStateException")
                            .doesNotContain("TEST_SECRET")
                            .doesNotContain("password")
                            .doesNotContain("1234567890");

                    assertThat(event.getThrowableProxy()).isNull();
                });
    }

    @Test
    void integrityViolation_doesNotExposeDatabaseDetailsInLogs() {
        DataIntegrityViolationException exception = new DataIntegrityViolationException("Constraint ck_accounts_balance_non_negative", new RuntimeException("SQL INSERT INTO accounts"));

        handler.handleDataIntegrity(exception);

        assertThat(logAppender.list)
                .singleElement()
                .satisfies(event -> {
                    assertThat(event.getLevel()).isEqualTo(Level.ERROR);
                    assertThat(event.getFormattedMessage())
                            .contains("DataIntegrityViolationException")
                            .doesNotContain("ck_accounts")
                            .doesNotContain("INSERT INTO");

                    assertThat(event.getThrowableProxy()).isNull();
                });
    }

    @Test
    void unexpectedException_preservesTraceCorrelationInLogs() {
        String traceId = UUID.randomUUID().toString();
        MDC.put(RequestLoggingFilter.TRACE_ID, traceId);

        handler.handleUnexpected(new IllegalStateException("Internal failure"));

        assertThat(logAppender.list)
                .singleElement()
                .satisfies(event -> {
                    assertThat(event.getMDCPropertyMap()).containsEntry(RequestLoggingFilter.TRACE_ID, traceId);
                    assertThat(event.getThrowableProxy()).isNull();
                });
    }
}
