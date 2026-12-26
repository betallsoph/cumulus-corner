-- A booth broke down after the customer typed the code: staff give the ticket a new code, and the next
-- booth starts a new session. The old session stays for the history.
ALTER TABLE photo_sessions ADD COLUMN reopened_at timestamptz;
ALTER TABLE photo_sessions DROP CONSTRAINT photo_sessions_ticket_id_key;
CREATE UNIQUE INDEX one_live_session_per_ticket ON photo_sessions (ticket_id) WHERE reopened_at IS NULL;
CREATE INDEX photo_sessions_by_ticket ON photo_sessions (ticket_id);
