-- Owner requested Magalu and Lomadee supply the original nine groups.
-- Only modify the exact Shopee-only settings seen in the read-only production check.
UPDATE communities
SET provider_filter='lomadee,magalu,shopee',version=version+1,updated_at=datetime('now')
WHERE status='active' AND invite_verified=1 AND admins_confirmed=1
AND provider_filter='shopee'
AND slug IN ('casa-utilidades','automotivo','moda-estilo','mundo-infantil','esporte-fitness','mundo-pet','ofertas-imperdiveis','achadinhos-50','premium');
