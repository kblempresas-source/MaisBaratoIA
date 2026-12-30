// Read-only: dados de resultados (cliques e envios) em produção D1. Não imprime ids de chat, tokens nem convites.
const e=process.env,now=new Date();
const root='https://api.cloudflare.com/client/v4/accounts/'+e.CLOUDFLARE_ACCOUNT_ID+'/d1/database/'+e.MB_D1_ID;
async function q(sql){const r=await fetch(root+'/query',{method:'POST',headers:{authorization:'Bearer '+e.CLOUDFLARE_API_TOKEN,'content-type':'application/json'},body:JSON.stringify({sql})});const d=await r.json();if(!d.success)return {erro:d.errors};return d.result[0].results;}
const log=(k,v)=>console.log(k+' '+JSON.stringify(v,null,1));
log('AGORA',now.toISOString());
log('ORIGEM_PUBLICA',await q("SELECT public_origin,published FROM site_settings WHERE id=1"));
log('LANDING_30D',await q("SELECT event,community_slug,SUM(count) n FROM analytics_daily WHERE day>=date('now','-29 days') GROUP BY event,community_slug ORDER BY event,n DESC"));
log('ENVIOS_POR_GRUPO',await q("SELECT t.community_slug,s.state,COUNT(*) n FROM telegram_sends s LEFT JOIN telegram_chats t ON t.chat_id=s.chat_id GROUP BY t.community_slug,s.state"));
log('LINKS_RASTREADOS',await q("SELECT COUNT(*) n FROM ad_links"));
log('CLIQUES_ANUNCIOS',await q("SELECT c.day,c.community_slug,c.channel,l.provider,l.title,c.count FROM ad_clicks_daily c LEFT JOIN ad_links l ON l.code=c.code ORDER BY c.day DESC,c.count DESC LIMIT 50"));
log('MIGRACOES',await q("SELECT name FROM d1_migrations ORDER BY id DESC LIMIT 3"));
