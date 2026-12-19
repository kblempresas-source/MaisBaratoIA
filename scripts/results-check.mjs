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
log('POR_GRUPO_FORNECEDOR',await q("SELECT c.day,c.community_slug,l.provider,SUM(c.sends) envios,SUM(c.clicks) cliques FROM ad_stats_daily c LEFT JOIN ad_links l ON l.code=c.code GROUP BY c.day,c.community_slug,l.provider ORDER BY c.day DESC,cliques DESC"));
log('TELEGRAM_HOJE',await q("SELECT day,state,manual,COUNT(*) n FROM telegram_sends WHERE day>='2026-12-18' GROUP BY day,state,manual"));
log('ANUNCIOS_VIGENTES',await q("SELECT provider,COUNT(*) n FROM auto_ads WHERE expires_at>datetime('now') GROUP BY provider"));
log('TG_DESTINOS',await q("SELECT community_slug,enabled FROM telegram_chats"));
log('CLIQUES_ANUNCIOS',await q("SELECT c.day,c.community_slug,c.channel,l.provider,l.title,c.sends,c.clicks FROM ad_stats_daily c LEFT JOIN ad_links l ON l.code=c.code ORDER BY c.day DESC,c.clicks DESC LIMIT 50"));
log('MIGRACOES',await q("SELECT name FROM d1_migrations ORDER BY id DESC LIMIT 3"));
// Produção: versão, redirecionamento /o/ (HEAD não conta clique) e painel logado.
const site='https://maisbarato-ia.kbl-empresas.workers.dev';
const call=(p,o={})=>fetch(site+p,{...o,redirect:'manual',signal:AbortSignal.timeout(15000)});
log('HEALTH',await (await call('/health')).json());
const bad=await call('/o/ffffffffffff');log('O_DESCONHECIDO',{status:bad.status,location:bad.headers.get('location')});
const code=(await q("SELECT code FROM ad_links ORDER BY updated_at DESC LIMIT 1"))?.[0]?.code;
if(code){const r=await call('/o/'+code+'?g=teste&c=tg',{method:'HEAD'});log('O_REAL_HEAD',{status:r.status,destino:new URL(r.headers.get('location')).hostname});}
const login=await call('/admin/login',{method:'POST',headers:{origin:site,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({username:'admin',password:e.ADMIN_PASSWORD||''})});
const cookie=(login.headers.get('set-cookie')||'').split(';')[0];
for(const d of [1,7]){const r=await call('/admin/results?d='+d,{headers:{cookie}});const h=await r.text();log('PAINEL_'+d,{status:r.status,metricas:[...h.matchAll(/<strong>([^<]*)<\/strong><small>([^<]*)<\/small>/g)].map(m=>m[2]+': '+m[1]),grupos:[...(h.split('<h2>Por grupo</h2>')[1]||'').split('</section>')[0].matchAll(/<tr><td>([^<]*)<\/td><td>(\d+)<\/td><td><strong>(\d+)/g)].map(m=>m[1]+' envios '+m[2]+' cliques '+m[3]),legado:(h.match(/(\d+) envios do período saíram antes/)||[])[1]||0});}
await call('/admin/logout',{method:'POST',headers:{origin:site,cookie,'content-type':'application/x-www-form-urlencoded'},body:''});
// conferência 2026-12-18T17:41:36Z
// conferência 19/12
