// Telegram: distribuição automática dos mesmos anúncios de auto_ads pela Bot API oficial.
// O bot precisa ser administrador do grupo ou canal. Token só em secret (TELEGRAM_BOT_TOKEN), nunca no D1 ou no Git.
import {localParts,telegramUrl,escapeHtml as e} from './domain.js';
import {page} from './views.js';
import {trackOrigin,trackedLink,countSend,purgeResults} from './results.js';
const API='https://api.telegram.org';
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
const run=(db,s,...p)=>db.prepare(s).bind(...p).run();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export const QUIET={start:7*60,end:22*60};
// Automatic pacing (titular 18/12): at most 5 per group per day, one per window, from morning to night (MS local time).
export const SEND_SLOTS=[8*60,11*60,14*60,17*60,20*60];
export function telegramToken(env){const t=String(env?.TELEGRAM_BOT_TOKEN||'').trim();return /^\d{5,15}:[A-Za-z0-9_-]{30,60}$/.test(t)?t:null;}
export function validChatId(x){const s=String(x??'').trim();return /^-?\d{5,20}$/.test(s)||/^@[A-Za-z][A-Za-z0-9_]{4,31}$/.test(s)?s:null;}
const short=x=>String(x??'').replace(/[\r\n\t]/g,' ').slice(0,120);
// Error text never carries the token: only the method name and Telegram's numeric code/description.
export async function callTelegram(env,method,body={},fetcher=fetch){
 const token=telegramToken(env);if(!token)throw Error('Telegram não configurado');
 let res;
 try{res=await fetcher(API+'/bot'+token+'/'+method,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),redirect:'manual',signal:AbortSignal.timeout(15000)});}
 catch(err){const x=Error('Telegram '+method+': '+(err?.name==='TimeoutError'?'timeout':'falha de rede'));x.ambiguous=true;throw x;}
 let data=null;try{data=JSON.parse((await res.text()).slice(0,200000));}catch{}
 if(!data?.ok){const x=Error('Telegram '+method+': '+(data?.error_code||res.status)+' '+short(data?.description));x.code=data?.error_code||res.status;x.retryAfter=data?.parameters?.retry_after;throw x;}
 return data.result;
}
async function botStatus(env,chatId,fetcher){
 try{const me=await callTelegram(env,'getMe',{},fetcher);const m=await callTelegram(env,'getChatMember',{chat_id:chatId,user_id:me.id},fetcher);return short(m.status);}catch{return 'desconhecido';}
}
async function upsertChat(db,chat,status,at){
 const id=validChatId(chat?.id!=null?String(chat.id):chat?.username?'@'+chat.username:'');if(!id)return false;
 await run(db,"INSERT INTO telegram_chats(chat_id,title,type,bot_status,seen_at,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(chat_id) DO UPDATE SET title=excluded.title,type=excluded.type,bot_status=excluded.bot_status,seen_at=excluded.seen_at",id,short(chat.title||chat.username||id),short(chat.type),status,at,at);
 return true;
}
// Lists groups/channels where the bot was added (Telegram keeps updates for 24h).
export async function detectTelegramChats(env,fetcher=fetch,now=new Date()){
 const updates=await callTelegram(env,'getUpdates',{allowed_updates:['my_chat_member','message','channel_post'],limit:100,timeout:0},fetcher);
 const chats=new Map();
 for(const u of updates||[]){const c=(u.my_chat_member||u.message||u.channel_post)?.chat;if(c&&['group','supergroup','channel'].includes(c.type))chats.set(String(c.id),c);}
 let found=0;for(const c of chats.values()){if(await upsertChat(env.DB,c,await botStatus(env,c.id,fetcher),now.toISOString()))found++;}
 // Acknowledge read updates so the next detection only brings new ones.
 const last=(updates||[]).reduce((m,u)=>Math.max(m,u.update_id||0),0);
 if(last)await callTelegram(env,'getUpdates',{offset:last+1,limit:1,timeout:0},fetcher).catch(()=>{});
 return found;
}
export async function addTelegramChat(env,raw,fetcher=fetch,now=new Date()){
 const id=validChatId(raw);if(!id)throw Error('Identificador de chat inválido');
 const chat=await callTelegram(env,'getChat',{chat_id:id},fetcher);
 if(!['group','supergroup','channel'].includes(chat.type))throw Error('Chat inválido: use grupo ou canal');
 await upsertChat(env.DB,chat,await botStatus(env,chat.id,fetcher),now.toISOString());
}
export async function saveTelegramChat(db,f,slugs,now=new Date()){
 const id=validChatId(f.get('chat_id'));if(!id)throw Error('Identificador de chat inválido');
 const slug=f.get('community')||'';if(slug&&!slugs.includes(slug))throw Error('Comunidade inválida');
 const enabled=f.get('enabled')==='on'&&slug?1:0;
 const r=await run(db,'UPDATE telegram_chats SET community_slug=?,enabled=?,updated_at=? WHERE chat_id=?',slug||null,enabled,now.toISOString(),id);
 return r.meta.changes===1;
}
export async function removeTelegramChat(db,raw){const id=validChatId(raw);if(!id)return false;return (await run(db,'DELETE FROM telegram_chats WHERE chat_id=?',id)).meta.changes===1;}
// Fills the community's public Telegram invite (landing button) from a mapped chat. Bot needs "invite users" permission for private groups.
export async function telegramInvite(env,raw,fetcher=fetch){
 const id=validChatId(raw);if(!id)throw Error('Identificador de chat inválido');
 const row=await env.DB.prepare('SELECT community_slug FROM telegram_chats WHERE chat_id=?').bind(id).first();
 if(!row?.community_slug)throw Error('Destino inválido: escolha a comunidade antes');
 const chat=await callTelegram(env,'getChat',{chat_id:id},fetcher);
 const link=telegramUrl(chat.username?'https://t.me/'+chat.username:await callTelegram(env,'exportChatInviteLink',{chat_id:id},fetcher));
 if(!link)throw Error('Telegram não devolveu um convite válido');
 await run(env.DB,'UPDATE communities SET telegram_url=? WHERE slug=?',link,row.community_slug);
 return link;
}
export async function testTelegramChat(env,raw,fetcher=fetch){
 const id=validChatId(raw);if(!id)throw Error('Identificador de chat inválido');
 await callTelegram(env,'sendMessage',{chat_id:id,text:'MaisBarato IA: teste de conexão do bot. Os anúncios automáticos chegarão aqui quando este destino estiver ativo.'},fetcher);
}
const STOP=new Set(['com','de','da','do','das','dos','para','em','e','a','o','as','os','na','no','kit','novo','nova']);
// Product family: first three meaningful words. "Porta Perfume com Boneca Cloe" and "... Fairy" share "porta perfume boneca".
export function productFamily(title){return String(title||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().split(' ').filter(w=>w&&!STOP.has(w)&&!/^\d/.test(w)).slice(0,3).join(' ');}
const esc=s=>String(s??'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const STORES={'toymania.com.br':'Toymania','brinox.com.br':'Brinox','candide.com.br':'Candide','funko.com.br':'Funko','magazineluiza.com.br':'Magalu','magazinevoce.com.br':'Magalu'};
export function storeName(url){try{const h=new URL(url).hostname.replace(/^www\./,'');return STORES[h]||h;}catch{return '';}}
// Telegram layout (HTML): title, old/new price, discount, store, short legal notes and a "Ver oferta" button. Link preview shows the product photo above.
// `tracked` (our /o/ link) replaces the direct affiliate link so clicks can be counted; the destination is the same.
export function telegramMessage(ad,tracked=null){
 const direct=(String(ad.payload||'').split('\n').reverse().find(l=>/^https:\/\//.test(l.trim()))||'').trim();
 const link=direct&&tracked?tracked:direct;
 if(!link)return null;
 const price=ad.price_cents,ref=ad.reference_cents,pct=ref>price?Math.round((1-price/ref)*100):0,store=storeName(ad.source_url);
 const lines=['<b>'+esc(ad.title)+'</b>',''];
 if(pct>0){lines.push('<s>'+money(ref)+'</s>  ➜  <b>'+money(price)+'</b>');lines.push('🔻 <b>'+pct+'% OFF</b> · economia de '+money(ref-price));}
 else lines.push('💰 <b>'+money(price)+'</b>');
 if(store)lines.push('🏪 '+esc(store));
 lines.push('','<i>Publicidade · link de afiliado</i>');
 return {text:lines.join('\n'),parse_mode:'HTML',link_preview_options:{url:link,prefer_large_media:true,show_above_text:true},reply_markup:{inline_keyboard:[[{text:'🛒 Ver oferta',url:link}]]}};
}
// Sends every current auto ad to the Telegram chats mapped to its communities, once per product, chat and day.
// Renewals of the same product keep the same hash and are not resent. Ambiguous failures are never retried (no duplicates).
export async function telegramDispatch(env,now=new Date(),fetcher=fetch,pause=sleep,max=20,force=false,perChat=Infinity){
 if(env.APP_ENV!=='production'||!telegramToken(env)||env.TELEGRAM_ENABLED==='false')return {state:'disabled',sent:0};
 const local=localParts(now);if(!force&&(local.minute<QUIET.start||local.minute>=QUIET.end))return {state:'quiet_hours',sent:0};
 const db=env.DB,at=now.toISOString(),day=local.date;
 // Each chat receives only ads whose matched communities (category filters applied by the hunt) include its own community, and only while that community is active.
 const chats=await all(db,"SELECT t.chat_id,t.community_slug FROM telegram_chats t JOIN communities c ON c.slug=t.community_slug WHERE t.enabled=1 AND c.status='active' ORDER BY t.chat_id");
 if(!chats.length)return {state:'no_destinations',sent:0};
 await run(db,'DELETE FROM telegram_sends WHERE created_at<?',new Date(now.getTime()-7*86400000).toISOString());
 await purgeResults(db,now).catch(()=>{});
 const origin=await trackOrigin(env);
 // Only ads with at least 10 minutes of validity left: the price was re-checked recently.
 const ads=await all(db,'SELECT provider,product_hash,title,source_url,price_cents,reference_cents,groups_json,payload FROM auto_ads WHERE expires_at>? ORDER BY created_at DESC,title',new Date(now.getTime()+600000).toISOString());
 let sent=0,failed=0,retry=0,attempts=0;const perChatSent=new Map();
 // Scheduled run: a chat may have as many automatic sends today as windows already opened, and gets at most one per run.
 const opened=SEND_SLOTS.filter(m=>local.minute>=m).length,limit=force?perChat:1;
 const autoSent=force?new Map():new Map((await all(db,"SELECT chat_id,COUNT(*) n FROM telegram_sends WHERE day=? AND manual=0 AND state IN ('sending','sent') GROUP BY chat_id",day)).map(r=>[r.chat_id,r.n]));
 outer:for(const ad of ads){
  let groups;try{groups=JSON.parse(ad.groups_json);}catch{continue;}
  for(const c of chats){
   if(!groups.includes(c.community_slug))continue;
   if(attempts>=max)break outer;
   // Manual button: at most `perChat` ads per chat per press, newest first.
   if((perChatSent.get(c.chat_id)||0)>=limit)continue;
   if(!force&&(autoSent.get(c.chat_id)||0)>=opened)continue;
   // One product per family, chat and day: near-identical variants (e.g. same doll line in other colors) are not posted in a row.
   const family=productFamily(ad.title);
   if(family&&await db.prepare("SELECT 1 FROM telegram_sends WHERE day=? AND chat_id=? AND family=? AND product_hash<>? AND state IN ('sending','sent') LIMIT 1").bind(day,c.chat_id,family,ad.product_hash).first())continue;
   if(!telegramMessage(ad))continue;
   const lock=await run(db,"INSERT OR IGNORE INTO telegram_sends(day,product_hash,chat_id,state,created_at,family,manual) VALUES(?,?,?,'sending',?,?,?)",day,ad.product_hash,c.chat_id,at,family,force?1:0);
   if(lock.meta.changes!==1)continue;
   if(attempts++)await pause(1100);
   try{
    // Tracked link per group; if saving it fails the message goes with the direct link (sending matters more than measuring).
    const message=telegramMessage(ad,await trackedLink(db,origin,ad,c.community_slug,'tg',now).catch(()=>null));
    const msg=await callTelegram(env,'sendMessage',{chat_id:c.chat_id,...message},fetcher);
    await run(db,"UPDATE telegram_sends SET state='sent',message_id=? WHERE day=? AND product_hash=? AND chat_id=?",msg?.message_id??null,day,ad.product_hash,c.chat_id);sent++;await countSend(db,ad,c.community_slug,'tg',now).catch(()=>{});perChatSent.set(c.chat_id,(perChatSent.get(c.chat_id)||0)+1);
   }catch(err){
    // 429: Telegram did not deliver; release the lock for the next cycle and stop this one.
    if(err.code===429){await run(db,'DELETE FROM telegram_sends WHERE day=? AND product_hash=? AND chat_id=?',day,ad.product_hash,c.chat_id);retry++;break outer;}
    await run(db,"UPDATE telegram_sends SET state='failed',error=? WHERE day=? AND product_hash=? AND chat_id=?",short(err.message),day,ad.product_hash,c.chat_id);failed++;
   }
  }
 }
 return {state:'done',sent,failed,retry};
}
export async function telegramData(env){
 const db=env.DB;
 const [chats,communities,sends]=await Promise.all([all(db,'SELECT * FROM telegram_chats ORDER BY title,chat_id'),all(db,"SELECT slug,name,status,telegram_url FROM communities ORDER BY sort_order,slug"),all(db,'SELECT s.day,s.chat_id,s.state,s.error,s.created_at,a.title FROM telegram_sends s LEFT JOIN auto_ads a ON a.product_hash=s.product_hash ORDER BY s.created_at DESC LIMIT 40')]);
 return {configured:Boolean(telegramToken(env)),active:env.APP_ENV==='production'&&env.TELEGRAM_ENABLED!=='false',chats,communities,sends};
}
export function telegramPage(d,message=''){
 const opts=sel=>'<option value="">— sem comunidade —</option>'+d.communities.map(c=>'<option value="'+e(c.slug)+'"'+(c.slug===sel?' selected':'')+'>'+e(c.name)+(c.status==='active'?'':' ('+e(c.status)+')')+'</option>').join('');
 const rows=d.chats.map(c=>'<article class="card"><h3>'+e(c.title||c.chat_id)+'</h3><p>'+e(c.type)+' · id '+e(c.chat_id)+' · bot: '+e(c.bot_status||'?')+(c.bot_status&&c.bot_status!=='administrator'&&c.bot_status!=='creator'?' <strong>(torne o bot administrador)</strong>':'')+'</p>'
  +'<form method="post" action="/admin/telegram"><input type="hidden" name="action" value="save"><input type="hidden" name="chat_id" value="'+e(c.chat_id)+'"><label>Comunidade<select name="community">'+opts(c.community_slug)+'</select></label><label><input type="checkbox" name="enabled"'+(c.enabled?' checked':'')+'> Enviar anúncios automaticamente</label><button>Salvar</button></form>'
  +'<form method="post" action="/admin/telegram"><input type="hidden" name="action" value="test"><input type="hidden" name="chat_id" value="'+e(c.chat_id)+'"><button>Enviar mensagem de teste</button></form>'
  +(c.community_slug?'<form method="post" action="/admin/telegram"><input type="hidden" name="action" value="invite"><input type="hidden" name="chat_id" value="'+e(c.chat_id)+'"><button>Usar este grupo como botão Telegram da landing</button></form>':'')
  +'<form method="post" action="/admin/telegram"><input type="hidden" name="action" value="remove"><input type="hidden" name="chat_id" value="'+e(c.chat_id)+'"><button>Remover destino</button></form></article>').join('');
 const sends=d.sends.map(s=>'<tr><td>'+e(s.created_at)+'</td><td>'+e(s.title||'(anúncio expirado)')+'</td><td>'+e(d.chats.find(c=>c.chat_id===s.chat_id)?.title||s.chat_id)+'</td><td>'+e(s.state)+(s.error?' · '+e(s.error):'')+'</td></tr>').join('');
 return page('Telegram — MaisBarato IA','<h1>Telegram</h1>'+(message?'<p class="notice">'+e(message)+'</p>':'')
  +'<section class="card"><h2>Situação</h2><p>Bot: '+(d.configured?'token configurado':'<strong>token ausente</strong> (secret TELEGRAM_BOT_TOKEN no GitHub e novo deploy)')+'. Envio automático: '+(d.configured&&d.active?'ativo a cada 15 min, das 7h às 22h (horário de MS), para destinos marcados':'desativado')+'.</p><p>Cada anúncio vigente em <a href="/admin/daily-desk">Preparar ofertas</a> é enviado uma vez por dia a cada grupo ou canal do Telegram ligado à mesma comunidade. Renovações de preço do mesmo produto não geram nova mensagem.</p>'
  +'<form method="post" action="/admin/telegram"><input type="hidden" name="action" value="detect"><button'+(d.configured?'':' disabled')+'>Detectar grupos e canais do bot</button></form>'
  +'<form method="post" action="/admin/telegram"><input type="hidden" name="action" value="add"><label>Adicionar por id ou @canal<input name="chat_id" placeholder="-1001234567890 ou @meucanal" maxlength="40"></label><button'+(d.configured?'':' disabled')+'>Adicionar</button></form>'
  +'<form method="post" action="/admin/telegram"><input type="hidden" name="action" value="run-now"><button'+(d.configured&&d.active?'':' disabled')+'>Enviar anúncios agora (todos os canais)</button></form>'
  +'<form method="post" action="/admin/telegram"><input type="hidden" name="action" value="send"><button'+(d.configured&&d.active?'':' disabled')+'>Só enviar os anúncios pendentes</button></form><p>"Enviar anúncios agora" é o mesmo botão geral de <a href="/admin/daily-desk">Preparar ofertas</a>: garimpa e envia a todos os canais ativos, a qualquer horário, sem repetir produtos e respeitando o limite diário por grupo.</p></section>'
  +'<section><h2>Destinos</h2>'+(rows||'<p>Nenhum grupo ou canal detectado. Adicione o bot como administrador e clique em Detectar.</p>')+'</section>'
  +'<section class="card"><h2>Landing: botão Telegram por comunidade</h2><p>Comunidades ativas mostram o botão "Entrar no Telegram" quando têm convite. Preencha pelo botão acima ou no campo Convite Telegram da comunidade em <a href="/admin#comunidades">Comunidades</a>.</p><ul>'+d.communities.filter(c=>c.status==='active').map(c=>'<li>'+e(c.name)+': '+(c.telegram_url?'convite cadastrado ('+e(c.telegram_url)+')':'<strong>sem convite</strong>')+'</li>').join('')+'</ul></section>'
  +'<section class="card"><h2>Últimos envios</h2>'+(sends?'<table><thead><tr><th>Quando (UTC)</th><th>Anúncio</th><th>Destino</th><th>Estado</th></tr></thead><tbody>'+sends+'</tbody></table>':'<p>Nenhum envio registrado.</p>')+'</section>',{admin:true});
}
