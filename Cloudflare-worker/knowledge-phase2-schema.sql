-- Phase 2 additions for continuous research, provider health and evidence provenance.
-- Apply AFTER knowledge-schema.sql to the same KNOWLEDGE_DB database.
CREATE TABLE IF NOT EXISTS research_evidence_reviews (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  topic TEXT NOT NULL DEFAULT '',
  source_hash TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  publisher TEXT NOT NULL,
  evidence_type TEXT NOT NULL DEFAULT 'metadata',
  direct_evidence INTEGER NOT NULL DEFAULT 0 CHECK (direct_evidence IN (0,1)),
  verification_status TEXT NOT NULL DEFAULT 'unverified',
  cross_check_status TEXT NOT NULL DEFAULT 'not-assessed',
  checked_at TEXT NOT NULL,
  retrieved_at TEXT NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  UNIQUE(user_id, source_hash)
);
CREATE INDEX IF NOT EXISTS idx_research_reviews_user_checked
  ON research_evidence_reviews(user_id, checked_at DESC);
CREATE INDEX IF NOT EXISTS idx_research_reviews_agent_topic
  ON research_evidence_reviews(user_id, agent_id, topic);

CREATE TABLE IF NOT EXISTS research_provider_health (
  user_id TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  status TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  last_success_at TEXT,
  error_summary TEXT,
  PRIMARY KEY(user_id, agent_id, provider_id)
);
CREATE INDEX IF NOT EXISTS idx_provider_health_user_checked
  ON research_provider_health(user_id, checked_at DESC);
