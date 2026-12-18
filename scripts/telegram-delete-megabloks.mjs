// One-off, approved by the titular 18/12: delete the Mega Bloks ad posted by mistake in the Moda & Estilo Telegram group. Prints no ids or token.
const e=process.env;
const root='https://api.cloudflare.com/client/v4/accounts/'+e.CLOUDFLARE_ACCOUNT_ID+'/d1/database/'+e.MB_D1_ID;
const q=async sql=>{const r=await fetch(root+'/query',{method:'POST',headers:{authorization:'Bearer '+e.CLOUDFLARE_API_TOKEN,'content-type':'application/json'},body:JSON.stringify({sql})});const d=await r.json();if(!d.success)throw Error('D1');return d.result[0].results;};
const rows=await q("SELECT s.chat_id,s.message_id FROM telegram_sends s JOIN telegram_chats t ON t.chat_id=s.chat_id WHERE t.community_slug='moda-estilo' AND s.state='sent' AND s.message_id IS NOT NULL AND s.product_hash IN (SELECT product_hash FROM auto_ads WHERE title LIKE 'Blocos de Montar Mega Bloks Bolsa%') UNION SELECT s.chat_id,s.message_id FROM telegram_sends s JOIN telegram_chats t ON t.chat_id=s.chat_id WHERE t.community_slug='moda-estilo' AND s.state='sent' AND s.created_at='2026-12-18T18:00:43.000Z'");
console.log('ENCONTRADAS '+rows.length);
if(rows.length!==1)throw Error('esperava exatamente 1 mensagem');
const r=await fetch('https://api.telegram.org/bot'+e.TELEGRAM_BOT_TOKEN+'/deleteMessage',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({chat_id:rows[0].chat_id,message_id:rows[0].message_id})});
const d=await r.json();console.log('APAGADA '+JSON.stringify({ok:d.ok,description:d.description||null}));
if(!d.ok)process.exit(1);
