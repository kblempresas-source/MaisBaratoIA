CREATE TABLE publication_jobs (
 id TEXT PRIMARY KEY, observation_id TEXT NOT NULL REFERENCES price_observations(id),
 community_slug TEXT NOT NULL REFERENCES communities(slug), community_version INTEGER NOT NULL,
 settings_version INTEGER NOT NULL, payload TEXT NOT NULL, 
 transport TEXT NOT NULL DEFAULT 'simulation' CHECK(transport='simulation'),
 status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN('queued','leased','confirmed','expired','cancelled','uncertain')),
 not_before TEXT NOT NULL, expires_at TEXT NOT NULL, lease_token TEXT, lease_until TEXT,
 attempts INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, confirmed_at TEXT,
 UNIQUE(observation_id,community_slug,transport)
);
CREATE INDEX jobs_dispatch ON publication_jobs(status,not_before,expires_at);
CREATE TABLE publication_events (
 id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES publication_jobs(id),
 action TEXT NOT NULL, created_at TEXT NOT NULL, detail TEXT NOT NULL DEFAULT ''
);
CREATE INDEX publication_events_recent ON publication_events(job_id,created_at);
CREATE INDEX jobs_group ON publication_jobs(community_slug,created_at,status);
