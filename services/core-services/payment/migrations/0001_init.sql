-- Money columns are whole VND. Every table carries the shop code.
-- Times come from the application clock, never from now(), so tests can move time.

CREATE TABLE counters (
  shop_code text    NOT NULL,
  name      text    NOT NULL,
  day       date    NOT NULL,
  value     integer NOT NULL,
  PRIMARY KEY (shop_code, name, day)
);

CREATE TABLE orders (
  id                  text        PRIMARY KEY,
  shop_code           text        NOT NULL,
  number              integer     NOT NULL,
  code                text        NOT NULL UNIQUE,
  source              text        NOT NULL CHECK (source IN ('ipad', 'manual')),
  device_id           text,
  status              text        NOT NULL CHECK (status IN (
                        'awaiting_payment', 'awaiting_cash', 'paid', 'paid_late',
                        'duplicate', 'wrong_amount', 'expired', 'cancelled')),
  method              text        NOT NULL CHECK (method IN ('bank', 'cash')),
  package_id          text        NOT NULL,
  people              integer     NOT NULL CHECK (people > 0),
  amount_vnd          bigint      NOT NULL CHECK (amount_vnd > 0),
  lang                text        NOT NULL CHECK (lang IN ('vi', 'en')),
  zalo_phone          text,
  zalo_consent_at     timestamptz,
  zalo                text        NOT NULL DEFAULT 'none' CHECK (zalo IN ('none', 'queued', 'sent', 'failed')),
  created_at          timestamptz NOT NULL,
  expires_at          timestamptz NOT NULL,
  bank_qr_payload     text,
  bank_transfer_note  text,
  bank_expires_at     timestamptz,
  needs_action        boolean     NOT NULL DEFAULT false,
  needs_action_reason text        CHECK (needs_action_reason IN (
                        'awaiting_cash', 'late_no_ticket', 'wrong_amount', 'duplicate')),
  UNIQUE (shop_code, number),
  CHECK (needs_action = (needs_action_reason IS NOT NULL))
);
CREATE INDEX orders_by_day ON orders (shop_code, created_at);
CREATE INDEX orders_waiting ON orders (expires_at) WHERE status IN ('awaiting_payment', 'awaiting_cash');
CREATE INDEX orders_needing_action ON orders (shop_code) WHERE needs_action;

CREATE TABLE order_history (
  id        bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  shop_code text        NOT NULL,
  order_id  text        NOT NULL REFERENCES orders (id),
  at        timestamptz NOT NULL,
  action    text        NOT NULL,
  note      text,
  by_whom   text
);
CREATE INDEX order_history_by_order ON order_history (order_id, id);

CREATE TABLE tickets (
  id               text        PRIMARY KEY,
  shop_code        text        NOT NULL,
  order_id         text        NOT NULL UNIQUE REFERENCES orders (id),
  queue_day        date        NOT NULL,
  queue_number     text        NOT NULL,
  -- The 6-digit code. Erased once the ticket is used (after the resend window) or expired.
  pin              text        CHECK (pin ~ '^[0-9]{6}$'),
  issued_at        timestamptz NOT NULL,
  expires_at       timestamptz NOT NULL,
  used_at          timestamptz,
  used_by_device   text,
  UNIQUE (shop_code, queue_day, queue_number),
  CHECK ((used_at IS NULL) = (used_by_device IS NULL))
);
CREATE UNIQUE INDEX tickets_usable_pin ON tickets (shop_code, pin) WHERE pin IS NOT NULL;

CREATE TABLE photo_sessions (
  id           text        PRIMARY KEY,
  shop_code    text        NOT NULL,
  ticket_id    text        NOT NULL UNIQUE REFERENCES tickets (id),
  booth_number integer     NOT NULL,
  device_id    text        NOT NULL,
  started_at   timestamptz NOT NULL
);

-- One row per redeem call. Never holds the code that was typed.
CREATE TABLE redeem_attempts (
  id        bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  shop_code text        NOT NULL,
  device_id text        NOT NULL,
  at        timestamptz NOT NULL,
  outcome   text        NOT NULL CHECK (outcome IN ('ok', 'resent', 'unknown', 'expired', 'used', 'locked')),
  ticket_id text        REFERENCES tickets (id)
);

CREATE TABLE booth_guards (
  shop_code    text        NOT NULL,
  device_id    text        NOT NULL,
  wrong_count  integer     NOT NULL DEFAULT 0,
  locked_until timestamptz,
  PRIMARY KEY (shop_code, device_id)
);

