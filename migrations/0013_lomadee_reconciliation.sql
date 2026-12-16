CREATE TABLE lomadee_status_rules(
 organization_id TEXT NOT NULL, order_status TEXT NOT NULL, commission_status TEXT NOT NULL,
 target_state TEXT NOT NULL CHECK(target_state IN('pending','approved','reversed','ignore')),
 unit TEXT NOT NULL CHECK(unit IN('cents','brl')), evidence TEXT NOT NULL,
 version INTEGER NOT NULL DEFAULT 1, reviewer TEXT NOT NULL, updated_at TEXT NOT NULL,
 PRIMARY KEY(organization_id,order_status,commission_status)
);
