package com.slab.banking.payments.integration.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.reset;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.slab.banking.payments.dto.request.PaymentRequestDTO;
import com.slab.banking.payments.integration.AbstractIntegrationTest;
import com.slab.banking.payments.service.MovementService;
import com.slab.banking.payments.service.PaymentService;
import java.math.BigDecimal;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.util.AopTestUtils;
import org.springframework.test.web.servlet.MockMvc;


class TransactionRollbackIT extends AbstractIntegrationTest {
    @MockitoSpyBean
    private MovementService movementService;

    private final PaymentService paymentService;
    private MovementService movementServiceSpy;

    private long customerId;
    private long accountId;
    private long merchantId;

    TransactionRollbackIT(MockMvc mockMvc, JdbcTemplate jdbcTemplate, PaymentService paymentService) {
        super(mockMvc, jdbcTemplate);
        this.paymentService = paymentService;
    }

    @BeforeEach
    void createFixtures() {
        movementServiceSpy = AopTestUtils.getUltimateTargetObject(movementService);
        customerId = testData.createCustomer("Rollback");
        accountId = testData.createAccount(customerId, "100.00");
        merchantId = testData.createMerchant("Store");
    }

    @AfterEach
    void resetSpy() {
        reset(movementServiceSpy);
    }

    @Test
    void failureWhileRegisteringPaymentMovement_rollsBackEverything() throws Exception {
        doThrow(new IllegalStateException("Induced movement failure")).when(movementServiceSpy).registerPaymentMovement(any(), any(), any());

        postPayment(customerId, accountId, merchantId, "40.00")
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.error.code").value("500"))
                .andExpect(jsonPath("$.error.details").value("An unexpected error occurred while processing the request"));

        assertThat(testData.balanceOf(accountId)).isEqualByComparingTo("100.00");
        assertThat(testData.count("payments")).isZero();
        assertThat(testData.count("movements")).isZero();
        assertThat(testData.count("idempotency_records")).isZero();
    }

    @Test
    void failureWhileRegisteringRefundMovement_rollsBackEverything() throws Exception {
        long paymentId = paymentService.createPayment(UUID.randomUUID(), new PaymentRequestDTO(customerId, accountId, merchantId, new BigDecimal("40.00"))).paymentId();
        doThrow(new IllegalStateException("Induced movement failure")).when(movementServiceSpy).registerRefundMovement(any(), any(), any());

        postRefund(paymentId, customerId, "10.00").andExpect(status().isInternalServerError());

        assertThat(testData.balanceOf(accountId)).isEqualByComparingTo("60.00");
        assertThat(testData.count("refunds")).isZero();
        assertThat(testData.countMovements("REFUND")).isZero();
        assertThat(testData.count("idempotency_records")).isEqualTo(1);
    }
}
