CREATE TABLE commission_events(
 id TEXT PRIMARY KEY, provider TEXT NOT NULL REFERENCES providers(slug),
 reference TEXT NOT NULL, occurred_at TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN('pending','approved','reversed','received')),
 amount_cents INTEGER NOT NULL CHECK(amount_cents>=0 AND amount_cents<=100000000),
 order_cents INTEGER CHECK(order_cents IS NULL OR order_cents>=0),
 source_ref TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT(datetime('now')),
 UNIQUE(provider,reference,state)
);
CREATE TABLE expenses(
 id TEXT PRIMARY KEY, reference TEXT NOT NULL UNIQUE, date TEXT NOT NULL,
 category TEXT NOT NULL CHECK(category IN('infra','ai','energy','phone','labor','tax','other')),
 amount_cents INTEGER NOT NULL CHECK(amount_cents>0), note TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT(datetime('now'))
);
CREATE TABLE demand_requests(
 id TEXT PRIMARY KEY, title TEXT NOT NULL, category TEXT NOT NULL, max_cents INTEGER CHECK(max_cents IS NULL OR max_cents>0),
 state TEXT NOT NULL DEFAULT 'open' CHECK(state IN('open','done','archived')),
 count INTEGER NOT NULL DEFAULT 1 CHECK(count>0), updated_at TEXT NOT NULL DEFAULT(datetime('now'))
);
CREATE TABLE commercial_calendar(
 id TEXT PRIMARY KEY, title TEXT NOT NULL, date TEXT NOT NULL, note TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'planned' CHECK(state IN('planned','done','cancelled'))
);
CREATE TABLE editorial_reviews(
 id TEXT PRIMARY KEY, observation_id TEXT NOT NULL REFERENCES price_observations(id),
 group_slug TEXT NOT NULL REFERENCES communities(slug), content TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN('draft','approved','rejected')), version INTEGER NOT NULL DEFAULT 1,
 reviewer TEXT, updated_at TEXT NOT NULL DEFAULT(datetime('now')), UNIQUE(observation_id,group_slug)
);
CREATE TABLE provider_policies(
 provider TEXT PRIMARY KEY REFERENCES providers(slug),
 catalog INTEGER NOT NULL DEFAULT 0 CHECK(catalog IN(0,1)), links INTEGER NOT NULL DEFAULT 0 CHECK(links IN(0,1)), reports INTEGER NOT NULL DEFAULT 0 CHECK(reports IN(0,1)),
 channel_allowed INTEGER NOT NULL DEFAULT 0 CHECK(channel_allowed IN(0,1)),
 verified_at TEXT, evidence TEXT NOT NULL DEFAULT '', version INTEGER NOT NULL DEFAULT 1
);
INSERT INTO provider_policies(provider) SELECT slug FROM providers;
CREATE TABLE ai_reservations(
 id TEXT PRIMARY KEY, month TEXT NOT NULL, max_cents INTEGER NOT NULL CHECK(max_cents>0),
 actual_cents INTEGER CHECK(actual_cents IS NULL OR actual_cents>=0),
 state TEXT NOT NULL DEFAULT 'reserved' CHECK(state IN('reserved','settled','uncertain','released')),
 created_at TEXT NOT NULL DEFAULT(datetime('now'))
);
CREATE INDEX commission_ref ON commission_events(provider,reference);
CREATE INDEX ai_month ON ai_reservations(month,state);
