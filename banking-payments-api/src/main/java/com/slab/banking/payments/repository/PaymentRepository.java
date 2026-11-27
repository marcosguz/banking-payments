package com.slab.banking.payments.repository;

import com.slab.banking.payments.model.Payment;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    String PAYMENT_VIEW_SELECT = """
            select p.paymentId as paymentId, c.customerId as customerId, a.accountId as accountId,
                   m.merchantId as merchantId, m.name as merchantName, p.amount as amount,
                   (select coalesce(sum(r.amount), 0) from Refund r where r.payment.paymentId = p.paymentId)
                       as refundedAmount,
                   p.paymentDate as paymentDate
            from Payment p join p.account a join a.customer c join p.merchant m
            """;

    String ORDER_BY_DATE_DESC = " order by p.paymentDate desc, p.paymentId desc";

    @Query(value = PAYMENT_VIEW_SELECT + " where c.customerId = :customerId" + ORDER_BY_DATE_DESC, countQuery = "select count(p) from Payment p where p.account.customer.customerId = :customerId")
    Page<PaymentView> findViewsByCustomerId(@Param("customerId") Long customerId, Pageable pageable);

    @Query(value = PAYMENT_VIEW_SELECT + " where c.customerId = :customerId and a.accountId = :accountId" + ORDER_BY_DATE_DESC,
            countQuery = "select count(p) from Payment p where p.account.customer.customerId = :customerId"
                    + " and p.account.accountId = :accountId")
    Page<PaymentView> findViewsByCustomerIdAndAccountId(@Param("customerId") Long customerId, @Param("accountId") Long accountId, Pageable pageable);

    @Query(PAYMENT_VIEW_SELECT + " where p.paymentId = :paymentId")
    Optional<PaymentView> findViewById(@Param("paymentId") Long paymentId);


    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Payment p where p.paymentId = :paymentId")
    Optional<Payment> findByIdForUpdate(@Param("paymentId") Long paymentId);
}
