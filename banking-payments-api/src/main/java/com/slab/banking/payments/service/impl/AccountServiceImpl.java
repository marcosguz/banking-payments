package com.slab.banking.payments.service.impl;

import com.slab.banking.payments.dto.response.AccountResponseDTO;
import com.slab.banking.payments.exception.AppException;
import com.slab.banking.payments.exception.ErrorMetadata;
import com.slab.banking.payments.repository.AccountRepository;
import com.slab.banking.payments.service.AccountService;
import com.slab.banking.payments.service.CustomerService;
import com.slab.banking.payments.service.mapper.AccountMapper;
import java.util.List;
import org.slf4j.Logger;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class AccountServiceImpl implements AccountService {
    private final AccountRepository accountRepository;
    private final CustomerService customerService;
    private final AccountMapper accountMapper;
    private final Logger logger;

    public AccountServiceImpl(AccountRepository accountRepository, CustomerService customerService, AccountMapper accountMapper, Logger logger) {
        this.accountRepository = accountRepository;
        this.customerService = customerService;
        this.accountMapper = accountMapper;
        this.logger = logger;
    }

    @Override
    public List<AccountResponseDTO> getAccountsByCustomerId(Long customerId) {
        customerService.ensureCustomerExists(customerId);
        List<AccountResponseDTO> accounts = accountMapper.toResponses(accountRepository.findByCustomerId(customerId));
        logger.debug("Cuentas consultadas: customerId={} total={}", customerId, accounts.size());
        return accounts;
    }

    @Override
    public AccountResponseDTO getAccountById(Long customerId, Long accountId) {
        customerService.ensureCustomerExists(customerId);
        return accountRepository.findByIdAndCustomerId(accountId, customerId)
                .map(accountMapper::toResponse)
                .orElseThrow(() -> accountNotFound(customerId, accountId));
    }

    @Override
    public void ensureAccountBelongsToCustomer(Long customerId, Long accountId) {
        customerService.ensureCustomerExists(customerId);
        if (!accountRepository.existsByIdAndCustomerId(accountId, customerId)) throw accountNotFound(customerId, accountId);
    }

    private AppException accountNotFound(Long customerId, Long accountId) {
        logger.warn("Cuenta no encontrada para el cliente: customerId={} accountId={}", customerId, accountId);
        return new AppException(ErrorMetadata.ACCOUNT_NOT_FOUND);
    }
}
