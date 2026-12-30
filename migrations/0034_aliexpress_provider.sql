-- Owner chose AliExpress as an automatic supplier (18/12/2026). Register it and let the original
-- nine groups receive it. Only the exact filter written by 0027 is changed; custom filters are kept.
INSERT OR IGNORE INTO providers(slug,name,kind,status,notes) VALUES('aliexpress','AliExpress','direct','review','API oficial de afiliados (Portals). Liga com App Key, App Secret e Tracking ID.');
INSERT OR IGNORE INTO provider_policies(provider) VALUES('aliexpress');
UPDATE communities
SET provider_filter='aliexpress,lomadee,magalu,shopee',version=version+1,updated_at=datetime('now')
WHERE provider_filter='lomadee,magalu,shopee';
