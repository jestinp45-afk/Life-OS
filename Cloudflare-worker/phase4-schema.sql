-- Life-OS Phase 4: Google Calendar OAuth and consequential-action idempotency.
-- Apply to the same SOCIAL_DB D1 database after social-schema.sql.
-- Contains OAuth state, encrypted provider token boxes and bounded action receipts only.
CREATE TABLE IF NOT EXISTS calendar_oauth_states (
  state TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_calendar_oauth_states_expiry ON calendar_oauth_states(expires_at);

CREATE TABLE IF NOT EXISTS calendar_connections (
  user_id TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL DEFAULT 'primary',
  display_name TEXT NOT NULL DEFAULT 'Google Calendar',
  token_box TEXT NOT NULL,
  connected_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS external_action_ledger (
  user_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  provider TEXT NOT NULL,
  action_type TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','succeeded','failed','outcome-unknown')),
  response_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(user_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_external_action_user_recent
  ON external_action_ledger(user_id, created_at DESC);
