CREATE TABLE external_price_checks(
 observation_id TEXT NOT NULL REFERENCES price_observations(id) ON DELETE CASCADE,
 seller_key TEXT NOT NULL, seller_name TEXT NOT NULL,
 source_url TEXT NOT NULL, price_cents INTEGER NOT NULL CHECK(price_cents>0),
 checked_at TEXT NOT NULL, valid_until TEXT NOT NULL,
 conditions TEXT NOT NULL, evidence TEXT NOT NULL, reviewer TEXT NOT NULL,
 PRIMARY KEY(observation_id,seller_key)
);
