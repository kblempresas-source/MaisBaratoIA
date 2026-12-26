
ALTER TABLE provider_policies ADD COLUMN retention_days INTEGER NOT NULL DEFAULT 0 CHECK(retention_days BETWEEN 0 AND 365);
CREATE TABLE hunt_queries(
 id TEXT PRIMARY KEY, provider TEXT NOT NULL REFERENCES providers(slug), query TEXT NOT NULL,
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN(0,1)), next_due TEXT NOT NULL,
 interval_minutes INTEGER NOT NULL CHECK(interval_minutes BETWEEN 15 AND 1440),
 last_status TEXT NOT NULL DEFAULT 'pending', version INTEGER NOT NULL DEFAULT 1,
 UNIQUE(provider,query)
);
CREATE INDEX hunt_due ON hunt_queries(enabled,next_due);
CREATE TABLE scheduler_runs(
 id TEXT PRIMARY KEY, slot TEXT NOT NULL UNIQUE, started_at TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN('running','done','failed')), detail TEXT NOT NULL DEFAULT ''
);
