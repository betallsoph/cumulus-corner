-- Customers who buy a reshoot pay at the counter while the booth serves others. They come back with their
-- ticket code, which opens the same session again.
ALTER TABLE photo_sessions ADD COLUMN return_code text;
ALTER TABLE photo_sessions ADD COLUMN away_since timestamptz;
ALTER TABLE photo_sessions ADD COLUMN returned_at timestamptz;
CREATE INDEX photo_sessions_by_return_code ON photo_sessions (shop_code, return_code) WHERE return_code IS NOT NULL;
ALTER TABLE redeem_attempts DROP CONSTRAINT redeem_attempts_outcome_check;
ALTER TABLE redeem_attempts ADD CONSTRAINT redeem_attempts_outcome_check
  CHECK (outcome IN ('ok', 'resent', 'returned', 'unknown', 'expired', 'used', 'locked'));
