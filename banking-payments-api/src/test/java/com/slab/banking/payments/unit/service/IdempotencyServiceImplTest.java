package com.slab.banking.payments.unit.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.slab.banking.payments.dto.response.RefundResponseDTO;
import com.slab.banking.payments.exception.AppException;
import com.slab.banking.payments.exception.ErrorMetadata;
import com.slab.banking.payments.model.Customer;
import com.slab.banking.payments.model.IdempotencyRecord;
import com.slab.banking.payments.model.OperationType;
import com.slab.banking.payments.repository.IdempotencyRecordRepository;
import com.slab.banking.payments.service.impl.IdempotencyServiceImpl;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.slf4j.LoggerFactory;
import tools.jackson.databind.json.JsonMapper;

@ExtendWith(MockitoExtension.class)
class IdempotencyServiceImplTest {

    private static final UUID KEY = UUID.randomUUID();
    private static final String HASH = "a".repeat(64);

    @Mock
    private IdempotencyRecordRepository repository;

    private final JsonMapper jsonMapper = JsonMapper.builder().build();
    private IdempotencyServiceImpl idempotencyService;

    @BeforeEach
    void setUp() {
        idempotencyService = new IdempotencyServiceImpl(repository, jsonMapper, LoggerFactory.getLogger(IdempotencyServiceImpl.class));
    }

    @Test
    void findStoredResponse_returnsEmptyWhenKeyWasNotUsed() {
        when(repository.findByScope(1L, OperationType.REFUND, KEY)).thenReturn(Optional.empty());

        assertThat(idempotencyService.findStoredResponse(1L, OperationType.REFUND, KEY, HASH, RefundResponseDTO.class)).isEmpty();
    }

    @Test
    void savedResponse_isReturnedUnchangedForTheSameRequest() {
        RefundResponseDTO original = new RefundResponseDTO(5L, 20L, new BigDecimal("10.00"), Instant.parse("2026-11-26T23:30:00.123456Z"));
        ArgumentCaptor<IdempotencyRecord> captor = ArgumentCaptor.forClass(IdempotencyRecord.class);

        idempotencyService.saveResponse(Customer.builder().customerId(1L).build(), OperationType.REFUND, KEY, HASH, original, 201);
        verify(repository).save(captor.capture());
        when(repository.findByScope(1L, OperationType.REFUND, KEY)).thenReturn(Optional.of(captor.getValue()));

        Optional<RefundResponseDTO> replayed = idempotencyService.findStoredResponse(1L, OperationType.REFUND, KEY, HASH, RefundResponseDTO.class);

        assertThat(captor.getValue().getHttpStatus()).isEqualTo((short) 201);
        assertThat(replayed).contains(original);
    }

    @Test
    void findStoredResponse_rejectsSameKeyWithDifferentRequest() {
        IdempotencyRecord stored = IdempotencyRecord.builder().idempotencyKey(KEY)
                .operationType(OperationType.PAYMENT).requestHash(HASH).responseBody("{}").httpStatus((short) 201)
                .build();
        when(repository.findByScope(1L, OperationType.PAYMENT, KEY)).thenReturn(Optional.of(stored));

        assertThatThrownBy(() -> idempotencyService.findStoredResponse(1L, OperationType.PAYMENT, KEY,
                "b".repeat(64), RefundResponseDTO.class))
                .isInstanceOf(AppException.class)
                .extracting(exception -> ((AppException) exception).getMetadata())
                .isEqualTo(ErrorMetadata.IDEMPOTENCY_KEY_CONFLICT);
    }
}
