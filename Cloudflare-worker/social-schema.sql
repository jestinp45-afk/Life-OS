-- Apply once to the Cloudflare D1 database bound as SOCIAL_DB.
CREATE TABLE IF NOT EXISTS social_oauth_states (
  state TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  provider TEXT NOT NULL CHECK(provider IN ('meta','youtube')),
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS social_oauth_states_expiry ON social_oauth_states(expires_at);

CREATE TABLE IF NOT EXISTS social_connections (
  user_id TEXT NOT NULL,
  provider TEXT NOT NULL CHECK(provider IN ('meta','youtube')),
  account_id TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL DEFAULT '',
  token_box TEXT NOT NULL,
  connected_at TEXT NOT NULL,
  PRIMARY KEY(user_id, provider)
);
