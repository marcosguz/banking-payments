package com.slab.banking.payments.service.impl;

import com.slab.banking.payments.exception.AppException;
import com.slab.banking.payments.exception.ErrorMetadata;
import com.slab.banking.payments.model.Customer;
import com.slab.banking.payments.model.IdempotencyRecord;
import com.slab.banking.payments.model.OperationType;
import com.slab.banking.payments.repository.IdempotencyRecordRepository;
import com.slab.banking.payments.service.IdempotencyService;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;


@Service
@Transactional(propagation = Propagation.MANDATORY)
public class IdempotencyServiceImpl implements IdempotencyService {
    private final IdempotencyRecordRepository idempotencyRecordRepository;
    private final JsonMapper jsonMapper;
    private final Logger logger;

    public IdempotencyServiceImpl(IdempotencyRecordRepository idempotencyRecordRepository, JsonMapper jsonMapper, Logger logger) {
        this.idempotencyRecordRepository = idempotencyRecordRepository;
        this.jsonMapper = jsonMapper;
        this.logger = logger;
    }

    @Override
    public <T> Optional<T> findStoredResponse(Long customerId, OperationType operationType, UUID idempotencyKey, String requestHash, Class<T> responseType) {
        return idempotencyRecordRepository.findByScope(customerId, operationType, idempotencyKey).map(stored -> readResponse(stored, requestHash, responseType));
    }

    @Override
    public void saveResponse(Customer customer, OperationType operationType, UUID idempotencyKey, String requestHash, Object response, int httpStatus) {
        idempotencyRecordRepository.save(IdempotencyRecord.builder()
                .customer(customer)
                .operationType(operationType)
                .idempotencyKey(idempotencyKey)
                .requestHash(requestHash)
                .responseBody(jsonMapper.writeValueAsString(response))
                .httpStatus((short) httpStatus)
                .build());
        logger.debug("Registro de idempotencia preparado: customerId={} operación={}", customer.getCustomerId(), operationType);
    }

    private <T> T readResponse(IdempotencyRecord stored, String requestHash, Class<T> responseType) {
        if (!stored.getRequestHash().equals(requestHash)) {
            logger.warn("Clave de idempotencia reutilizada con datos diferentes: recordId={} operación={}", stored.getIdempotencyRecordId(), stored.getOperationType());
            throw new AppException(ErrorMetadata.IDEMPOTENCY_KEY_CONFLICT);
        }
        logger.info("Solicitud repetida: se devuelve el resultado original: recordId={} operación={}", stored.getIdempotencyRecordId(), stored.getOperationType());
        return jsonMapper.readValue(stored.getResponseBody(), responseType);
    }
}
