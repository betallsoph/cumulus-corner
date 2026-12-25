-- Real payment providers: which QR code belongs to which order, and which reports are the same money.

-- One row per QR code a customer was shown. An order has more than one after "new code".
CREATE TABLE payment_requests (
  id             text        PRIMARY KEY,
  shop_code      text        NOT NULL,
  provider       text        NOT NULL,
  -- The provider's own number and id for this code. NULL for providers that only go by the note.
  provider_order bigint,
  provider_id    text,
  order_id       text        REFERENCES orders (id),
  addon_order_id text        REFERENCES addon_orders (id),
  amount_vnd     bigint      NOT NULL CHECK (amount_vnd > 0),
  note           text        NOT NULL,
  created_at     timestamptz NOT NULL,
  -- Until when the order waits for this money.
  keep_until     timestamptz NOT NULL,
  -- When to ask the provider whether money came in. NULL once there is nothing left to ask.
  next_ask_at    timestamptz,
  UNIQUE (provider, provider_order),
  CHECK (num_nonnulls(order_id, addon_order_id) = 1)
);
CREATE INDEX payment_requests_by_order ON payment_requests (order_id);
CREATE INDEX payment_requests_by_addon ON payment_requests (addon_order_id);
CREATE INDEX payment_requests_to_ask ON payment_requests (next_ask_at) WHERE next_ask_at IS NOT NULL;

-- Where a report came from. Two channels can tell us about the same money.
ALTER TABLE bank_transfers ADD COLUMN channel text;
UPDATE bank_transfers SET channel = provider;
ALTER TABLE bank_transfers ALTER COLUMN channel SET NOT NULL;
-- The shop account the money went to and the bank's own number for the transfer, when reported.
ALTER TABLE bank_transfers ADD COLUMN account_number text;
ALTER TABLE bank_transfers ADD COLUMN bank_ref text;
-- Set when another report already told us about this money. Such a row never counts.
ALTER TABLE bank_transfers ADD COLUMN same_as text REFERENCES bank_transfers (id);
CREATE UNIQUE INDEX bank_transfers_same_as ON bank_transfers (same_as, channel) WHERE same_as IS NOT NULL;
CREATE INDEX bank_transfers_by_amount ON bank_transfers (account_number, amount_vnd) WHERE account_number IS NOT NULL;

ALTER TABLE bank_transfers DROP CONSTRAINT bank_transfers_check1;
ALTER TABLE bank_transfers ADD CONSTRAINT bank_transfers_has_a_place CHECK (
  unmatched_reason IS NOT NULL OR order_id IS NOT NULL OR addon_order_id IS NOT NULL OR same_as IS NOT NULL);
