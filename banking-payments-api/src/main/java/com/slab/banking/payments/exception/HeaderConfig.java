package com.slab.banking.payments.exception;

import com.slab.banking.payments.dto.common.Header;
import com.slab.banking.payments.logs.RequestLoggingFilter;
import java.time.Instant;
import java.util.UUID;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;


@Component
public class HeaderConfig {
    private final String applicationId;

    public HeaderConfig(@Value("${spring.application.name}") String applicationId) {
        this.applicationId = applicationId;
    }

    public Header createHeader() {
        String traceId = MDC.get(RequestLoggingFilter.TRACE_ID);
        String uuid = traceId != null ? traceId : UUID.randomUUID().toString();
        return new Header(applicationId, uuid, Instant.now());
    }
}
