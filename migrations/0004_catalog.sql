CREATE TABLE listings (
 id TEXT PRIMARY KEY, provider TEXT NOT NULL REFERENCES providers(slug), external_id TEXT NOT NULL,
 variant TEXT NOT NULL, title TEXT NOT NULL, category TEXT NOT NULL, merchant TEXT NOT NULL,
 condition TEXT NOT NULL CHECK(condition IN ('new','used','refurbished')),
 currency TEXT NOT NULL DEFAULT 'BRL' CHECK(currency='BRL'),
 created_at TEXT NOT NULL DEFAULT (datetime('now')),
 UNIQUE(provider,external_id,variant,merchant,condition)
);
CREATE TABLE price_observations (
 id TEXT PRIMARY KEY, listing_id TEXT NOT NULL REFERENCES listings(id),
 source_ref TEXT NOT NULL, observed_at TEXT NOT NULL,
 price_cents INTEGER NOT NULL CHECK(price_cents>0),
 shipping_cents INTEGER CHECK(shipping_cents IS NULL OR shipping_cents>=0),
 available INTEGER NOT NULL CHECK(available IN(0,1)),
 coupon TEXT NOT NULL DEFAULT '', expires_at TEXT,
 rating REAL CHECK(rating IS NULL OR rating BETWEEN 0 AND 5),
 review_count INTEGER CHECK(review_count IS NULL OR review_count>=0),
 seller_rating REAL CHECK(seller_rating IS NULL OR seller_rating BETWEEN 0 AND 5),
 facts TEXT NOT NULL DEFAULT '', caveats TEXT NOT NULL DEFAULT '',
 evidence_kind TEXT NOT NULL CHECK(evidence_kind IN('manual_authorized','simulation')),
 benefit_grade INTEGER CHECK(benefit_grade IS NULL OR benefit_grade BETWEEN 0 AND 25),
 benefit_evidence TEXT NOT NULL DEFAULT '',
 feature_grade INTEGER CHECK(feature_grade IS NULL OR feature_grade BETWEEN 0 AND 10),
 feature_evidence TEXT NOT NULL DEFAULT '',
 UNIQUE(listing_id,observed_at,evidence_kind)
);
CREATE INDEX observations_latest ON price_observations(listing_id,evidence_kind,observed_at DESC);
CREATE TABLE analyses (
 id TEXT PRIMARY KEY, observation_id TEXT NOT NULL UNIQUE REFERENCES price_observations(id),
 score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 100), confidence INTEGER NOT NULL CHECK(confidence BETWEEN 0 AND 100),
 result_json TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT(datetime('now'))
);
