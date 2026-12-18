import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {telegramDispatch,detectTelegramChats,saveTelegramChat,telegramToken,validChatId,telegramPage,telegramData} from '../src/telegram.js';
const TOKEN='123456789:'+'A'.repeat(35);
function fixture(){
 const sqlite=new DatabaseSync(':memory:');
 for(const file of readdirSync(new URL('../migrations/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8'));
 const prepare=sql=>({bind(...args){return {first:async()=>sqlite.prepare(sql).get(...args)??null,all:async()=>({results:sqlite.prepare(sql).all(...args)}),run:async()=>({meta:{changes:sqlite.prepare(sql).run(...args).changes}})};}});
 const env={DB:{prepare},APP_ENV:'production',TELEGRAM_BOT_TOKEN:TOKEN};
 return {sqlite,env};
}
const now=new Date('2026-12-18T14:00:00Z'); // 10h em MS
function fakeTelegram(handler=()=>({ok:true,result:{message_id:1}})){
 const calls=[];
 const fetcher=async(url,opts)=>{const method=url.split('/').pop();const body=JSON.parse(opts.body);calls.push({method,body,url});const r=handler(method,body);return new Response(JSON.stringify(r),{status:r.ok?200:(r.error_code||400)});};
 return {calls,fetcher};
}
function seed(f){
 f.sqlite.exec("INSERT INTO auto_ads(id,provider,product_hash,title,source_url,price_cents,reference_cents,groups_json,payload,created_at,expires_at) VALUES('a1','lomadee','h1','Panela','https://x.test/p',5000,9000,'[\"casa-utilidades\"]','Panela\nhttps://lmdee.link/deep/c?url=x','2026-12-18T13:50:00Z','2026-12-18T15:50:00Z'),('a2','lomadee','h2','Boneca','https://x.test/b',5000,9000,'[\"mundo-infantil\"]','Boneca\nhttps://lmdee.link/x','2026-12-18T13:50:00Z','2026-12-18T15:50:00Z'),('a3','lomadee','h3','Velho','https://x.test/v',5000,9000,'[\"casa-utilidades\"]','Velho','2026-12-18T12:00:00Z','2026-12-18T14:05:00Z')");
 f.sqlite.exec("INSERT INTO telegram_chats(chat_id,title,type,community_slug,enabled,seen_at,updated_at) VALUES('-10012345','Casa TG','supergroup','casa-utilidades',1,'x','x'),('-10067890','Infantil TG','supergroup','mundo-infantil',0,'x','x')");
}
test('token e ids validados sem expor segredo',()=>{assert.equal(telegramToken({TELEGRAM_BOT_TOKEN:TOKEN}),TOKEN);assert.equal(telegramToken({TELEGRAM_BOT_TOKEN:'abc'}),null);assert.equal(validChatId('-1001234567890'),'-1001234567890');assert.equal(validChatId('@meucanal'),'@meucanal');assert.equal(validChatId('1;DROP'),null);});
test('envia cada anúncio vigente uma vez por destino ativo e não repete renovação',async()=>{
 const f=fixture();seed(f);const t=fakeTelegram();
 f.sqlite.exec("UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url='https://chat.whatsapp.com/abcdefghijk123' WHERE slug IN ('casa-utilidades','mundo-infantil')");
 const r=await telegramDispatch(f.env,now,t.fetcher,async()=>{});
 assert.deepEqual(r,{state:'done',sent:1,failed:0,retry:0});
 // Infantil ad never goes to the Casa chat: category routing follows the ad's matched communities.
 assert.ok(t.calls.every(c=>!/Boneca/.test(c.body.text)));
 assert.equal(t.calls.length,1);assert.equal(t.calls[0].body.chat_id,'-10012345');assert.match(t.calls[0].body.text,/Panela/);
 // Renewal: same product hash, new row.
 f.sqlite.exec("DELETE FROM auto_ads WHERE id='a1';INSERT INTO auto_ads(id,provider,product_hash,title,source_url,price_cents,reference_cents,groups_json,payload,created_at,expires_at) VALUES('a1b','lomadee','h1','Panela','https://x.test/p',4900,9000,'[\"casa-utilidades\"]','Panela nova','2026-12-18T14:00:00Z','2026-12-18T16:00:00Z')");
 const again=await telegramDispatch(f.env,new Date('2026-12-18T14:15:00Z'),t.fetcher,async()=>{});
 assert.equal(again.sent,0);assert.equal(t.calls.length,1);
 assert.equal(f.sqlite.prepare("SELECT state FROM telegram_sends").get().state,'sent');
});
test('desativado fora de produção, sem token ou em horário de silêncio',async()=>{
 const f=fixture();seed(f);const t=fakeTelegram();
 assert.equal((await telegramDispatch({...f.env,APP_ENV:'dev'},now,t.fetcher)).state,'disabled');
 assert.equal((await telegramDispatch({...f.env,TELEGRAM_BOT_TOKEN:''},now,t.fetcher)).state,'disabled');
 assert.equal((await telegramDispatch({...f.env,TELEGRAM_ENABLED:'false'},now,t.fetcher)).state,'disabled');
 assert.equal((await telegramDispatch(f.env,new Date('2026-12-18T03:00:00Z'),t.fetcher)).state,'quiet_hours');
 assert.equal(t.calls.length,0);
});
test('comunidade pausada não recebe anúncios no Telegram',async()=>{const f=fixture();seed(f);const t=fakeTelegram();assert.equal((await telegramDispatch(f.env,now,t.fetcher,async()=>{})).state,'no_destinations');assert.equal(t.calls.length,0);});
test('429 libera nova tentativa; outros erros não repetem',async()=>{
 const f=fixture();seed(f);f.sqlite.exec("UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url='https://chat.whatsapp.com/abcdefghijk123' WHERE slug='casa-utilidades'");
 let t=fakeTelegram(()=>({ok:false,error_code:429,description:'Too Many Requests',parameters:{retry_after:5}}));
 assert.equal((await telegramDispatch(f.env,now,t.fetcher,async()=>{})).retry,1);
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM telegram_sends').get().n,0);
 t=fakeTelegram(()=>({ok:false,error_code:403,description:'bot is not a member'}));
 assert.equal((await telegramDispatch(f.env,now,t.fetcher,async()=>{})).failed,1);
 const row=f.sqlite.prepare('SELECT state,error FROM telegram_sends').get();assert.equal(row.state,'failed');assert.doesNotMatch(row.error,/AAAA/);
 t=fakeTelegram();assert.equal((await telegramDispatch(f.env,now,t.fetcher,async()=>{})).sent,0);
});
test('detecção registra grupos do bot e mapeamento ativa destino',async()=>{
 const f=fixture();
 const t=fakeTelegram(method=>method==='getUpdates'?{ok:true,result:[{update_id:7,my_chat_member:{chat:{id:-1001234567,title:'Ofertas Casa',type:'supergroup'}}},{update_id:8,message:{chat:{id:55,type:'private'}}}]}:method==='getMe'?{ok:true,result:{id:42}}:{ok:true,result:{status:'administrator'}});
 assert.equal(await detectTelegramChats(f.env,t.fetcher,now),1);
 const c=f.sqlite.prepare('SELECT * FROM telegram_chats').get();assert.equal(c.chat_id,'-1001234567');assert.equal(c.bot_status,'administrator');assert.equal(c.enabled,0);
 assert.ok(t.calls.some(c=>c.method==='getUpdates'&&c.body.offset===9));
 assert.equal(await saveTelegramChat(f.env.DB,new URLSearchParams({chat_id:'-1001234567',community:'casa-utilidades',enabled:'on'}),['casa-utilidades']),true);
 assert.equal(f.sqlite.prepare('SELECT enabled FROM telegram_chats').get().enabled,1);
 await assert.rejects(saveTelegramChat(f.env.DB,new URLSearchParams({chat_id:'-1001234567',community:'outra'}),['casa-utilidades']));
 const html=telegramPage(await telegramData(f.env));assert.match(html,/Ofertas Casa/);assert.doesNotMatch(html,new RegExp(TOKEN));
});
test('convite do grupo mapeado vira botão da landing',async()=>{
 const f=fixture();f.sqlite.exec("INSERT INTO telegram_chats(chat_id,title,type,community_slug,enabled,seen_at,updated_at) VALUES('-10012345','Casa TG','supergroup','casa-utilidades',1,'x','x')");
 const {telegramInvite}=await import('../src/telegram.js');
 const t=fakeTelegram(m=>m==='getChat'?{ok:true,result:{id:-10012345,type:'supergroup'}}:{ok:true,result:'https://t.me/+AbCdEfGhIjK123'});
 assert.equal(await telegramInvite(f.env,'-10012345',t.fetcher),'https://t.me/+AbCdEfGhIjK123');
 assert.equal(f.sqlite.prepare("SELECT telegram_url FROM communities WHERE slug='casa-utilidades'").get().telegram_url,'https://t.me/+AbCdEfGhIjK123');
});
test('mensagem limpa com preço, desconto e botão; variações da mesma família não repetem no grupo',async()=>{
 const {telegramMessage,productFamily}=await import('../src/telegram.js');
 const m=telegramMessage({title:'Bandeja <Atina>',source_url:'https://www.brinox.com.br/bandeja/p',price_cents:7367,reference_cents:11999,payload:'x\nhttps://lmdee.link/deep/c?url=y'});
 assert.match(m.text,/<b>Bandeja &lt;Atina&gt;<\/b>/);assert.match(m.text,/39% OFF/);assert.match(m.text,/Brinox/);assert.doesNotMatch(m.text,/Atenção|histórico|CEP/);
 assert.equal(m.reply_markup.inline_keyboard[0][0].url,'https://lmdee.link/deep/c?url=y');assert.equal(m.parse_mode,'HTML');
 assert.equal(productFamily('Porta Perfume com Boneca Cloe Love'),productFamily('Porta Perfume com Boneca Fairy Garden'));
 const f=fixture();f.sqlite.exec("UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url='https://chat.whatsapp.com/abcdefghijk123' WHERE slug='mundo-infantil'");
 f.sqlite.exec("INSERT INTO telegram_chats(chat_id,title,type,community_slug,enabled,seen_at,updated_at) VALUES('-10067890','Infantil','supergroup','mundo-infantil',1,'x','x')");
 for(const [id,n] of [['b1','Fairy Garden'],['b2','Cloe Love'],['b3','Cherrie']])f.sqlite.exec("INSERT INTO auto_ads(id,provider,product_hash,title,source_url,price_cents,reference_cents,groups_json,payload,created_at,expires_at) VALUES('"+id+"','lomadee','"+id+"','Porta Perfume com Boneca "+n+"','https://www.toymania.com.br/x/p',5999,13999,'[\"mundo-infantil\"]','x\nhttps://lmdee.link/"+id+"','2026-12-18T13:50:00Z','2026-12-18T15:50:00Z')");
 const t=fakeTelegram();assert.equal((await telegramDispatch(f.env,now,t.fetcher,async()=>{})).sent,1);
 assert.equal((await telegramDispatch(f.env,now,t.fetcher,async()=>{})).sent,0);
});
test('envio manual forçado ignora o horário de silêncio',async()=>{
 const f=fixture();seed(f);f.sqlite.exec("UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url='https://chat.whatsapp.com/abcdefghijk123' WHERE slug='casa-utilidades'");
 const t=fakeTelegram(),night=new Date('2026-12-18T03:00:00Z');
 assert.equal((await telegramDispatch(f.env,night,t.fetcher,async()=>{})).state,'quiet_hours');
 const r=await telegramDispatch(f.env,new Date('2026-12-18T13:00:00Z'),t.fetcher,async()=>{},20,true);assert.equal(r.sent,1);
});
test('envio geral roda garimpo e todos os canais, inclusive WhatsApp quando existir',async()=>{
 const {distributeNow,distributionSummary,CHANNELS}=await import('../src/distribution.js');
 assert.deepEqual(CHANNELS.map(c=>c.key),['telegram','whatsapp']);
 const f=fixture();const calls=[];
 const channels=[{key:'telegram',name:'Telegram',send:async()=>{calls.push('tg');return {state:'done',sent:2,failed:0};}},{key:'whatsapp',name:'WhatsApp',send:async()=>{calls.push('wa');return {state:'not_available'};}}];
 const r=await distributeNow({...f.env,APP_ENV:'dev'},now,fetch,channels);
 assert.deepEqual(calls,['tg','wa']);assert.equal(r.cycle.state,'disabled');
 const s=distributionSummary(r,channels);assert.match(s,/Telegram: ok · enviados 2/);assert.match(s,/WhatsApp: transporte ainda não ativo/);
});
test('botão manual: no máximo 1 anúncio por grupo a cada clique, o mais novo primeiro',async()=>{
 const f=fixture();seed(f);const t=fakeTelegram();
 f.sqlite.exec("UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url='https://chat.whatsapp.com/abcdefghijk123' WHERE slug='casa-utilidades'");
 f.sqlite.exec("INSERT INTO auto_ads(id,provider,product_hash,title,source_url,price_cents,reference_cents,groups_json,payload,created_at,expires_at) VALUES('a9','lomadee','h9','Frigideira','https://x.test/f',3000,6000,'[\"casa-utilidades\"]','Frigideira\nhttps://lmdee.link/deep/c?url=f','2026-12-18T13:55:00Z','2026-12-18T15:55:00Z')");
 const r=await telegramDispatch(f.env,now,t.fetcher,async()=>{},20,true,1);
 assert.equal(r.sent,1);assert.equal(t.calls.length,1);assert.match(t.calls[0].body.text,/Frigideira/);
 const r2=await telegramDispatch(f.env,new Date(now.getTime()+60000),t.fetcher,async()=>{},20,true,1);
 assert.equal(r2.sent,1);assert.match(t.calls[1].body.text,/Panela/);
});
test('envio automático espalhado: 1 por grupo em cada horário (8h, 11h, 14h, 17h, 20h); manual é extra',async()=>{
 const {SEND_SLOTS}=await import('../src/telegram.js');assert.equal(SEND_SLOTS.length,5);
 const f=fixture();f.sqlite.exec("UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url='https://chat.whatsapp.com/abcdefghijk123' WHERE slug='casa-utilidades'");
 f.sqlite.exec("INSERT INTO telegram_chats(chat_id,title,type,community_slug,enabled,seen_at,updated_at) VALUES('-10012345','Casa','supergroup','casa-utilidades',1,'x','x')");
 for(const [id,n] of [['c1','Panela'],['c2','Faca'],['c3','Escorredor'],['c4','Jarra']])f.sqlite.exec("INSERT INTO auto_ads(id,provider,product_hash,title,source_url,price_cents,reference_cents,groups_json,payload,created_at,expires_at) VALUES('"+id+"','lomadee','"+id+"','"+n+" Brinox','https://www.brinox.com.br/x/p',5000,9000,'[\"casa-utilidades\"]','x\nhttps://lmdee.link/"+id+"','2026-12-18T11:00:00Z','2026-12-19T02:00:00Z')");
 const t=fakeTelegram(),at=h=>new Date('2026-12-18T'+h+':00Z'),go=(h,force=false)=>telegramDispatch(f.env,at(h),t.fetcher,async()=>{},20,force,force?1:Infinity);
 assert.equal((await go('11:30')).sent,0); // 7h30 MS: before the 8h window
 assert.equal((await go('12:00')).sent,1);  // 8h MS
 assert.equal((await go('12:15')).sent,0);
 assert.equal((await go('13:30',true)).sent,1); // manual extra at 9h30 MS
 assert.equal((await go('14:45')).sent,0);  // 10h45: still the 8h window
 assert.equal((await go('15:00')).sent,1);  // 11h MS
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM telegram_sends WHERE manual=1').get().n,1);
});
