package com.slab.banking.payments.integration.repository;

import static org.assertj.core.api.Assertions.assertThat;

import com.slab.banking.payments.integration.AbstractIntegrationTest;
import java.math.BigDecimal;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;


class SeedMigrationIT extends AbstractIntegrationTest {
    private static final String SCHEMA = "seed_verification";

    private final DataSource dataSource;

    SeedMigrationIT(MockMvc mockMvc, JdbcTemplate jdbcTemplate, DataSource dataSource) {
        super(mockMvc, jdbcTemplate);
        this.dataSource = dataSource;
    }

    @Test
    void seedMigrationLoadsFictitiousDataAndSynchronizesSequences() {
        jdbcTemplate.execute("drop schema if exists " + SCHEMA + " cascade");
        Flyway.configure()
                .dataSource(dataSource)
                .schemas(SCHEMA)
                .locations("classpath:db/migration", "classpath:db/seed")
                .load()
                .migrate();

        assertThat(count("customers")).isEqualTo(3);
        assertThat(count("accounts")).isEqualTo(6);
        assertThat(count("merchants")).isEqualTo(5);
        assertThat(count("payments")).isZero();
        assertThat(count("refunds")).isZero();
        assertThat(count("movements")).isZero();
        assertThat(jdbcTemplate.queryForObject(
                "select balance from " + SCHEMA + ".accounts where account_number = '1000000004'", BigDecimal.class))
                .isEqualByComparingTo("100.00");
        assertThat(jdbcTemplate.queryForObject(
                "select name from " + SCHEMA + ".customers where customer_id = 1", String.class))
                .isEqualTo("James Wilson");

        Long nextCustomerId = jdbcTemplate.queryForObject("""
                insert into %s.customers (name, identity_document, created_at, updated_at)
                values ('New', 'NEW0000001', now(), now()) returning customer_id
                """.formatted(SCHEMA), Long.class);
        assertThat(nextCustomerId).isEqualTo(4L);
    }

    private int count(String table) {
        return jdbcTemplate.queryForObject("select count(*) from " + SCHEMA + "." + table, Integer.class);
    }
}
