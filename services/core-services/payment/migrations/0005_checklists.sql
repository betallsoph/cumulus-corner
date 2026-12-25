-- The opening and closing checklists of the staff board, and who skipped what.

CREATE TABLE checklist_runs (
  id          text        PRIMARY KEY,
  shop_code   text        NOT NULL,
  kind        text        NOT NULL CHECK (kind IN ('opening', 'closing')),
  -- The working day it belongs to: a closing list done after midnight counts for the evening before.
  day         date        NOT NULL,
  started_at  timestamptz NOT NULL,
  finished_at timestamptz,
  finished_by text,
  CHECK ((finished_at IS NULL) = (finished_by IS NULL))
);
CREATE INDEX checklist_runs_by_day ON checklist_runs (shop_code, day, kind, started_at);
CREATE UNIQUE INDEX one_unfinished_checklist ON checklist_runs (shop_code, kind, day) WHERE finished_at IS NULL;

-- While a list is worked on: only what staff ticked or skipped. Once finished: every item as it was then.
CREATE TABLE checklist_items (
  run_id      text        NOT NULL REFERENCES checklist_runs (id),
  key         text        NOT NULL,
  position    integer     NOT NULL,
  check_name  text        NOT NULL,
  subject     text,
  by_whom     text        NOT NULL CHECK (by_whom IN ('machine', 'person')),
  state       text        NOT NULL CHECK (state IN ('ok', 'off', 'skipped')),
  reason      text,
  count       integer,
  at          timestamptz,
  skip_reason text        CHECK (skip_reason IN ('tomorrow', 'cash_only', 'send_later', 'out_of_use')),
  marked_at   timestamptz,
  staff_name  text,
  note        text,
  PRIMARY KEY (run_id, key),
  CHECK (state <> 'skipped' OR (skip_reason IS NOT NULL AND staff_name IS NOT NULL AND marked_at IS NOT NULL))
);

-- Skipped items go to the same people as a cash difference, through the same list.
ALTER TABLE discrepancy_alerts DROP CONSTRAINT discrepancy_alerts_type_check;
ALTER TABLE discrepancy_alerts ALTER COLUMN shift_id DROP NOT NULL;
ALTER TABLE discrepancy_alerts ALTER COLUMN expected_amount_vnd DROP NOT NULL;
ALTER TABLE discrepancy_alerts ALTER COLUMN counted_amount_vnd DROP NOT NULL;
ALTER TABLE discrepancy_alerts ALTER COLUMN difference_vnd DROP NOT NULL;
ALTER TABLE discrepancy_alerts ADD COLUMN checklist_run_id text REFERENCES checklist_runs (id);
ALTER TABLE discrepancy_alerts ADD COLUMN checklist text;
ALTER TABLE discrepancy_alerts ADD COLUMN check_name text;
ALTER TABLE discrepancy_alerts ADD COLUMN subject text;
ALTER TABLE discrepancy_alerts ADD COLUMN skip_reason text;
ALTER TABLE discrepancy_alerts ADD COLUMN staff_name text;
ALTER TABLE discrepancy_alerts ADD CONSTRAINT discrepancy_alerts_whole CHECK (CASE type
  WHEN 'close' THEN num_nulls(shift_id, expected_amount_vnd, counted_amount_vnd, difference_vnd) = 0
  WHEN 'handover' THEN num_nulls(shift_id, expected_amount_vnd, counted_amount_vnd, difference_vnd) = 0
  WHEN 'checklist_skip' THEN num_nulls(checklist_run_id, checklist, check_name, skip_reason, staff_name) = 0
  ELSE false END);
