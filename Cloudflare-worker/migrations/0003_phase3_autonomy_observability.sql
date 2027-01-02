-- Phase 3A: per-account discovery outcomes, global public-source health,
-- and durable Cloudflare scheduled-run visibility. Contains no private Life-OS records.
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
