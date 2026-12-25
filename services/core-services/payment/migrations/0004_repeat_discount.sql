-- A customer who has just finished a session buys another ticket the same day for less.
ALTER TABLE orders ADD COLUMN discount_vnd bigint NOT NULL DEFAULT 0 CHECK (discount_vnd >= 0);
-- The code of a used ticket. It opens no booth any more; it only earns the discount, until the day ends.
ALTER TABLE tickets ADD COLUMN repeat_code text;
-- The order that took the discount of this ticket last.
ALTER TABLE tickets ADD COLUMN repeat_order_id text REFERENCES orders (id);
CREATE INDEX tickets_by_repeat_code ON tickets (shop_code, repeat_code) WHERE repeat_code IS NOT NULL;
