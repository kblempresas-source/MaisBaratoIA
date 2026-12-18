// Read-only: Telegram destinations, mapping and sends in production D1. Prints no ids, tokens or invites. (check Mega Bloks 18h26)
import {localParts} from '../src/domain.js';
const e=process.env,now=new Date();
const root='https://api.cloudflare.com/client/v4/accounts/'+e.CLOUDFLARE_ACCOUNT_ID+'/d1/database/'+e.MB_D1_ID;
async function q(sql){const r=await fetch(root+'/query',{method:'POST',headers:{authorization:'Bearer '+e.CLOUDFLARE_API_TOKEN,'content-type':'application/json'},body:JSON.stringify({sql})});const d=await r.json();if(!d.success)throw Error('D1 '+JSON.stringify(d.errors));return d.result[0].results;}
const log=(k,v)=>console.log(k+' '+JSON.stringify(v,null,1));
log('AGORA',{now:now.toISOString(),local:localParts(now)});
log('DESTINOS',await q("SELECT t.title,t.type,t.bot_status,t.community_slug,t.enabled,c.status community_status FROM telegram_chats t LEFT JOIN communities c ON c.slug=t.community_slug ORDER BY t.community_slug"));
log('ENVIOS_RESUMO',await q("SELECT s.day,t.title,t.community_slug,s.state,COUNT(*) n FROM telegram_sends s LEFT JOIN telegram_chats t ON t.chat_id=s.chat_id GROUP BY s.day,t.title,t.community_slug,s.state ORDER BY s.day DESC"));
log('ENVIOS_ULTIMOS',await q("SELECT s.created_at,s.state,s.error,t.title,t.community_slug,a.title anuncio,a.groups_json FROM telegram_sends s LEFT JOIN telegram_chats t ON t.chat_id=s.chat_id LEFT JOIN auto_ads a ON a.product_hash=s.product_hash ORDER BY s.created_at DESC LIMIT 30"));
log("PAYLOADS_INFANTIL",await q("SELECT a.payload FROM auto_ads a WHERE a.groups_json LIKE '%mundo-infantil%' ORDER BY created_at DESC LIMIT 3"));
const sends=await q("SELECT s.chat_id,t.community_slug,a.groups_json FROM telegram_sends s JOIN telegram_chats t ON t.chat_id=s.chat_id JOIN auto_ads a ON a.product_hash=s.product_hash");
log('ENVIOS_FORA_DA_CATEGORIA',sends.filter(x=>!JSON.parse(x.groups_json).includes(x.community_slug)).length);
log('ANUNCIOS_VIGENTES',await q("SELECT provider,title,groups_json,expires_at FROM auto_ads WHERE expires_at>'"+now.toISOString()+"' ORDER BY created_at DESC"));
log('COMUNIDADES_ATIVAS',await q("SELECT slug,status,telegram_url IS NOT NULL tem_convite FROM communities WHERE status='active' ORDER BY slug"));
