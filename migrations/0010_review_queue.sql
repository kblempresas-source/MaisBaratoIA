ALTER TABLE publication_jobs ADD COLUMN review_version INTEGER;
UPDATE publication_jobs SET status='cancelled' WHERE status='queued';
UPDATE publication_jobs SET status='uncertain' WHERE status='leased';
