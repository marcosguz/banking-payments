package com.slab.banking.payments.service;

import com.slab.banking.payments.model.Customer;
import com.slab.banking.payments.model.OperationType;
import java.util.Optional;
import java.util.UUID;


public interface IdempotencyService {
    <T> Optional<T> findStoredResponse(Long customerId, OperationType operationType, UUID idempotencyKey, String requestHash, Class<T> responseType);
    void saveResponse(Customer customer, OperationType operationType, UUID idempotencyKey, String requestHash, Object response, int httpStatus);
}
