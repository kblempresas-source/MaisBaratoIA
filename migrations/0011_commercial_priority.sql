CREATE TABLE offer_commission_terms(
 observation_id TEXT PRIMARY KEY REFERENCES price_observations(id) ON DELETE CASCADE,
 base_cents INTEGER NOT NULL CHECK(base_cents>0 AND base_cents<=100000000),
 rate_bps INTEGER NOT NULL CHECK(rate_bps BETWEEN 0 AND 10000),
 cap_cents INTEGER CHECK(cap_cents IS NULL OR cap_cents>=0),
 expires_at TEXT NOT NULL, evidence TEXT NOT NULL,
 version INTEGER NOT NULL DEFAULT 1, reviewer TEXT NOT NULL, updated_at TEXT NOT NULL
);
