-- Indexes supporting foreign keys, ownership checks and the paginated queries
-- (ordered by date DESC, id DESC). B-tree indexes are scanned backwards for DESC ordering.

CREATE INDEX idx_accounts_customer_id ON accounts (customer_id);

CREATE INDEX idx_payments_account_date_id ON payments (account_id, payment_date, payment_id);
CREATE INDEX idx_payments_merchant_id ON payments (merchant_id);

CREATE INDEX idx_refunds_payment_id ON refunds (payment_id);

CREATE INDEX idx_movements_account_date_id ON movements (account_id, movement_date, movement_id);
CREATE INDEX idx_movements_payment_id ON movements (payment_id);

-- Exactly one PAYMENT movement per payment.
CREATE UNIQUE INDEX uk_movements_payment_movement ON movements (payment_id) WHERE type = 'PAYMENT';

-- Exactly one movement per refund; also serves lookups by refund_id.
CREATE UNIQUE INDEX uk_movements_refund_id ON movements (refund_id) WHERE refund_id IS NOT NULL;
