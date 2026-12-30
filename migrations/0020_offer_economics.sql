ALTER TABLE price_observations ADD COLUMN list_price_cents INTEGER CHECK(list_price_cents IS NULL OR list_price_cents>0);
CREATE TABLE offer_evidence(
 observation_id TEXT PRIMARY KEY REFERENCES price_observations(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN('comparison','previous_price','coupon')),
 reference_cents INTEGER NOT NULL CHECK(reference_cents>0),
 effective_cents INTEGER NOT NULL CHECK(effective_cents>0 AND effective_cents<reference_cents),
 reference_url TEXT NOT NULL,current_url TEXT NOT NULL,reference_at TEXT NOT NULL,
 verified_at TEXT NOT NULL,valid_until TEXT NOT NULL,conditions TEXT NOT NULL,
 evidence TEXT NOT NULL,reviewer TEXT NOT NULL
);
