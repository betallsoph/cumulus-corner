-- Visits on the shop server and how far their files are on the way to the cloud.
-- Everything is in its own schema, so this service can share a database with the payment service.

CREATE TABLE media.visits (
  -- Names the folder on disk. Error messages quote paths, so the customer's code must not be in one.
  id               text        PRIMARY KEY,
  shop_code        text        NOT NULL,
  -- The cloud needs it in plain text, so it stays here until the link has expired.
  code             text        NOT NULL UNIQUE,
  booth_number     integer     NOT NULL,
  session_id       text,
  package_id       text        NOT NULL,
  digital_included boolean     NOT NULL,
  lang             text        NOT NULL CHECK (lang IN ('vi', 'en')),
  shot_at          timestamptz NOT NULL,
  created_at       timestamptz NOT NULL,
  completed_at     timestamptz,
  zip_bytes        bigint,
  -- What the cloud was last told about digital_included. NULL: it does not know this visit yet.
  told_digital     boolean,
  -- Uploads that broke off. The visit with the fewest goes first, so one that always breaks does not hold up the rest.
  tries            integer     NOT NULL DEFAULT 0,
  uploaded_at      timestamptz,
  -- When the customer's link ends, as the cloud says.
  expires_at       timestamptz,
  files_deleted_at timestamptz,
  -- Set while the cloud refuses this visit or a file is gone: when to try again.
  retry_at         timestamptz
);
CREATE INDEX visits_to_tell ON media.visits (created_at) WHERE told_digital IS DISTINCT FROM digital_included;
CREATE INDEX visits_to_upload ON media.visits (tries, completed_at) WHERE completed_at IS NOT NULL AND uploaded_at IS NULL;

CREATE TABLE media.files (
  visit_id      text    NOT NULL REFERENCES media.visits (id) ON DELETE CASCADE,
  name          text    NOT NULL,
  bytes         bigint  NOT NULL CHECK (bytes > 0),
  -- Filled in when the thumbnail and the preview are made.
  width         integer,
  height        integer,
  thumb_bytes   bigint,
  preview_bytes bigint,
  PRIMARY KEY (visit_id, name)
);
