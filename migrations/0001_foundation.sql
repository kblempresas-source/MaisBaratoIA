CREATE TABLE communities (
 slug TEXT PRIMARY KEY, name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 80),
 kind TEXT NOT NULL CHECK(kind IN ('segment','offer')),
 description TEXT NOT NULL CHECK(length(description) BETWEEN 5 AND 240),
 icon TEXT NOT NULL DEFAULT '✦',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','paused','archived')),
 invite_url TEXT, invite_verified INTEGER NOT NULL DEFAULT 0 CHECK(invite_verified IN (0,1)),
 admins_confirmed INTEGER NOT NULL DEFAULT 0 CHECK(admins_confirmed IN (0,1)),
 featured INTEGER NOT NULL DEFAULT 0 CHECK(featured IN (0,1)),
 sort_order INTEGER NOT NULL DEFAULT 100,
 min_score INTEGER NOT NULL DEFAULT 75 CHECK(min_score BETWEEN 0 AND 100),
 daily_limit INTEGER NOT NULL DEFAULT 3 CHECK(daily_limit BETWEEN 1 AND 20),
 interval_minutes INTEGER NOT NULL DEFAULT 60 CHECK(interval_minutes BETWEEN 15 AND 1440),
 cooldown_hours INTEGER NOT NULL DEFAULT 72 CHECK(cooldown_hours BETWEEN 1 AND 720),
 requires_history INTEGER NOT NULL DEFAULT 0 CHECK(requires_history IN (0,1)),
 requires_coupon INTEGER NOT NULL DEFAULT 0 CHECK(requires_coupon IN (0,1)),
 requires_expiry INTEGER NOT NULL DEFAULT 0 CHECK(requires_expiry IN (0,1)),
 max_price_cents INTEGER CHECK(max_price_cents IS NULL OR max_price_cents > 0),
 min_price_cents INTEGER CHECK(min_price_cents IS NULL OR min_price_cents >= 0),
 days_mask INTEGER CHECK(days_mask IS NULL OR days_mask BETWEEN 1 AND 127),
 start_minute INTEGER CHECK(start_minute IS NULL OR start_minute BETWEEN 0 AND 1439),
 end_minute INTEGER CHECK(end_minute IS NULL OR end_minute BETWEEN 0 AND 1439),
 version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL DEFAULT (datetime('now')),
 CHECK(status <> 'active' OR (invite_url IS NOT NULL AND invite_verified=1 AND admins_confirmed=1)),
 CHECK((start_minute IS NULL AND end_minute IS NULL) OR (start_minute IS NOT NULL AND end_minute IS NOT NULL AND start_minute<>end_minute)),
 CHECK(min_price_cents IS NULL OR max_price_cents IS NULL OR min_price_cents<=max_price_cents)
);
CREATE INDEX communities_public ON communities(status,kind,featured,sort_order);
CREATE TABLE settings (
 id INTEGER PRIMARY KEY CHECK(id=1), enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
 days_mask INTEGER NOT NULL DEFAULT 127 CHECK(days_mask BETWEEN 1 AND 127),
 start_minute INTEGER NOT NULL DEFAULT 420 CHECK(start_minute BETWEEN 0 AND 1439),
 end_minute INTEGER NOT NULL DEFAULT 1320 CHECK(end_minute BETWEEN 0 AND 1439),
 timezone TEXT NOT NULL DEFAULT 'America/Campo_Grande' CHECK(timezone='America/Campo_Grande'),
 interval_minutes INTEGER NOT NULL DEFAULT 15 CHECK(interval_minutes IN (5,15,30,60)),
 monthly_budget_cents INTEGER NOT NULL DEFAULT 10000 CHECK(monthly_budget_cents BETWEEN 0 AND 10000000),
 version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL DEFAULT (datetime('now')),
 CHECK(start_minute<>end_minute)
);
INSERT OR IGNORE INTO settings(id) VALUES(1);
CREATE TABLE providers (
 slug TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('direct','network')),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','review','paused')),
 notes TEXT NOT NULL DEFAULT '', version INTEGER NOT NULL DEFAULT 1,
 capabilities TEXT NOT NULL DEFAULT '{}', updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE analytics_daily (
 day TEXT NOT NULL, event TEXT NOT NULL CHECK(event IN ('landing_view','community_click')),
 community_slug TEXT NOT NULL DEFAULT '', campaign TEXT NOT NULL DEFAULT '',
 count INTEGER NOT NULL DEFAULT 0 CHECK(count>=0), PRIMARY KEY(day,event,community_slug,campaign)
);
CREATE INDEX analytics_event_day ON analytics_daily(event,day);
CREATE TABLE audit_log (
 id TEXT PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, entity TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX audit_recent ON audit_log(created_at DESC);
