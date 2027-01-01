-- Per-account collective research memory.
-- This stores only allowlisted public-source metadata and bounded excerpts, never personal vault records.
CREATE TABLE IF NOT EXISTS shared_knowledge (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  agent_id TEXT NOT NULL CHECK (agent_id IN (
    'routine','study','career','health','medication','diet','sleep','wellness','skincare',
    'activity','finance','relationships','spiritual','digital','market','documents','privacy'
  )),
  topic TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  publisher TEXT NOT NULL,
  excerpt TEXT NOT NULL,
  published_at TEXT,
  updated_at TEXT,
  retrieved_at TEXT NOT NULL,
  source_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(user_id, source_hash)
);
CREATE INDEX IF NOT EXISTS idx_shared_knowledge_owner_recent
  ON shared_knowledge(user_id, retrieved_at DESC);
CREATE INDEX IF NOT EXISTS idx_shared_knowledge_owner_agent
  ON shared_knowledge(user_id, agent_id, retrieved_at DESC);


-- Continuous monitoring subscriptions are per-account preferences. Phase 2's Worker cron
-- consumes these rows in bounded batches when KNOWLEDGE_DB is configured and migrated.
CREATE TABLE IF NOT EXISTS research_subscriptions (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  agent_id TEXT NOT NULL CHECK (agent_id IN (
    'routine','study','career','health','medication','diet','sleep','wellness','skincare',
    'activity','finance','relationships','spiritual','digital','market','documents','privacy'
  )),
  topic TEXT NOT NULL,
  interval_minutes INTEGER NOT NULL DEFAULT 1440 CHECK (interval_minutes BETWEEN 60 AND 10080),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
  next_scan_at TEXT,
  last_scan_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(user_id, agent_id, topic)
);
CREATE INDEX IF NOT EXISTS idx_research_subscriptions_due
  ON research_subscriptions(enabled, next_scan_at);
CREATE TABLE IF NOT EXISTS research_scan_runs (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  topic TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued','running','completed','partial','failed','skipped')),
  source_count INTEGER NOT NULL DEFAULT 0,
  started_at TEXT NOT NULL,
  completed_at TEXT,
  error_code TEXT
);
CREATE INDEX IF NOT EXISTS idx_research_scan_runs_user_recent
  ON research_scan_runs(user_id, started_at DESC);