CREATE TABLE addon_orders (
  id                 text        PRIMARY KEY,
  shop_code          text        NOT NULL,
  number             integer     NOT NULL,
  code               text        NOT NULL UNIQUE,
  booth_number       integer     NOT NULL,
  device_id          text        NOT NULL,
  items              jsonb       NOT NULL,
  total_vnd          bigint      NOT NULL CHECK (total_vnd > 0),
  payment_method     text        NOT NULL CHECK (payment_method IN ('cash', 'qr')),
  status             text        NOT NULL CHECK (status IN ('awaiting_cash', 'awaiting_payment', 'paid', 'cancelled')),
  cancel_reason      text,
  print_state        text        NOT NULL DEFAULT 'none' CHECK (print_state IN ('none', 'waiting_to_print')),
  digital_unlocked   boolean     NOT NULL DEFAULT false,
  created_at         timestamptz NOT NULL,
  expires_at         timestamptz NOT NULL,
  paid_at            timestamptz,
  bank_qr_payload    text,
  bank_transfer_note text,
  UNIQUE (shop_code, number)
);
CREATE INDEX addon_orders_by_day ON addon_orders (shop_code, created_at);
CREATE INDEX addon_orders_waiting ON addon_orders (expires_at) WHERE status = 'awaiting_payment';

CREATE TABLE bank_transfers (
  id              text        PRIMARY KEY,
  shop_code       text        NOT NULL,
  provider        text        NOT NULL,
  provider_ref    text        NOT NULL,
  amount_vnd      bigint      NOT NULL CHECK (amount_vnd > 0),
  note            text        NOT NULL,
  paid_at         timestamptz NOT NULL,
  received_at     timestamptz NOT NULL,
  order_id        text        REFERENCES orders (id),
  addon_order_id  text        REFERENCES addon_orders (id),
  -- Why no order took this money. NULL once it belongs to an order from the start.
  unmatched_reason text       CHECK (unmatched_reason IN ('no_order', 'addon_wrong_amount', 'addon_not_waiting')),
  -- Order code found in the note even though the money could not be attached.
  suggested_code  text,
  resolved_at     timestamptz,
  resolve_note    text,
  UNIQUE (provider, provider_ref),
  CHECK (order_id IS NULL OR addon_order_id IS NULL),
  CHECK (unmatched_reason IS NOT NULL OR order_id IS NOT NULL OR addon_order_id IS NOT NULL)
);
CREATE INDEX bank_transfers_by_order ON bank_transfers (order_id);
CREATE INDEX bank_transfers_unmatched ON bank_transfers (shop_code, received_at) WHERE unmatched_reason IS NOT NULL;

CREATE TABLE shifts (
  id                   text        PRIMARY KEY,
  shop_code            text        NOT NULL,
  staff_name           text        NOT NULL,
  opened_at            timestamptz NOT NULL,
  opening_amount_vnd   bigint      NOT NULL CHECK (opening_amount_vnd >= 0),
  -- Opening count minus the previous closing count; NULL for the first shift.
  handover_diff_vnd    bigint,
  closed_at            timestamptz,
  counted_amount_vnd   bigint      CHECK (counted_amount_vnd >= 0),
  expected_amount_vnd  bigint,
  difference_vnd       bigint,
  note                 text
);
CREATE UNIQUE INDEX one_open_shift ON shifts (shop_code) WHERE closed_at IS NULL;
CREATE INDEX shifts_by_day ON shifts (shop_code, opened_at);

CREATE TABLE cash_entries (
  id           bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  shop_code    text        NOT NULL,
  shift_id     text        NOT NULL REFERENCES shifts (id),
  at           timestamptz NOT NULL,
  amount_vnd   bigint      NOT NULL CHECK (amount_vnd > 0),
  source       text        NOT NULL CHECK (source IN ('ticket_order', 'manual_ticket', 'addon')),
  reference_id text        NOT NULL,
  -- The drawer counts an order once, even if two people tap at the same moment.
  UNIQUE (source, reference_id)
);
CREATE INDEX cash_entries_by_shift ON cash_entries (shift_id, id);

CREATE TABLE discrepancy_alerts (
  id                  text        PRIMARY KEY,
  shop_code           text        NOT NULL,
  shift_id            text        NOT NULL REFERENCES shifts (id),
  type                text        NOT NULL CHECK (type IN ('close', 'handover')),
  expected_amount_vnd bigint      NOT NULL,
  counted_amount_vnd  bigint      NOT NULL,
  difference_vnd      bigint      NOT NULL,
  note                text,
  recipients          jsonb       NOT NULL,
  created_at          timestamptz NOT NULL
);
CREATE INDEX discrepancy_alerts_by_day ON discrepancy_alerts (shop_code, created_at);

CREATE TABLE devices (
  shop_code     text        NOT NULL,
  id            text        NOT NULL,
  screen        text,
  lang          text,
  order_id      text,
  build         text,
  last_seen_at  timestamptz,
  reset_pending boolean     NOT NULL DEFAULT false,
  PRIMARY KEY (shop_code, id)
);

-- History, drawer entries and difference reports are append only.
CREATE FUNCTION refuse_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append only', TG_TABLE_NAME;
END
$$;
CREATE TRIGGER append_only BEFORE UPDATE OR DELETE ON order_history
  FOR EACH ROW EXECUTE FUNCTION refuse_change();
CREATE TRIGGER append_only BEFORE UPDATE OR DELETE ON cash_entries
  FOR EACH ROW EXECUTE FUNCTION refuse_change();
CREATE TRIGGER append_only BEFORE UPDATE OR DELETE ON discrepancy_alerts
  FOR EACH ROW EXECUTE FUNCTION refuse_change();
