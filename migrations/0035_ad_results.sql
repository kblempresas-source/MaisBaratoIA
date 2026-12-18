-- Resultados dos anúncios: link rastreado por produto e contagens agregadas por dia, anúncio, grupo e canal.
-- Não guarda IP, telefone, usuário nem conteúdo de conversa; só o destino de afiliado e números.
CREATE TABLE ad_links (
 code TEXT PRIMARY KEY, product_hash TEXT NOT NULL UNIQUE, provider TEXT NOT NULL, title TEXT NOT NULL,
 url TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE ad_stats_daily (
 day TEXT NOT NULL, code TEXT NOT NULL, community_slug TEXT NOT NULL DEFAULT '', channel TEXT NOT NULL,
 sends INTEGER NOT NULL DEFAULT 0 CHECK(sends>=0), clicks INTEGER NOT NULL DEFAULT 0 CHECK(clicks>=0),
 PRIMARY KEY(day,code,community_slug,channel)
);
CREATE INDEX ad_stats_day ON ad_stats_daily(day);
