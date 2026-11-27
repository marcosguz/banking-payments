-- Fictitious demo data, loaded only by the local and docker profiles.
-- No payments, refunds or movements are preloaded.

INSERT INTO customers (customer_id, name, identity_document, created_at, updated_at) VALUES
    (1, 'James Wilson',     'TEST000001', NOW(), NOW()),
    (2, 'Emily Carter',     'TEST000002', NOW(), NOW()),
    (3, 'Michael Anderson', 'TEST000003', NOW(), NOW());

INSERT INTO accounts (account_id, customer_id, account_number, balance, created_at, updated_at) VALUES
    (1, 1, '1000000001', 5000.00, NOW(), NOW()),
    (2, 1, '1000000002', 1500.00, NOW(), NOW()),
    (3, 2, '1000000003', 2500.00, NOW(), NOW()),
    (4, 2, '1000000004',  100.00, NOW(), NOW()),
    (5, 3, '1000000005',    0.00, NOW(), NOW()),
    (6, 3, '1000000006',  750.00, NOW(), NOW());

INSERT INTO merchants (merchant_id, name, created_at, updated_at) VALUES
    (1, 'Tech Store',         NOW(), NOW()),
    (2, 'Supermarket',        NOW(), NOW()),
    (3, 'Digital Services',   NOW(), NOW()),
    (4, 'Energy Services',    NOW(), NOW()),
    (5, 'Telecommunications', NOW(), NOW());

-- Explicit identifiers were inserted: move identity sequences past them to avoid collisions.
SELECT setval(pg_get_serial_sequence('customers', 'customer_id'), (SELECT MAX(customer_id) FROM customers));
SELECT setval(pg_get_serial_sequence('accounts', 'account_id'), (SELECT MAX(account_id) FROM accounts));
SELECT setval(pg_get_serial_sequence('merchants', 'merchant_id'), (SELECT MAX(merchant_id) FROM merchants));
