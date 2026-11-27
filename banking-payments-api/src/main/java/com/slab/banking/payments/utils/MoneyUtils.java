package com.slab.banking.payments.utils;

import java.math.BigDecimal;
import java.math.RoundingMode;


public final class MoneyUtils {
    public static final String CURRENCY = "USD";
    public static final int SCALE = 2;

    private MoneyUtils() {}

    public static BigDecimal normalize(BigDecimal amount) {
        return amount.setScale(SCALE, RoundingMode.UNNECESSARY);
    }
}
