package com.slab.banking.payments.service.impl;

import com.slab.banking.payments.dto.response.CustomerResponseDTO;
import com.slab.banking.payments.exception.AppException;
import com.slab.banking.payments.exception.ErrorMetadata;
import com.slab.banking.payments.repository.CustomerRepository;
import com.slab.banking.payments.service.CustomerService;
import com.slab.banking.payments.service.mapper.CustomerMapper;
import java.util.List;
import org.slf4j.Logger;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class CustomerServiceImpl implements CustomerService {
    private final CustomerRepository customerRepository;
    private final CustomerMapper customerMapper;
    private final Logger logger;

    public CustomerServiceImpl(CustomerRepository customerRepository, CustomerMapper customerMapper, Logger logger) {
        this.customerRepository = customerRepository;
        this.customerMapper = customerMapper;
        this.logger = logger;
    }

    @Override
    public List<CustomerResponseDTO> getCustomers() {
        List<CustomerResponseDTO> customers = customerMapper.toResponses(customerRepository.findAllByOrderByCustomerIdAsc());
        logger.debug("Clientes consultados: total={}", customers.size());
        return customers;
    }

    @Override
    public void ensureCustomerExists(Long customerId) {
        if (!customerRepository.existsById(customerId)) {
            logger.warn("Cliente no encontrado: customerId={}", customerId);
            throw new AppException(ErrorMetadata.CUSTOMER_NOT_FOUND);
        }
    }
}
