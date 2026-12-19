CREATE TABLE IF NOT EXISTS lomadee_brands (
 name TEXT PRIMARY KEY,
 organization_id TEXT UNIQUE,
 channel_id TEXT,
 channel_matched INTEGER NOT NULL DEFAULT 0 CHECK(channel_matched IN (0,1)),
 sample_unit TEXT CHECK(sample_unit IN ('brl','cents')),
 sample_evidence TEXT NOT NULL DEFAULT '',
 matched_at TEXT,
 CHECK(channel_matched=0 OR (organization_id IS NOT NULL AND channel_id IS NOT NULL AND matched_at IS NOT NULL))
);
INSERT OR IGNORE INTO lomadee_brands(name,sample_unit,sample_evidence) VALUES
 ('Brinox','brl','Amostra 421.04 = R$421,04, conferida pelo titular'),
 ('Toymania','brl','Amostra 99.99 = R$99,99, vitrine da marca'),
 ('Candide','brl','Amostra 499.99 = R$499,99, vitrine Funko distribuída pela Candide; evidência indireta'),
 ('UP Kids',NULL,''),('Sofá na Caixa',NULL,''),('Lojão dos Esportes',NULL,''),
 ('Kidy Calçados',NULL,''),('Sawary',NULL,''),('Coza',NULL,''),('Mobly',NULL,''),
 ('Pneunet',NULL,''),('Casa do Fitness',NULL,'');
