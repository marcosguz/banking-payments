package com.slab.banking.payments.config;

import com.slab.banking.payments.exception.AppException;
import com.slab.banking.payments.exception.ErrorMetadata;
import com.slab.banking.payments.utils.IdempotencyConstants;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.UUID;
import org.slf4j.Logger;
import org.springframework.http.HttpMethod;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;


@Component
public class IdempotencyKeyInterceptor implements HandlerInterceptor {
    private final Logger logger;

    public IdempotencyKeyInterceptor(Logger logger) {
        this.logger = logger;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (!HttpMethod.POST.matches(request.getMethod())) return true;
        String headerValue = request.getHeader(IdempotencyConstants.IDEMPOTENCY_KEY_HEADER);
        if (headerValue == null || headerValue.isBlank()) {
            logger.warn("Solicitud rechazada: falta la cabecera de idempotencia");
            throw new AppException(ErrorMetadata.MISSING_IDEMPOTENCY_KEY);
        }
        if (!isValidUuid(headerValue)) {
            logger.warn("Solicitud rechazada: la cabecera de idempotencia no es un UUID válido");
            throw new AppException(ErrorMetadata.INVALID_IDEMPOTENCY_KEY);
        }
        logger.debug("Cabecera de idempotencia validada correctamente");
        return true;
    }

    private boolean isValidUuid(String value) {
        try {
            return UUID.fromString(value).toString().equalsIgnoreCase(value.trim());
        } catch (IllegalArgumentException exception) {
            return false;
        }
    }
}
