package com.slab.banking.payments.exception;

import com.slab.banking.payments.dto.common.EnvelopeResponse;
import jakarta.persistence.LockTimeoutException;
import jakarta.persistence.PessimisticLockException;
import jakarta.validation.ConstraintViolationException;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;


@ControllerAdvice
public class GlobalExceptionHandler {
    private final ApiResponseFactory responseFactory;
    private final Logger logger;

    public GlobalExceptionHandler(ApiResponseFactory responseFactory, Logger logger) {
        this.responseFactory = responseFactory;
        this.logger = logger;
    }

    @ExceptionHandler(AppException.class)
    public ResponseEntity<EnvelopeResponse<Void>> handleAppException(AppException exception) {
        ErrorMetadata metadata = exception.getMetadata();
        logger.warn("Operación rechazada: código={} tipo={}", metadata, metadata.type());
        return responseFactory.error(metadata);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<EnvelopeResponse<Void>> handleBodyValidation(MethodArgumentNotValidException exception) {
        String details = exception.getBindingResult().getFieldErrors().stream()
                .map(error -> error.getField() + ": " + error.getDefaultMessage())
                .sorted()
                .collect(Collectors.joining("; "));
        return validationError(details);
    }

    @ExceptionHandler(HandlerMethodValidationException.class)
    public ResponseEntity<EnvelopeResponse<Void>> handleMethodValidation(HandlerMethodValidationException exception) {
        String details = exception.getParameterValidationResults().stream()
                .flatMap(result -> result
                        .getResolvableErrors()
                        .stream()
                        .map(error -> describe(result.getMethodParameter().getParameterName(), error)))
                .sorted()
                .collect(Collectors.joining("; "));
        return validationError(details);
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<EnvelopeResponse<Void>> handleConstraintViolation(ConstraintViolationException exception) {
        String details = exception
                .getConstraintViolations()
                .stream()
                .map(violation -> lastPathNode(violation.getPropertyPath().toString()) + ": " + violation.getMessage())
                .sorted()
                .collect(Collectors.joining("; "));
        return validationError(details);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<EnvelopeResponse<Void>> handleTypeMismatch(MethodArgumentTypeMismatchException exception) {
        return validationError(exception.getName() + ": has an invalid format");
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<EnvelopeResponse<Void>> handleMissingParameter(MissingServletRequestParameterException exception) {
        return validationError(exception.getParameterName() + ": is required");
    }

    @ExceptionHandler(MissingRequestHeaderException.class)
    public ResponseEntity<EnvelopeResponse<Void>> handleMissingHeader(MissingRequestHeaderException exception) {
        return validationError(exception.getHeaderName() + ": is required");
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, HttpMediaTypeNotSupportedException.class})
    public ResponseEntity<EnvelopeResponse<Void>> handleUnreadableBody(Exception exception) {
        logger.warn("Cuerpo de la solicitud no legible: causa={}", exception.getClass().getSimpleName());
        return responseFactory.error(ErrorMetadata.MALFORMED_REQUEST);
    }

    @ExceptionHandler({NoResourceFoundException.class, HttpRequestMethodNotSupportedException.class})
    public ResponseEntity<EnvelopeResponse<Void>> handleUnknownEndpoint(Exception exception) {
        logger.warn("Ruta o método no soportado: causa={}", exception.getClass().getSimpleName());
        return responseFactory.error(ErrorMetadata.RESOURCE_NOT_FOUND);
    }

    @ExceptionHandler({PessimisticLockingFailureException.class, QueryTimeoutException.class, PessimisticLockException.class, LockTimeoutException.class})
    public ResponseEntity<EnvelopeResponse<Void>> handleLockFailure(Exception exception) {
        logger.warn("No se pudo adquirir el bloqueo dentro del tiempo límite: causa={}", exception.getClass().getSimpleName());
        return responseFactory.error(ErrorMetadata.RESOURCE_BUSY);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<EnvelopeResponse<Void>> handleDataIntegrity(DataIntegrityViolationException exception) {
        logger.error("Violación de integridad de datos detectada: causa={}", exception.getClass().getSimpleName());
        return responseFactory.error(ErrorMetadata.DATA_CONFLICT);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<EnvelopeResponse<Void>> handleUnexpected(Exception exception) {
        logger.error("Error inesperado al procesar la solicitud: causa={}", exception.getClass().getSimpleName());
        return responseFactory.error(ErrorMetadata.INTERNAL_ERROR);
    }

    private ResponseEntity<EnvelopeResponse<Void>> validationError(String details) {
        logger.warn("Solicitud rechazada por validación de parámetros");
        return responseFactory.error(ErrorMetadata.INVALID_REQUEST, details);
    }

    private String describe(String parameterName, MessageSourceResolvable error) {
        String field = error instanceof FieldError fieldError ? fieldError.getField() : parameterName;
        return field + ": " + error.getDefaultMessage();
    }

    private String lastPathNode(String propertyPath) {
        return Stream.of(propertyPath.split("\\.")).reduce((first, second) -> second).orElse(propertyPath);
    }
}
