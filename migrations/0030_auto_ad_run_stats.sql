-- Aggregate, non-sensitive counters per automatic cycle (no URLs, keys or payloads).
ALTER TABLE auto_ad_runs ADD COLUMN stats TEXT;
