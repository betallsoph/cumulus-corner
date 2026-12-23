-- Which photo session an add-on order belongs to, and one open or paid reshoot per session.
ALTER TABLE addon_orders ADD COLUMN session_id text REFERENCES photo_sessions (id);
CREATE UNIQUE INDEX one_reshoot_per_session ON addon_orders (session_id)
  WHERE status <> 'cancelled' AND items @> '[{"id": "reshoot"}]';
