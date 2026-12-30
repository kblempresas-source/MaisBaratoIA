CREATE TABLE lomadee_link_requests(
 observation_id TEXT PRIMARY KEY REFERENCES price_observations(id) ON DELETE CASCADE,
 channel_id TEXT NOT NULL, organization_id TEXT NOT NULL, destination TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN('requested','candidate','uncertain')),
 short_url TEXT, tracking_id TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE lomadee_order_snapshots(
 order_key TEXT PRIMARY KEY, organization_id TEXT NOT NULL, order_status TEXT NOT NULL,
 commission_status TEXT NOT NULL, value_raw TEXT NOT NULL, commission_raw TEXT NOT NULL,
 unit TEXT NOT NULL CHECK(unit IN('unknown','cents','brl')), order_date TEXT NOT NULL,
 fetched_at TEXT NOT NULL
);
CREATE TABLE lomadee_api_runs(
 id TEXT PRIMARY KEY, operation TEXT NOT NULL CHECK(operation IN('links','orders')),
 started_at TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN('running','done','failed')),
 count INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX lomadee_runs_recent ON lomadee_api_runs(operation,started_at);
