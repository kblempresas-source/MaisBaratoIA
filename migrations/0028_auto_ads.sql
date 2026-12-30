-- Final ad copies only, short TTL; no catalog cache or raw provider payload.
CREATE TABLE auto_ad_runs (
 slot TEXT PRIMARY KEY, started_at TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('running','done','failed')), count INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE auto_ads (
 id TEXT PRIMARY KEY, provider TEXT NOT NULL, product_hash TEXT NOT NULL, title TEXT NOT NULL,
 source_url TEXT NOT NULL, price_cents INTEGER NOT NULL, reference_cents INTEGER NOT NULL,
 groups_json TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL
);
CREATE INDEX auto_ads_expiry ON auto_ads(expires_at);
CREATE TABLE auto_ad_daily_keys (
 day TEXT NOT NULL, product_hash TEXT NOT NULL, groups_json TEXT NOT NULL, PRIMARY KEY(day,product_hash)
);
