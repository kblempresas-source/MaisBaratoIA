
ALTER TABLE provider_policies ADD COLUMN history_allowed INTEGER NOT NULL DEFAULT 0 CHECK(history_allowed IN(0,1));
ALTER TABLE provider_policies ADD COLUMN ai_allowed INTEGER NOT NULL DEFAULT 0 CHECK(ai_allowed IN(0,1));
ALTER TABLE provider_policies ADD COLUMN affiliate_hosts TEXT NOT NULL DEFAULT '';
CREATE TABLE affiliate_links(
 observation_id TEXT PRIMARY KEY REFERENCES price_observations(id),
 url TEXT NOT NULL, verified_at TEXT NOT NULL, source_ref TEXT NOT NULL, reviewer TEXT NOT NULL
);
CREATE TABLE equivalence_keys(
 listing_id TEXT PRIMARY KEY REFERENCES listings(id),
 equivalence_key TEXT NOT NULL, evidence TEXT NOT NULL, verified_at TEXT NOT NULL, reviewer TEXT NOT NULL
);
CREATE INDEX equivalent_items ON equivalence_keys(equivalence_key);
CREATE TABLE ai_drafts(
 id TEXT PRIMARY KEY, observation_id TEXT NOT NULL REFERENCES price_observations(id),
 model TEXT NOT NULL, response_json TEXT NOT NULL, draft TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE provider_runs(
 id TEXT PRIMARY KEY, provider TEXT NOT NULL REFERENCES providers(slug), query TEXT NOT NULL,
 started_at TEXT NOT NULL, finished_at TEXT, status TEXT NOT NULL CHECK(status IN('running','done','failed')),
 imported INTEGER NOT NULL DEFAULT 0, skipped INTEGER NOT NULL DEFAULT 0, error_code TEXT NOT NULL DEFAULT ''
);
CREATE INDEX provider_runs_recent ON provider_runs(provider,started_at DESC);
