CREATE TABLE hotmart_candidates (
 id TEXT PRIMARY KEY, offer_code TEXT NOT NULL UNIQUE, title TEXT NOT NULL, producer TEXT NOT NULL, format TEXT NOT NULL,
 price_cents INTEGER NOT NULL CHECK(price_cents>0), reference_cents INTEGER NOT NULL CHECK(reference_cents>price_cents),
 promotion TEXT NOT NULL, access_terms TEXT NOT NULL, payment_terms TEXT NOT NULL,
 refund_days INTEGER NOT NULL CHECK(refund_days BETWEEN 7 AND 365),
 source_url TEXT NOT NULL, hotlink TEXT NOT NULL, evidence TEXT NOT NULL,
 checked_at TEXT NOT NULL, expires_at TEXT NOT NULL
);
CREATE INDEX hotmart_candidates_expiry ON hotmart_candidates(expires_at);
