
CREATE TABLE devices (
 id TEXT PRIMARY KEY, name TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN('pending','active','paused','revoked')),
 pair_hash TEXT UNIQUE, pair_expires TEXT, token_hash TEXT UNIQUE,
 last_seen TEXT, agent_version TEXT, created_at TEXT NOT NULL DEFAULT(datetime('now'))
);
ALTER TABLE publication_jobs ADD COLUMN lease_device TEXT REFERENCES devices(id);
CREATE INDEX devices_seen ON devices(state,last_seen);
