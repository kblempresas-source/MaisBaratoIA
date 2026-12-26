import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {telegramDispatch} from '../src/telegram.js';
import {adRedirect,resultsData,resultsPage,trackedLink} from '../src/results.js';
const TOKEN='123456789:'+'A'.repeat(35);
const H='abcdef0123456789'+'0'.repeat(48),CODE=H.slice(0,12);
function fixture(origin='https://maisbarato.test'){
 const sqlite=new DatabaseSync(':memory:');
 for(const file of readdirSync(new URL('../migrations/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8'));
 const prepare=sql=>({bind(...args){return {first:async()=>sqlite.prepare(sql).get(...args)??null,all:async()=>({results:sqlite.prepare(sql).all(...args)}),run:async()=>({meta:{changes:sqlite.prepare(sql).run(...args).changes}})};},first:async()=>sqlite.prepare(sql).get()??null});
 if(origin)sqlite.prepare("INSERT INTO site_settings(id,public_origin,controller_name,privacy_contact,published) VALUES(1,?,'x','x@x.test',1)").run(origin);
 sqlite.exec("UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url='https://chat.whatsapp.com/abcdefghijk123' WHERE slug='casa-utilidades'");
 sqlite.prepare("INSERT INTO auto_ads(id,provider,product_hash,title,source_url,price_cents,reference_cents,groups_json,payload,created_at,expires_at) VALUES('a1','lomadee',?,'Panela Brinox','https://x.test/p',5000,9000,'[\"casa-utilidades\"]','Panela\nhttps://lmdee.link/deep/c?url=x','2026-12-18T13:50:00Z','2026-12-18T15:50:00Z')").run(H);
 sqlite.exec("INSERT INTO telegram_chats(chat_id,title,type,community_slug,enabled,seen_at,updated_at) VALUES('-10012345','Casa TG','supergroup','casa-utilidades',1,'x','x')");
 return {sqlite,env:{DB:{prepare},APP_ENV:'production',TELEGRAM_BOT_TOKEN:TOKEN}};
}
const now=new Date('2026-12-18T14:00:00Z');
function fakeTelegram(){const calls=[];return {calls,fetcher:async(url,o)=>{calls.push(JSON.parse(o.body));return new Response(JSON.stringify({ok:true,result:{message_id:7}}));}};}
const req=(path,ua='Mozilla/5.0 (Linux; Android 14)',method='GET')=>new Request('https://maisbarato.test'+path,{method,headers:{'user-agent':ua}});
async function click(f,path,ua,method){const r=req(path,ua,method);const out=await adRedirect(r,f.env,new URL(r.url),async()=>true);if(out.count)await out.count;return out.response;}
test('Telegram envia o botão com link rastreado por grupo e conta o envio',async()=>{
 const f=fixture(),t=fakeTelegram();
 const r=await telegramDispatch(f.env,now,t.fetcher,async()=>{});
 assert.equal(r.sent,1);
 const tracked='https://maisbarato.test/o/'+CODE+'?g=casa-utilidades&c=tg';
 assert.equal(t.calls[0].reply_markup.inline_keyboard[0][0].url,tracked);
 assert.equal(t.calls[0].link_preview_options.url,tracked);
 assert.deepEqual({...f.sqlite.prepare('SELECT provider,title,url FROM ad_links').get()},{provider:'lomadee',title:'Panela Brinox',url:'https://lmdee.link/deep/c?url=x'});
 assert.deepEqual({...f.sqlite.prepare('SELECT day,code,community_slug,channel,sends,clicks FROM ad_stats_daily').get()},{day:'2026-12-18',code:CODE,community_slug:'casa-utilidades',channel:'telegram',sends:1,clicks:0});
});
test('sem origem pública o envio segue com o link direto',async()=>{
 const f=fixture(null),t=fakeTelegram();
 await telegramDispatch(f.env,now,t.fetcher,async()=>{});
 assert.equal(t.calls[0].reply_markup.inline_keyboard[0][0].url,'https://lmdee.link/deep/c?url=x');
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM ad_links').get().n,0);
});
test('clique redireciona para o afiliado e conta só pessoas',async()=>{
 const f=fixture();
 await trackedLink(f.env.DB,'https://maisbarato.test',{product_hash:H,provider:'lomadee',title:'Panela',payload:'x\nhttps://lmdee.link/deep/c?url=x'},'casa-utilidades','tg',now);
 const ok=await click(f,'/o/'+CODE+'?g=casa-utilidades&c=tg');
 assert.equal(ok.status,302);assert.equal(ok.headers.get('location'),'https://lmdee.link/deep/c?url=x');
 await click(f,'/o/'+CODE+'?g=casa-utilidades&c=tg');
 // Robô de prévia do Telegram e HEAD redirecionam, mas não contam.
 assert.equal((await click(f,'/o/'+CODE+'?g=casa-utilidades&c=tg','TelegramBot (like TwitterBot)')).status,302);
 await click(f,'/o/'+CODE+'?g=casa-utilidades&c=tg',undefined,'HEAD');
 const clicks=()=>f.sqlite.prepare('SELECT SUM(clicks) n FROM ad_stats_daily').get().n;
 assert.equal(clicks(),2);
 // Código desconhecido ou inválido vai para a landing, sem contar e sem redirecionamento aberto.
 for(const p of ['/o/ffffffffffff','/o/../admin','/o/'+CODE+'x']){const r=await click(f,p);assert.equal(r.headers.get('location'),'/');}
 // Grupo forjado não entra como grupo.
 await click(f,'/o/'+CODE+'?g=<x>&c=zz');
 assert.deepEqual({...f.sqlite.prepare("SELECT community_slug,channel,clicks FROM ad_stats_daily WHERE channel='outro'").get()},{community_slug:'',channel:'outro',clicks:1});
 assert.equal(clicks(),3);
});
test('painel mostra cliques por grupo, fornecedor e anúncio',async()=>{
 const f=fixture(),t=fakeTelegram();
 await telegramDispatch(f.env,now,t.fetcher,async()=>{});
 f.sqlite.exec("UPDATE ad_stats_daily SET clicks=1");
 f.sqlite.exec("INSERT INTO analytics_daily(day,event,community_slug,campaign,count) VALUES('2026-12-18','community_click','casa-utilidades@telegram','',3),('2026-12-18','landing_view','','',10)");
 const d=await resultsData(f.env,7,now);
 const html=resultsPage(d);
 assert.match(html,/Casa &amp; Utilidades|Casa/);
 assert.match(html,/Lomadee/);assert.match(html,/Panela Brinox/);
 assert.match(html,/<strong>1<\/strong><small>cliques em "Ver oferta"/);
 assert.match(html,/0 \/ 3/);
 assert.match(html,/100%/);
});
