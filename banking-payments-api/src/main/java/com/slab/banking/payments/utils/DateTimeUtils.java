package com.slab.banking.payments.utils;

import java.time.Instant;
import java.time.temporal.ChronoUnit;


public final class DateTimeUtils {
    private DateTimeUtils() {}

    public static Instant now() {
        return Instant.now().truncatedTo(ChronoUnit.MICROS);
    }
}
