-- Bound repeated requests for the official Magalu generator; no raw feed retained.
CREATE TABLE magalu_auto_requests (
 day TEXT NOT NULL, code_hash TEXT NOT NULL, requested_at TEXT NOT NULL, PRIMARY KEY(day,code_hash)
);
