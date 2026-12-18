-- Owner decision 18/12/2026: up to 5 new automatic ads per group per day (was 3).
UPDATE communities SET daily_limit=5 WHERE daily_limit=3;
