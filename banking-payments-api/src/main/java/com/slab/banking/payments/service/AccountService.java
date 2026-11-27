package com.slab.banking.payments.service;

import com.slab.banking.payments.dto.response.AccountResponseDTO;
import java.util.List;

public interface AccountService {
    List<AccountResponseDTO> getAccountsByCustomerId(Long customerId);
    AccountResponseDTO getAccountById(Long customerId, Long accountId);
    void ensureAccountBelongsToCustomer(Long customerId, Long accountId);
}
