package com.slab.banking.payments.repository;

import com.slab.banking.payments.model.IdempotencyRecord;
import com.slab.banking.payments.model.OperationType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface IdempotencyRecordRepository extends JpaRepository<IdempotencyRecord, Long> {
    @Query("""
            select i from IdempotencyRecord i
            where i.customer.customerId = :customerId
              and i.operationType = :operationType
              and i.idempotencyKey = :idempotencyKey
            """)
    Optional<IdempotencyRecord> findByScope(@Param("customerId") Long customerId, @Param("operationType") OperationType operationType, @Param("idempotencyKey") UUID idempotencyKey);
}
