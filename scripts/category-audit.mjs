// Read-only: audit which products went to which group (category check). Prints no ids, tokens or invites.
const e=process.env;
const root='https://api.cloudflare.com/client/v4/accounts/'+e.CLOUDFLARE_ACCOUNT_ID+'/d1/database/'+e.MB_D1_ID;
async function q(sql){const r=await fetch(root+'/query',{method:'POST',headers:{authorization:'Bearer '+e.CLOUDFLARE_API_TOKEN,'content-type':'application/json'},body:JSON.stringify({sql})});const d=await r.json();if(!d.success)throw Error('D1 '+JSON.stringify(d.errors));return d.result[0].results;}
const log=(k,v)=>console.log(k+' '+JSON.stringify(v,null,1));
log('COMUNIDADES',await q("SELECT slug,kind,status,category_include,category_exclude,provider_filter,min_price_cents,max_price_cents,daily_limit FROM communities ORDER BY sort_order,slug"));
log('ENVIOS_POR_GRUPO',await q("SELECT s.day,t.community_slug,l.provider,l.title,s.state FROM telegram_sends s JOIN telegram_chats t ON t.chat_id=s.chat_id LEFT JOIN ad_links l ON l.product_hash=s.product_hash ORDER BY t.community_slug,s.created_at DESC LIMIT 200"));
log('ESTATISTICAS_POR_GRUPO',await q("SELECT d.day,d.community_slug,l.provider,l.title,d.sends FROM ad_stats_daily d LEFT JOIN ad_links l ON l.code=d.code ORDER BY d.community_slug,d.day DESC LIMIT 300"));
log('ANUNCIOS_ATUAIS',await q("SELECT provider,title,source_url,groups_json FROM auto_ads ORDER BY created_at DESC LIMIT 60"));
