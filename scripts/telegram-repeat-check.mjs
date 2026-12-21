// Read-only: how often the same product went to the same Telegram group on different days.
const e=process.env;
const root='https://api.cloudflare.com/client/v4/accounts/'+e.CLOUDFLARE_ACCOUNT_ID+'/d1/database/'+e.MB_D1_ID;
async function q(sql){const r=await fetch(root+'/query',{method:'POST',headers:{authorization:'Bearer '+e.CLOUDFLARE_API_TOKEN,'content-type':'application/json'},body:JSON.stringify({sql})});const d=await r.json();if(!d.success)throw Error('D1 '+JSON.stringify(d.errors));return d.result[0].results;}
const log=(k,v)=>console.log(k+' '+JSON.stringify(v,null,1));
log('AGORA',new Date().toISOString());
log('ENVIOS_POR_DIA',await q("SELECT day,manual,state,COUNT(*) n FROM telegram_sends GROUP BY day,manual,state ORDER BY day DESC"));
log('REPETIDOS_MESMO_GRUPO',await q("SELECT t.title grupo,a.title anuncio,COUNT(DISTINCT s.day) dias,GROUP_CONCAT(s.day) quando FROM telegram_sends s LEFT JOIN telegram_chats t ON t.chat_id=s.chat_id LEFT JOIN auto_ads a ON a.product_hash=s.product_hash WHERE s.state='sent' GROUP BY s.chat_id,s.product_hash HAVING dias>1 ORDER BY dias DESC LIMIT 40"));
log('ANUNCIOS_VIGENTES',await q("SELECT provider,title,created_at,expires_at FROM auto_ads WHERE expires_at>'"+new Date().toISOString()+"' ORDER BY created_at DESC"));
log('PRODUTOS_DISTINTOS_7D',await q("SELECT COUNT(DISTINCT product_hash) n FROM telegram_sends WHERE state='sent'"));
log('ULTIMO_ENVIO',await q("SELECT MAX(created_at) ultimo FROM telegram_sends"));
