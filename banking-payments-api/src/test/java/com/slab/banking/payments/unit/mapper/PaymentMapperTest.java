package com.slab.banking.payments.unit.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import com.slab.banking.payments.dto.response.PaymentDetailResponseDTO;
import com.slab.banking.payments.dto.response.PaymentResponseDTO;
import com.slab.banking.payments.dto.response.RefundResponseDTO;
import com.slab.banking.payments.model.PaymentStatus;
import com.slab.banking.payments.repository.PaymentView;
import com.slab.banking.payments.service.mapper.PaymentMapper;
import com.slab.banking.payments.service.mapper.impl.PaymentMapperImpl;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.api.Test;

class PaymentMapperTest {
    private final PaymentMapper mapper = new PaymentMapperImpl();

    @ParameterizedTest
    @CsvSource({
            "100.00, 0, COMPLETED, 100.00",
            "100.00, 0.01, PARTIALLY_REFUNDED, 99.99",
            "100.00, 99.99, PARTIALLY_REFUNDED, 0.01",
            "100.00, 100.00, REFUNDED, 0.00"
    })
    void toResponse_calculatesStatusAndRefundableAmount(String amount, String refunded, PaymentStatus status,
                                                        String refundable) {
        PaymentResponseDTO response = mapper.toResponse(view(amount, refunded));

        assertThat(response.status()).isEqualTo(status);
        assertThat(response.refundableAmount()).isEqualTo(new BigDecimal(refundable));
        assertThat(response.refundedAmount().scale()).isEqualTo(2);
        assertThat(response.currency()).isEqualTo("USD");
    }

    @Test
    void toDetailResponse_includesRefunds() {
        RefundResponseDTO refund = new RefundResponseDTO(1L, 10L, new BigDecimal("40.00"), Instant.now());

        PaymentDetailResponseDTO detail = mapper.toDetailResponse(view("100.00", "40.00"), List.of(refund));

        assertThat(detail.paymentId()).isEqualTo(10L);
        assertThat(detail.merchantName()).isEqualTo("Tech Store");
        assertThat(detail.status()).isEqualTo(PaymentStatus.PARTIALLY_REFUNDED);
        assertThat(detail.refunds()).containsExactly(refund);
    }

    private static PaymentView view(String amount, String refunded) {
        return new PaymentView() {
            public Long getPaymentId() { return 10L; }
            public Long getCustomerId() { return 1L; }
            public Long getAccountId() { return 2L; }
            public Long getMerchantId() { return 3L; }
            public String getMerchantName() { return "Tech Store"; }
            public BigDecimal getAmount() { return new BigDecimal(amount); }
            public BigDecimal getRefundedAmount() { return new BigDecimal(refunded); }
            public Instant getPaymentDate() { return Instant.parse("2026-11-26T23:30:00Z"); }
        };
    }
}
