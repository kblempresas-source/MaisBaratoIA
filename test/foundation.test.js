import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {inviteUrl,inWindow,publicEligible,campaignKey} from '../src/domain.js';
import worker from '../src/worker.js';
function fixture(){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');
 for(const file of ['0001_foundation.sql','0002_presets.sql','0003_campaigns_rules.sql','0004_catalog.sql','0005_simulated_outbox.sql','0006_commercial.sql','0007_devices.sql'])sqlite.exec(readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8'));
 const prepare=sql=>({bind(...args){return {first:async()=>sqlite.prepare(sql).get(...args)??null,all:async()=>({results:sqlite.prepare(sql).all(...args)}),run:async()=>({meta:{changes:sqlite.prepare(sql).run(...args).changes}})};}});
 const DB={prepare,async batch(stmts){sqlite.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());sqlite.exec('COMMIT');return out;}catch(e){sqlite.exec('ROLLBACK');throw e;}}};
 const env={DB,APP_ENV:'dev',ACCESS_AUD:'test-aud',ADMIN_EMAILS:'admin@example.test'};
 const pending=[];const ctx={waitUntil:p=>pending.push(p)};
 const admin={...ctx,access:{aud:'test-aud',getIdentity:async()=>({email:'admin@example.test'})}};
 const call=(path,opts={},c=ctx)=>worker.fetch(new Request('https://example.test'+path,opts),env,c);
 const post=(path,values,c=admin,origin='https://example.test')=>call(path,{method:'POST',headers:{origin,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams(values)},c);
 return {sqlite,call,post,admin,pending,env};
}
test('18 comunidades, cinco provedores e seed idempotente',()=>{const f=fixture();assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM communities').get().n,18);assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM providers').get().n,5);f.sqlite.exec("UPDATE communities SET name='Editado' WHERE slug='tecnologia'");f.sqlite.exec(readFileSync(new URL('../migrations/0002_presets.sql',import.meta.url),'utf8'));assert.equal(f.sqlite.prepare("SELECT name FROM communities WHERE slug='tecnologia'").get().name,'Editado');assert.equal(f.sqlite.prepare("SELECT COUNT(*) n FROM communities WHERE status='active'").get().n,0);});
test('convites estritos e campanhas sem dados livres',()=>{assert.equal(inviteUrl('https://chat.whatsapp.com/abcdefghijk123'),'https://chat.whatsapp.com/abcdefghijk123');for(const bad of ['https://chat.whatsapp.com.evil.test/abcdefghijk123','http://chat.whatsapp.com/abcdefghijk123','https://evil.test@chat.whatsapp.com/abcdefghijk123','https://chat.whatsapp.com/abcdefghijk123?x=1','javascript:alert(1)'])assert.equal(inviteUrl(bad),null);assert.equal(campaignKey('teste@email.com'),'');});
test('janela em MS, virada de dia e pausa',()=>{const s={enabled:1,days_mask:1,start_minute:1320,end_minute:120};assert.equal(inWindow(s,new Date('2026-12-22T03:00:00Z')),true);assert.equal(inWindow(s,new Date('2026-12-22T05:00:00Z')),true);assert.equal(inWindow(s,new Date('2026-12-22T06:00:00Z')),false);assert.equal(inWindow({...s,enabled:0},new Date('2026-12-22T03:00:00Z')),false);});
test('landing sem grupo fictício, rota privada fail closed',async()=>{const f=fixture();const r=await f.call('/');assert.equal(r.status,200);assert.match(await r.text(),/preparando nossas comunidades/);assert.equal((await f.call('/admin')).status,403);assert.equal((await f.call('/admin',{headers:{'Cf-Access-Jwt-Assertion':'fake'}})).status,403);assert.equal((await f.call('/admin',{},f.admin)).status,200);await Promise.all(f.pending);});
test('grupo ativo, clique medido e pausa imediata',async()=>{const f=fixture();f.sqlite.exec("UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url='https://chat.whatsapp.com/abcdefghijk123' WHERE slug='tecnologia'");f.sqlite.exec("INSERT INTO campaigns(slug,name,source,medium) VALUES('teste','Teste','organic','social')");const r=await f.call('/?utm_campaign=teste');const body=await r.text();assert.match(body,/\/entrar\/tecnologia/);assert.doesNotMatch(body,/abcdefghijk123/);assert.doesNotMatch(body,/\/entrar\/gamer/);const j=await f.post('/entrar/tecnologia',{campaign:'teste'});assert.equal(j.status,303);assert.equal(j.headers.get('location'),'https://chat.whatsapp.com/abcdefghijk123');await Promise.all(f.pending);assert.equal(f.sqlite.prepare("SELECT count FROM analytics_daily WHERE event='community_click'").get().count,1);f.sqlite.exec("UPDATE communities SET status='paused' WHERE slug='tecnologia'");assert.equal((await f.post('/entrar/tecnologia',{})).status,404);});
test('CSRF, configurações e concorrência otimista',async()=>{const f=fixture();const body={version:'1',day:'0',start:'07:00',end:'22:00',interval_minutes:'15',monthly_budget_cents:'10000',enabled:'on'};assert.equal((await f.post('/admin/settings',body,f.admin,'https://evil.test')).status,400);assert.equal((await f.post('/admin/settings',body)).status,303);assert.equal((await f.post('/admin/settings',body)).status,409);assert.equal(f.sqlite.prepare('SELECT version FROM settings').get().version,2);assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM audit_log').get().n,1);});
test('ativação exige convite e dupla administração',async()=>{const f=fixture();const body={version:'1',name:'Tecnologia',kind:'segment',description:'Ofertas úteis de tecnologia',status:'active',invite_url:'https://chat.whatsapp.com/abcdefghijk123',sort_order:'1',min_score:'75',daily_limit:'3',interval_minutes:'60',cooldown_hours:'72'};assert.equal((await f.post('/admin/communities/tecnologia',body)).status,400);assert.equal((await f.post('/admin/communities/tecnologia',{...body,invite_verified:'on',admins_confirmed:'on'})).status,303);assert.equal(publicEligible(f.sqlite.prepare("SELECT * FROM communities WHERE slug='tecnologia'").get()),true);});

test('campanha real cadastrada, desconhecida não cria cardinalidade e pausa bloqueia atribuição',async()=>{const f=fixture();const input={version:'0',slug:'natal',name:'Campanha Natal',source:'organico',medium:'social',creative:'c1'};assert.equal((await f.post('/admin/campaigns/new',input)).status,303);assert.equal((await f.post('/admin/campaigns/new',input)).status,409);await f.call('/?utm_campaign=natal');await f.call('/?utm_campaign=unknown');await Promise.all(f.pending);assert.equal(f.sqlite.prepare("SELECT count FROM analytics_daily WHERE campaign='natal'").get().count,1);assert.equal(f.sqlite.prepare("SELECT count FROM analytics_daily WHERE campaign='unknown'").get(),undefined);assert.equal((await f.post('/admin/campaigns/natal',{version:'1',status:'paused'})).status,303);await f.call('/?utm_campaign=natal');await Promise.all(f.pending);assert.equal(f.sqlite.prepare("SELECT count FROM analytics_daily WHERE campaign='natal'").get().count,1);});
test('analytics em produção sem rate limiter não grava e não impede navegação',async()=>{const f=fixture();f.env.APP_ENV='production';assert.equal((await f.call('/')).status,200);await Promise.all(f.pending);assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM analytics_daily').get().n,0);});
test('regras por grupo e contagem manual persistem',async()=>{const f=fixture();const form={version:'1',name:'Tecnologia',kind:'segment',description:'Ofertas úteis de tecnologia',status:'draft',sort_order:'1',min_score:'75',daily_limit:'3',interval_minutes:'60',cooldown_hours:'72',category_include:'Celulares, acessórios',category_exclude:'Usados',provider:'shopee',group_day:'2',member_count:'50',member_count_at:'2026-12-16'};assert.equal((await f.post('/admin/communities/tecnologia',form)).status,303);const c=f.sqlite.prepare("SELECT * FROM communities WHERE slug='tecnologia'").get();assert.equal(c.days_mask,4);assert.equal(c.provider_filter,'shopee');assert.equal(c.member_count,50);assert.equal(c.category_exclude,'Usados');});

test('radar protegido, observações imutáveis, importação simulada e HTML seguro',async()=>{
 const f=fixture(),t=new Date().toISOString();
 const data={version:'0',provider:'shopee',external_id:'test-1',variant:'128GB',title:'<script>Teste</script>',category:'Eletrônicos',merchant:'Loja teste',condition:'new',source_ref:'fixture:test-1',observed_at:t,price_cents:'10000',shipping_cents:'0',available:'on',evidence_kind:'simulation',attested:'on'};
 assert.equal((await f.call('/admin/radar')).status,403);
 assert.equal((await f.post('/admin/radar/import',data)).status,303);
 assert.equal((await f.post('/admin/radar/import',data)).status,409);
 const r=await f.call('/admin/radar',{},f.admin);assert.equal(r.status,200);const body=await r.text();assert.match(body,/SIMULADO/);assert.doesNotMatch(body,/<script>/);assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM price_observations').get().n,1);
 assert.equal((await f.post('/admin/radar/import',{...data,variant:'256GB',evidence_kind:'manual_authorized'})).status,400);
});

import {enqueueSimulation,claimSimulation,finishSimulation,expireSimulation,cancelSimulation} from '../src/outbox.js';
function queueFixture(){
 const f=fixture(),now=new Date('2026-12-16T13:00:00Z');
 f.sqlite.exec("UPDATE settings SET enabled=1; UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url='https://chat.whatsapp.com/abcdefghijk123',category_include='Casa',min_score=60 WHERE slug='casa-utilidades'");
 f.sqlite.exec("INSERT INTO listings(id,provider,external_id,variant,title,category,merchant,condition) VALUES('listing','shopee','x','v','Teste','Casa','Loja','new')");
 const stmt=f.sqlite.prepare("INSERT INTO price_observations(id,listing_id,source_ref,observed_at,price_cents,shipping_cents,available,evidence_kind,rating,review_count,seller_rating,benefit_grade,feature_grade,benefit_evidence,feature_evidence) VALUES(?,'listing','fixture',?,?,0,1,'simulation',5,1000,5,25,10,'Teste','Teste')");
 ['2026-12-01','2026-12-08','2026-12-15','2026-12-16'].forEach((d,i)=>stmt.run('o'+i,d+'T12:00:00.000Z',i===3?7000:10000));
 return {...f,now};
}
test('fila simulada: deduplicação, lease exclusivo, confirmação sem efeito externo',async()=>{
 const f=queueFixture(),id=await enqueueSimulation(f.env.DB,'o3','casa-utilidades','dev',f.now);assert.ok(id);assert.equal(await enqueueSimulation(f.env.DB,'o3','casa-utilidades','dev',f.now),null);
 const job=await claimSimulation(f.env.DB,'dev',f.now);assert.equal(job.id,id);assert.match(job.payload,/NÃO ENVIAR/);assert.equal(await claimSimulation(f.env.DB,'dev',f.now),null);
 assert.equal(await finishSimulation(f.env.DB,{...job,lease_token:'incorrect'},'dev',f.now),false);
 assert.equal(await finishSimulation(f.env.DB,job,'dev',f.now),true);assert.equal(await finishSimulation(f.env.DB,job,'dev',f.now),false);
 assert.equal(f.sqlite.prepare('SELECT status FROM publication_jobs').get().status,'confirmed');assert.equal(f.sqlite.prepare("SELECT COUNT(*) n FROM publication_events WHERE action='confirmed_simulated'").get().n,1);
});
test('lease expirada torna estado incerto; produção desativada; sem reenvio',async()=>{
 const f=queueFixture();await assert.rejects(enqueueSimulation(f.env.DB,'o3','casa-utilidades','production',f.now));const id=await enqueueSimulation(f.env.DB,'o3','casa-utilidades','dev',f.now);const job=await claimSimulation(f.env.DB,'dev',f.now);
 const later=new Date(f.now.getTime()+180000);await expireSimulation(f.env.DB,later);
 assert.equal(f.sqlite.prepare('SELECT status FROM publication_jobs').get().status,'uncertain');assert.equal(await claimSimulation(f.env.DB,'dev',later),null);assert.equal(await finishSimulation(f.env.DB,job,'dev',later),false);assert.equal(await cancelSimulation(f.env.DB,id,'dev',later),true);
});
test('pausa ou alteração de comunidade cancela tarefa antes do claim',async()=>{
 const f=queueFixture();await enqueueSimulation(f.env.DB,'o3','casa-utilidades','dev',f.now);
 f.sqlite.exec("UPDATE communities SET status='paused',version=version+1 WHERE slug='casa-utilidades'");
 assert.equal(await claimSimulation(f.env.DB,'dev',f.now),null);assert.equal(f.sqlite.prepare('SELECT status FROM publication_jobs').get().status,'cancelled');
});

import {commercialData,reserveAI,settleAI,markAIUncertain} from '../src/commercial.js';
test('financeiro: aprovação, recebimento, reversão e deduplicação',async()=>{const f=fixture(),b={provider:'shopee',reference:'test-order',date:'2026-12-16',amount_cents:'1000',order_cents:'10000',source_ref:'fixture-report',attested:'on'};
assert.equal((await f.post('/admin/commercial/commission',{...b,state:'received'})).status,409);
assert.equal((await f.post('/admin/commercial/commission',{...b,state:'pending'})).status,303);
assert.equal((await f.post('/admin/commercial/commission',{...b,state:'approved'})).status,303);
assert.equal((await f.post('/admin/commercial/commission',{...b,state:'approved'})).status,409);
assert.equal((await f.post('/admin/commercial/commission',{...b,state:'received'})).status,303);
assert.equal((await f.post('/admin/commercial/expense',{reference:'energy-test',date:'2026-12-16',category:'energy',amount_cents:'200',note:'Fixture'})).status,303);
let d=await commercialData(f.env.DB);assert.equal(d.sums.approved,1000);assert.equal(d.sums.received,1000);assert.equal(d.net,800);assert.equal(d.sums.pending,0);
assert.equal((await f.post('/admin/commercial/commission',{...b,state:'reversed'})).status,303);d=await commercialData(f.env.DB);assert.equal(d.sums.approved,0);assert.equal(d.net,-200);assert.equal(d.sums.received,1000);});
test('política exige evidência e financeiro protegido',async()=>{const f=fixture();assert.equal((await f.call('/admin/commercial')).status,403);assert.equal((await f.call('/admin/commercial',{},f.admin)).status,200);assert.equal((await f.post('/admin/commercial/policy',{provider:'shopee',version:'1',catalog:'on'})).status,400);assert.equal((await f.post('/admin/commercial/policy',{provider:'shopee',version:'1',catalog:'on',verified_at:'2026-12-16',evidence:'fixture'})).status,303);});
test('reserva IA bloqueia concorrência, custo incerto e extrapolação',async()=>{const f=fixture(),now=new Date('2026-12-16T13:00:00Z');assert.equal(await reserveAI(f.env.DB,'a',30,now),false);f.sqlite.exec('UPDATE settings SET enabled=1,monthly_budget_cents=100');assert.equal(await reserveAI(f.env.DB,'a',60,now),true);assert.equal(await reserveAI(f.env.DB,'b',50,now),false);assert.equal(await markAIUncertain(f.env.DB,'a'),true);assert.equal(await reserveAI(f.env.DB,'b',50,now),false);assert.equal(await settleAI(f.env.DB,'a',20),true);assert.equal(await reserveAI(f.env.DB,'b',50,now),true);assert.equal(await settleAI(f.env.DB,'b',90),true);assert.equal(await reserveAI(f.env.DB,'c',1,now),false);});

import {createPairing,pairDevice,deviceState,deviceAPI} from '../src/devices.js';
test('pareamento de uso único, segredo não persistido, pausa e revogação',async()=>{const f=fixture(),p=await createPairing(f.env.DB,'PC teste','admin');assert.notEqual(f.sqlite.prepare('SELECT pair_hash FROM devices').get().pair_hash,p.code);const c=await pairDevice(f.env.DB,p.code);assert.ok(c.token);assert.equal(await pairDevice(f.env.DB,p.code),null);const send=(path,env=f.env)=>deviceAPI(new Request('https://example.test'+path,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+c.token},body:'{"version":"0.5.0"}'}),env,path);
assert.equal((await send('/api/devices/heartbeat')).status,200);assert.equal(await deviceState(f.env.DB,c.id,'paused','admin'),true);assert.equal((await send('/api/devices/claim')).status,409);assert.equal(await deviceState(f.env.DB,c.id,'revoked','admin'),true);assert.equal((await send('/api/devices/heartbeat')).status,401);assert.equal((await send('/api/devices/heartbeat',{...f.env,APP_ENV:'production'})).status,403);});
test('lease vinculada ao agente impede outro dispositivo e execução manual',async()=>{const f=queueFixture(),pair=await createPairing(f.env.DB,'PC teste','admin',f.now),d=await pairDevice(f.env.DB,pair.code,f.now);const p2=await createPairing(f.env.DB,'Outro PC','admin',f.now),d2=await pairDevice(f.env.DB,p2.code,f.now);await enqueueSimulation(f.env.DB,'o3','casa-utilidades','dev',f.now);const job=await claimSimulation(f.env.DB,'dev',f.now,d.id);assert.ok(job);assert.equal(await finishSimulation(f.env.DB,job,'dev',f.now,d2.id),false);assert.equal(await finishSimulation(f.env.DB,job,'dev',f.now),false);await deviceState(f.env.DB,d.id,'paused','admin');assert.equal(await finishSimulation(f.env.DB,job,'dev',f.now,d.id),false);});
