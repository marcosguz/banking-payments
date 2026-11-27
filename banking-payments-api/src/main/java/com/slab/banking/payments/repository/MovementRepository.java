package com.slab.banking.payments.repository;

import com.slab.banking.payments.model.Movement;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MovementRepository extends JpaRepository<Movement, Long> {
    @Query(value = """
            select m.movementId as movementId, a.accountId as accountId, p.paymentId as paymentId,
                   r.refundId as refundId, m.type as type, m.amount as amount,
                   m.previousBalance as previousBalance, m.currentBalance as currentBalance,
                   m.movementDate as movementDate
            from Movement m join m.account a join m.payment p left join m.refund r
            where a.accountId = :accountId
            order by m.movementDate desc, m.movementId desc
            """,
            countQuery = "select count(m) from Movement m where m.account.accountId = :accountId")
    Page<MovementView> findViewsByAccountId(@Param("accountId") Long accountId, Pageable pageable);
}
