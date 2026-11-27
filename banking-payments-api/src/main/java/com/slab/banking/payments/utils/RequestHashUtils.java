package com.slab.banking.payments.utils;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

public final class RequestHashUtils {
    private static final String ALGORITHM = "SHA-256";

    private RequestHashUtils() {}

    public static String paymentHash(Long customerId, Long accountId, Long merchantId, BigDecimal amount) {
        return sha256("PAYMENT|customerId=" + customerId
                + "|accountId=" + accountId
                + "|merchantId=" + merchantId
                + "|amount=" + MoneyUtils.normalize(amount).toPlainString());
    }

    public static String refundHash(Long paymentId, Long customerId, BigDecimal amount) {
        return sha256("REFUND|paymentId=" + paymentId
                + "|customerId=" + customerId
                + "|amount=" + MoneyUtils.normalize(amount).toPlainString());
    }

    private static String sha256(String canonicalRequest) {
        try {
            byte[] digest = MessageDigest.getInstance(ALGORITHM).digest(canonicalRequest.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 algorithm is not available", exception);
        }
    }
}
