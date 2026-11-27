package com.slab.banking.payments.logs;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;


@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class RequestLoggingFilter extends OncePerRequestFilter {
    public static final String TRACE_ID = "traceId";
    private final Logger logger;

    public RequestLoggingFilter(Logger logger) {
        this.logger = logger;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain) throws ServletException, IOException {
        long startNanos = System.nanoTime();
        MDC.put(TRACE_ID, UUID.randomUUID().toString());
        try {
            logger.info("Solicitud recibida: método={} ruta={}", request.getMethod(), request.getRequestURI());
            chain.doFilter(request, response);
        } finally {
            long elapsedMillis = (System.nanoTime() - startNanos) / 1_000_000;
            logger.info("Solicitud finalizada: método={} ruta={} estado={} duraciónMs={}", request.getMethod(), request.getRequestURI(), response.getStatus(), elapsedMillis);
            MDC.clear();
        }
    }
}
