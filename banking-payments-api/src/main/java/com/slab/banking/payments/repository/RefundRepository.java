package com.slab.banking.payments.repository;

import com.slab.banking.payments.model.Refund;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RefundRepository extends JpaRepository<Refund, Long> {
    @Query("select r from Refund r where r.payment.paymentId = :paymentId order by r.refundDate desc, r.refundId desc")
    List<Refund> findByPaymentId(@Param("paymentId") Long paymentId);

    @Query("select coalesce(sum(r.amount), 0) from Refund r where r.payment.paymentId = :paymentId")
    BigDecimal sumAmountByPaymentId(@Param("paymentId") Long paymentId);
}
