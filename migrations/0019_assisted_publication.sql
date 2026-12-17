CREATE TABLE assisted_publications(
 id TEXT PRIMARY KEY, observation_id TEXT NOT NULL REFERENCES price_observations(id) ON DELETE CASCADE,
 community_slug TEXT NOT NULL REFERENCES communities(slug), community_version INTEGER NOT NULL,
 settings_version INTEGER NOT NULL, policy_version INTEGER NOT NULL, review_version INTEGER NOT NULL,
 link_url TEXT NOT NULL, payload TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN('queued','handed_off','confirmed','uncertain','cancelled','expired')),
 created_at TEXT NOT NULL, expires_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 handed_at TEXT, handed_actor TEXT, confirmed_at TEXT, receipt_ref TEXT,
 UNIQUE(observation_id,community_slug)
);
CREATE INDEX assisted_group_status ON assisted_publications(community_slug,status,created_at);
