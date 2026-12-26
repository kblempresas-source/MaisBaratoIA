ALTER TABLE price_observations ADD COLUMN category_original TEXT NOT NULL DEFAULT '';
ALTER TABLE price_observations ADD COLUMN category_source TEXT NOT NULL DEFAULT 'manual' CHECK(category_source IN ('manual','provider','title_rule'));
ALTER TABLE price_observations ADD COLUMN classification_evidence TEXT NOT NULL DEFAULT '';
ALTER TABLE price_observations ADD COLUMN category_segment TEXT NOT NULL DEFAULT '';
