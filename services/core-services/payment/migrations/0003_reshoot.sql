-- Which photo session an add-on order belongs to, and at most one live reshoot per session.
ALTER TABLE addon_orders ADD COLUMN session_id text REFERENCES photo_sessions (id);
ALTER TABLE addon_orders ADD COLUMN is_reshoot boolean NOT NULL DEFAULT false;
ALTER TABLE addon_orders ADD CONSTRAINT addon_orders_reshoot_has_session CHECK (NOT is_reshoot OR session_id IS NOT NULL);
CREATE UNIQUE INDEX one_reshoot_per_session ON addon_orders (session_id) WHERE is_reshoot AND status <> 'cancelled';
