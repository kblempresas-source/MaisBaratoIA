
CREATE TABLE campaigns (
 slug TEXT PRIMARY KEY, name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 100),
 source TEXT NOT NULL CHECK(length(source) BETWEEN 1 AND 64),
 medium TEXT NOT NULL CHECK(length(medium) BETWEEN 1 AND 64),
 creative TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','paused','archived')),
 version INTEGER NOT NULL DEFAULT 1,
 created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
ALTER TABLE communities ADD COLUMN category_include TEXT NOT NULL DEFAULT '';
ALTER TABLE communities ADD COLUMN category_exclude TEXT NOT NULL DEFAULT '';
ALTER TABLE communities ADD COLUMN provider_filter TEXT NOT NULL DEFAULT '';
ALTER TABLE communities ADD COLUMN editorial_voice TEXT NOT NULL DEFAULT '';
ALTER TABLE communities ADD COLUMN group_rules TEXT NOT NULL DEFAULT '';
ALTER TABLE communities ADD COLUMN welcome_text TEXT NOT NULL DEFAULT '';
ALTER TABLE communities ADD COLUMN member_count INTEGER CHECK(member_count IS NULL OR member_count>=0);
ALTER TABLE communities ADD COLUMN member_count_at TEXT;
ALTER TABLE providers ADD COLUMN terms_verified_at TEXT;
ALTER TABLE providers ADD COLUMN api_cost_cents INTEGER CHECK(api_cost_cents IS NULL OR api_cost_cents>=0);
