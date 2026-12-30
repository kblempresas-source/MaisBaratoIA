CREATE TABLE magalu_batch_runs(
 id TEXT PRIMARY KEY, started_at TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN('running','done','uncertain')), count INTEGER NOT NULL CHECK(count BETWEEN 1 AND 10)
);
CREATE INDEX magalu_batch_runs_started ON magalu_batch_runs(started_at);
CREATE TABLE magalu_link_candidates(
 observation_id TEXT PRIMARY KEY REFERENCES price_observations(id) ON DELETE CASCADE,
 batch_id TEXT NOT NULL REFERENCES magalu_batch_runs(id), code TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN('requested','candidate','uncertain')),
 url TEXT, destination TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
