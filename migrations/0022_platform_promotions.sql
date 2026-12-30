CREATE TABLE platform_promotions(
 observation_id TEXT PRIMARY KEY REFERENCES price_observations(id) ON DELETE CASCADE,
 reference_cents INTEGER NOT NULL CHECK(reference_cents>0),
 effective_cents INTEGER NOT NULL CHECK(effective_cents>0 AND effective_cents<reference_cents),
 source_url TEXT NOT NULL, label TEXT NOT NULL, conditions TEXT NOT NULL,
 evidence TEXT NOT NULL, reviewer TEXT NOT NULL,
 verified_at TEXT NOT NULL, valid_until TEXT NOT NULL
);
