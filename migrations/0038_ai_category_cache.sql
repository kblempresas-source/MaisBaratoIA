-- Cache da segunda opinião de categoria (Workers AI): uma chamada por título e modelo.
CREATE TABLE IF NOT EXISTS ai_category_cache (
 key TEXT PRIMARY KEY, segment TEXT NOT NULL, model TEXT NOT NULL, title TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ai_category_cache_created ON ai_category_cache(created_at);
