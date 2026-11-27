package com.slab.banking.payments.repository;

import com.slab.banking.payments.model.Merchant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MerchantRepository extends JpaRepository<Merchant, Long> {
    List<Merchant> findAllByOrderByMerchantIdAsc();
}
