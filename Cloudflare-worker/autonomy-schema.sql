-- Life-OS background intelligence. Contains opt-in research preferences and
-- externally sourced alerts only; never stores private journals, medication data,
-- family messages, or the encrypted local vault.
CREATE TABLE IF NOT EXISTS autonomy_preferences (
  user_id TEXT PRIMARY KEY NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
  topics_json TEXT NOT NULL DEFAULT '[]',
  regions_json TEXT NOT NULL DEFAULT '[]',
  market_symbols_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL,
  last_scan_at TEXT,
  opportunity_cursor INTEGER NOT NULL DEFAULT 0,
  market_cursor INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS autonomy_alerts (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  manager TEXT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  url TEXT NOT NULL,
  publisher TEXT NOT NULL,
  published_at TEXT,
  updated_at TEXT,
  retrieved_at TEXT NOT NULL,
  central_checked_at TEXT,
  event_date TEXT,
  application_deadline TEXT,
  manager_status TEXT NOT NULL,
  central_status TEXT NOT NULL,
  limitations_json TEXT NOT NULL DEFAULT '[]',
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  read_at TEXT,
  UNIQUE(user_id, url)
);
CREATE INDEX IF NOT EXISTS idx_autonomy_alerts_user_created ON autonomy_alerts(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_autonomy_preferences_enabled ON autonomy_preferences(enabled);

CREATE INDEX IF NOT EXISTS idx_autonomy_alerts_user_kind ON autonomy_alerts(user_id, kind, retrieved_at);

-- Phase 3 observable discovery tables (also supplied as migration 0003).
CREATE TABLE IF NOT EXISTS autonomy_discovery_status (
  user_id TEXT PRIMARY KEY NOT NULL,
  status TEXT NOT NULL DEFAULT 'not-run',
  message TEXT NOT NULL DEFAULT '',
  source_pages_attempted INTEGER NOT NULL DEFAULT 0,
  source_pages_responded INTEGER NOT NULL DEFAULT 0,
  candidate_count INTEGER NOT NULL DEFAULT 0,
  scanned_count INTEGER NOT NULL DEFAULT 0,
  new_findings INTEGER NOT NULL DEFAULT 0,
  sources_json TEXT NOT NULL DEFAULT '[]',
  started_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_autonomy_discovery_status_completed ON autonomy_discovery_status(completed_at);
CREATE TABLE IF NOT EXISTS autonomy_source_health (
  source_id TEXT PRIMARY KEY NOT NULL,
  publisher TEXT NOT NULL,
  url TEXT NOT NULL,
  status TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  last_success_at TEXT,
  error_summary TEXT,
  candidate_count INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_autonomy_source_health_checked ON autonomy_source_health(checked_at);
CREATE TABLE IF NOT EXISTS autonomy_scheduler_runs (
  id TEXT PRIMARY KEY NOT NULL,
  scheduled_at TEXT NOT NULL,
  started_at TEXT NOT NULL,
  completed_at TEXT,
  status TEXT NOT NULL,
  users_processed INTEGER NOT NULL DEFAULT 0,
  scanned_count INTEGER NOT NULL DEFAULT 0,
  new_findings INTEGER NOT NULL DEFAULT 0,
  error_summary TEXT
);
CREATE INDEX IF NOT EXISTS idx_autonomy_scheduler_runs_started ON autonomy_scheduler_runs(started_at);
