-- Everything lives in its own schema, so the payment service can use the same database.

CREATE TABLE print.jobs (
  id             uuid PRIMARY KEY,
  seq            bigint GENERATED ALWAYS AS IDENTITY,
  device_id      text NOT NULL,
  booth_number   integer NOT NULL,
  session_id     text,
  kind           text NOT NULL CHECK (kind IN ('package', 'extra', 'reprint')),
  copies         integer NOT NULL CHECK (copies BETWEEN 1 AND 12),
  state          text NOT NULL DEFAULT 'waiting'
                 CHECK (state IN ('waiting', 'printing', 'done', 'stuck', 'cancelled')),
  reason         text,
  problem        text,
  printer_id     text,
  created_at     timestamptz NOT NULL,
  started_at     timestamptz,
  finished_at    timestamptz,
  reprint_of     uuid REFERENCES print.jobs (id),
  note           text,
  picture        text,
  picture_sha256 bytea NOT NULL,
  CHECK ((state = 'stuck') = (reason IS NOT NULL)),
  CHECK ((state IN ('done', 'cancelled')) = (finished_at IS NOT NULL))
);
CREATE INDEX jobs_open ON print.jobs (seq) WHERE state NOT IN ('done', 'cancelled');
CREATE INDEX jobs_created ON print.jobs (created_at);
CREATE INDEX jobs_with_picture ON print.jobs (finished_at) WHERE picture IS NOT NULL;

COMMENT ON COLUMN print.jobs.problem IS 'What staff must look at, shown as the note while the job is stuck';
COMMENT ON COLUMN print.jobs.picture IS 'File name in the picture folder, null once deleted';

-- One row for each try to print one sheet. In the print queue every row is a job of its own.
CREATE TABLE print.sheets (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job_id      uuid NOT NULL REFERENCES print.jobs (id),
  number      integer NOT NULL,
  printer_id  text NOT NULL,
  ipp_job_id  integer,
  ipp_started integer,
  state       text NOT NULL CHECK (state IN
              ('creating', 'sending', 'printing', 'cancelling', 'held', 'done', 'lost', 'cancelled')),
  created_at  timestamptz NOT NULL,
  finished_at timestamptz
);
-- The database itself refuses a second try while the first may still print or did print.
CREATE UNIQUE INDEX sheets_once ON print.sheets (job_id, number) WHERE state NOT IN ('lost', 'cancelled');
CREATE UNIQUE INDEX sheets_one_per_printer ON print.sheets (printer_id)
  WHERE state IN ('creating', 'sending', 'printing', 'cancelling');

COMMENT ON COLUMN print.sheets.ipp_started IS
  'time-at-processing of the print queue. When it changes, the queue started the sheet again from the beginning';
COMMENT ON COLUMN print.sheets.state IS
  'creating: asked the print queue for a job, no picture sent, so nothing can print. '
  'sending: the picture is on its way, from here a sheet may come out. '
  'printing: the print queue has the picture. cancelling: staff cancelled, the print queue may not know yet. '
  'held: nobody can know if it came out, or the queue refused it; staff decide. '
  'lost: it did not come out, another try may follow.';

CREATE TABLE print.printers (
  id          text PRIMARY KEY,
  sheets_left integer NOT NULL CHECK (sheets_left >= 0),
  loaded_at   timestamptz
);
