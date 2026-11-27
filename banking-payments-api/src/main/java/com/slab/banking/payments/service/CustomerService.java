package com.slab.banking.payments.service;

import com.slab.banking.payments.dto.response.CustomerResponseDTO;
import java.util.List;

public interface CustomerService {
    List<CustomerResponseDTO> getCustomers();
    void ensureCustomerExists(Long customerId);
}
