-- Visits on the cloud: which shop, which files, until when.
--
-- Everything lives in its own schema. Supabase offers the tables of "public" to browsers; this schema is
-- not on that list. Row level security and the missing grants below keep the tables shut even if somebody
-- adds it one day. Only the role media_api, which the Worker signs in with, may read and write.

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'media_api') THEN
    -- No password here. The owner sets one by hand, see the README.
    CREATE ROLE media_api NOLOGIN;
  END IF;
EXCEPTION WHEN duplicate_object OR unique_violation THEN
  NULL; -- another database of the same server made it at this very moment
END $$;

CREATE TABLE media.shops (
  code       text        PRIMARY KEY CHECK (code ~ '^[A-Za-z0-9_-]+$'),
  -- SHA-256 of the shop key. The key itself is only on the shop server.
  key_hash   bytea       NOT NULL UNIQUE CHECK (octet_length(key_hash) = 32),
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);

CREATE TABLE media.visits (
  -- Names the folder in storage. Has nothing to do with the code, so neither the bucket nor a copy of this table opens a page.
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  -- SHA-256 of the code in the QR code.
  code_hash        bytea       NOT NULL UNIQUE CHECK (octet_length(code_hash) = 32),
  shop_code        text        NOT NULL REFERENCES media.shops (code),
  booth_number     integer     NOT NULL CHECK (booth_number > 0),
  lang             text        NOT NULL CHECK (lang IN ('vi', 'en')),
  shot_at          timestamptz NOT NULL,
  digital_unlocked boolean     NOT NULL,
  zip_bytes        bigint,
  created_at       timestamptz NOT NULL DEFAULT now(),
  -- When all files were there and the page opened.
  ready_at         timestamptz,
  expires_at       timestamptz NOT NULL,
  files_deleted_at timestamptz
);
CREATE INDEX visits_to_clean ON media.visits (expires_at) WHERE files_deleted_at IS NULL;

CREATE TABLE media.files (
  visit_id      uuid    NOT NULL REFERENCES media.visits (id) ON DELETE CASCADE,
  name          text    NOT NULL,
  position      integer NOT NULL,
  kind          text    NOT NULL CHECK (kind IN ('print', 'photo', 'gif', 'video')),
  content_type  text    NOT NULL,
  width         integer NOT NULL CHECK (width > 0),
  height        integer NOT NULL CHECK (height > 0),
  bytes         bigint  NOT NULL CHECK (bytes > 0),
  thumb_bytes   bigint  NOT NULL CHECK (thumb_bytes > 0),
  preview_bytes bigint  NOT NULL CHECK (preview_bytes > 0),
  PRIMARY KEY (visit_id, name)
);

ALTER TABLE media.schema_migrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE media.shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE media.visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE media.files ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON SCHEMA media FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA media FROM PUBLIC;
DO $$
DECLARE
  who text;
BEGIN
  -- The roles Supabase signs browsers in with. They do not exist on a plain PostgreSQL.
  FOR who IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role') LOOP
    EXECUTE format('REVOKE ALL ON SCHEMA media FROM %I', who);
    EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA media FROM %I', who);
  END LOOP;
END $$;

GRANT USAGE ON SCHEMA media TO media_api;
GRANT SELECT ON media.shops TO media_api;
GRANT SELECT, INSERT, UPDATE ON media.visits TO media_api;
GRANT SELECT, INSERT, DELETE ON media.files TO media_api;
CREATE POLICY media_api_reads ON media.shops FOR SELECT TO media_api USING (true);
CREATE POLICY media_api_works ON media.visits TO media_api USING (true) WITH CHECK (true);
CREATE POLICY media_api_works ON media.files TO media_api USING (true) WITH CHECK (true);
