package com.slab.banking.payments.repository;

import com.slab.banking.payments.model.Account;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AccountRepository extends JpaRepository<Account, Long> {
    @Query("select a from Account a where a.customer.customerId = :customerId order by a.accountId")
    List<Account> findByCustomerId(@Param("customerId") Long customerId);

    @Query("select a from Account a where a.accountId = :accountId and a.customer.customerId = :customerId")
    Optional<Account> findByIdAndCustomerId(@Param("accountId") Long accountId, @Param("customerId") Long customerId);

    @Query("select count(a) > 0 from Account a where a.accountId = :accountId and a.customer.customerId = :customerId")
    boolean existsByIdAndCustomerId(@Param("accountId") Long accountId, @Param("customerId") Long customerId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Account a where a.accountId = :accountId")
    Optional<Account> findByIdForUpdate(@Param("accountId") Long accountId);
}
