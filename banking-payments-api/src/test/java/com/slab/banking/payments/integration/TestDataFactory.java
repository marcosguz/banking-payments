package com.slab.banking.payments.integration;

import java.math.BigDecimal;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.jdbc.core.JdbcTemplate;


public class TestDataFactory {
    private static final AtomicInteger SEQUENCE = new AtomicInteger();

    private final JdbcTemplate jdbcTemplate;

    public TestDataFactory(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public long createCustomer(String name) {
        return jdbcTemplate.queryForObject("""
                insert into customers (name, identity_document, created_at, updated_at)
                values (?, ?, now(), now()) returning customer_id
                """, Long.class, name, "IT" + nextNumber());
    }

    public long createAccount(long customerId, String balance) {
        return jdbcTemplate.queryForObject("""
                insert into accounts (customer_id, account_number, balance, created_at, updated_at)
                values (?, ?, ?, now(), now()) returning account_id
                """, Long.class, customerId, "9" + nextNumber(), new BigDecimal(balance));
    }

    public long createMerchant(String name) {
        return jdbcTemplate.queryForObject("""
                insert into merchants (name, created_at, updated_at)
                values (?, now(), now()) returning merchant_id
                """, Long.class, name);
    }

    public BigDecimal balanceOf(long accountId) {
        return jdbcTemplate.queryForObject("select balance from accounts where account_id = ?", BigDecimal.class, accountId);
    }

    public int count(String table) {
        return jdbcTemplate.queryForObject("select count(*) from " + table, Integer.class);
    }

    public int countMovements(String type) {
        return jdbcTemplate.queryForObject("select count(*) from movements where type = ?", Integer.class, type);
    }

    public BigDecimal refundedAmountOf(long paymentId) {
        return jdbcTemplate.queryForObject("select coalesce(sum(amount), 0) from refunds where payment_id = ?", BigDecimal.class, paymentId);
    }

    private static String nextNumber() {
        return String.format("%09d", SEQUENCE.incrementAndGet());
    }
}
