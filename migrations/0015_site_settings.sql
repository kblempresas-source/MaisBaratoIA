CREATE TABLE site_settings(
 id INTEGER PRIMARY KEY CHECK(id=1),
 public_origin TEXT NOT NULL,
 controller_name TEXT NOT NULL,
 privacy_contact TEXT NOT NULL,
 published INTEGER NOT NULL DEFAULT 0 CHECK(published IN(0,1)),
 version INTEGER NOT NULL DEFAULT 1,
 updated_at TEXT NOT NULL DEFAULT(datetime('now'))
);
