import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {inviteUrl,inWindow,publicEligible,campaignKey} from '../src/domain.js';
import worker from '../src/worker.js';
function fixture(){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');
 for(const file of ['0001_foundation.sql','0002_presets.sql','0003_campaigns_rules.sql','0004_catalog.sql','0005_simulated_outbox.sql','0006_commercial.sql','0007_devices.sql','0008_provider_intelligence.sql','0009_scheduler_retention.sql','0010_review_queue.sql','0011_commercial_priority.sql','0012_lomadee_api.sql','0013_lomadee_reconciliation.sql','0014_admin_sessions.sql','0015_site_settings.sql','0016_religious_community.sql','0017_category_provenance.sql','0018_hybrid_integrations.sql','0019_assisted_publication.sql','0020_offer_economics.sql','0021_external_price_checks.sql','0022_platform_promotions.sql','0023_magalu_batches.sql','0024_digital_community.sql','0025_hotmart_provider.sql','0026_hotmart_candidates.sql','0027_daily_supplier_coverage.sql','0028_auto_ads.sql','0029_magalu_auto.sql','0030_auto_ad_run_stats.sql','0031_telegram.sql','0032_community_telegram.sql','0033_telegram_family.sql','0034_aliexpress_provider.sql','0035_ad_results.sql','0036_daily_limit_five.sql','0037_telegram_manual.sql'])sqlite.exec(readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8'));
 const prepare=sql=>({bind(...args){return {first:async()=>sqlite.prepare(sql).get(...args)??null,all:async()=>({results:sqlite.prepare(sql).all(...args)}),run:async()=>({meta:{changes:sqlite.prepare(sql).run(...args).changes}})};}});
 const DB={prepare,async batch(stmts){sqlite.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());sqlite.exec('COMMIT');return out;}catch(e){sqlite.exec('ROLLBACK');throw e;}}};
 const env={DB,APP_ENV:'dev',AUTH_MODE:'access',ACCESS_AUD:'test-aud',ADMIN_EMAILS:'admin@example.test'};
 const pending=[];const ctx={waitUntil:p=>pending.push(p)};
 const admin={...ctx,access:{aud:'test-aud',getIdentity:async()=>({email:'admin@example.test'})}};
 const call=(path,opts={},c=ctx)=>worker.fetch(new Request('https://example.test'+path,opts),env,c);
 const post=(path,values,c=admin,origin='https://example.test')=>call(path,{method:'POST',headers:{origin,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams(values)},c);
 return {sqlite,call,post,admin,pending,env};
}
test('20 comunidades, seis provedores e seed idempotente',()=>{const f=fixture();assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM communities').get().n,20);assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM providers').get().n,7);f.sqlite.exec("UPDATE communities SET name='Editado' WHERE slug='tecnologia'");f.sqlite.exec(readFileSync(new URL('../migrations/0002_presets.sql',import.meta.url),'utf8'));assert.equal(f.sqlite.prepare("SELECT name FROM communities WHERE slug='tecnologia'").get().name,'Editado');assert.equal(f.sqlite.prepare("SELECT COUNT(*) n FROM communities WHERE status='active'").get().n,0);});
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
function queueFixture(approved=true){
 const f=fixture(),now=new Date('2026-12-16T13:00:00Z');
 f.sqlite.exec("UPDATE settings SET enabled=1; UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url='https://chat.whatsapp.com/abcdefghijk123',category_include='Casa',min_score=60 WHERE slug='casa-utilidades'");
 f.sqlite.exec("INSERT INTO listings(id,provider,external_id,variant,title,category,merchant,condition) VALUES('listing','shopee','x','v','Teste','Casa','Loja','new')");
 const stmt=f.sqlite.prepare("INSERT INTO price_observations(id,listing_id,source_ref,observed_at,price_cents,shipping_cents,available,evidence_kind,rating,review_count,seller_rating,benefit_grade,feature_grade,benefit_evidence,feature_evidence) VALUES(?,'listing','fixture',?,?,0,1,'simulation',5,1000,5,25,10,'Teste','Teste')");
 ['2026-12-01','2026-12-08','2026-12-15','2026-12-16'].forEach((d,i)=>stmt.run('o'+i,d+'T12:00:00.000Z',i===3?7000:10000));
 if(approved)f.sqlite.exec("INSERT INTO editorial_reviews(id,observation_id,group_slug,content,state) VALUES('r-test','o3','casa-utilidades','[SIMULAÇÃO — NÃO ENVIAR] Teste','approved')");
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

import {providerCapabilities,importBatch,normalizeLomadee,searchLomadee,verifiedHostUrl,requireHistoryPolicy} from '../src/providers.js';
import {evidenceDraft} from '../src/ai.js';
test('seis provedores, importação simulada e autorização de histórico',async()=>{const f=fixture(),now=new Date('2026-12-16T13:00:00Z');assert.equal(providerCapabilities().length,7);
for(const {id} of providerCapabilities().filter(p=>p.id!=='hotmart')){const item={provider:id,external_id:'a',variant:'v',title:'Teste produto',category:'Casa',merchant:'Loja',condition:'new',source_ref:'fixture:test',observed_at:now.toISOString(),price_cents:1000,shipping_cents:0,available:true};assert.deepEqual(await importBatch(f.env.DB,id,[item],{actor:'test',simulation:true,now}),{imported:1,duplicates:0});assert.deepEqual(await importBatch(f.env.DB,id,[item],{actor:'test',simulation:true,now}),{imported:0,duplicates:1});await assert.rejects(importBatch(f.env.DB,id,[item],{actor:'test',simulation:false,now}));}
assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM price_observations').get().n,6);await assert.rejects(requireHistoryPolicy(f.env.DB,'amazon'));});
test('Lomadee API oficial: preço em centavos, frete desconhecido e limite de resposta',async()=>{const now=new Date('2026-12-16T13:00:00Z'),data={data:[{organizationId:'org',id:'p',name:'Produto teste',available:true,options:[{id:'v',seller:'Loja',available:true,pricing:[{price:5098}],categories:['Casa']},{id:'ambiguous',seller:'Loja',available:true,pricing:[{price:10},{price:20}]}]}]};
const rows=normalizeLomadee(data,now);assert.equal(rows.length,1);assert.equal(rows[0].price_cents,5098);assert.equal(rows[0].shipping_cents,null);
const got=await searchLomadee('synthetic','casa',async(url,opts)=>{assert.equal(new URL(url).hostname,'api.lomadee.com.br');assert.equal(opts.redirect,'error');assert.equal(opts.headers['x-api-key'],'synthetic');return new Response(JSON.stringify(data));},now);assert.deepEqual(got,rows);});
test('links estritos e IA não pode eliminar ressalvas nem inventar fatos',()=>{assert.equal(verifiedHostUrl('https://example.test/p?tag=a','example.test'),'https://example.test/p?tag=a');assert.equal(verifiedHostUrl('https://example.test.evil.test/p','example.test'),null);
const row={o:{title:'Produto',price_cents:1000,shipping_cents:0,facts:'Fato',caveats:'Ressalva',coupon:''},analysis:{history:null}};assert.match(evidenceDraft(row,{order:['facts']}),/Ressalva/);assert.throws(()=>evidenceDraft(row,{order:['inventado']}));});
test('rotas de integração protegidas e desativadas por padrão',async()=>{const f=fixture();assert.equal((await f.call('/admin/integrations')).status,403);assert.equal((await f.call('/admin/integrations',{},f.admin)).status,200);assert.equal((await f.post('/admin/integrations/lomadee',{query:'casa'})).status,400);});

import {scheduledCycle,purgeExpiredCatalog} from '../src/scheduler.js';
test('scheduler sem credenciais, pausa e janela não gera coleta externa',async()=>{const f=fixture(),now=new Date('2026-12-16T13:00:00Z');let calls=0;const fetcher=async()=>{calls++;throw Error('unexpected');};
assert.equal((await scheduledCycle(f.env,now,fetcher)).state,'disabled');f.env.APP_ENV='production';assert.equal((await scheduledCycle(f.env,now,fetcher)).state,'disabled');f.env.COMMERCIAL_ENABLED='true';assert.equal((await scheduledCycle(f.env,now,fetcher)).state,'outside_window');assert.equal(calls,0);});
test('garimpo criado desativado e slot exclusivo',async()=>{const f=fixture(),now=new Date('2026-12-16T13:00:00Z');assert.equal((await f.post('/admin/hunt',{action:'create',provider:'lomadee',query:'ferramentas',interval_minutes:'60'})).status,303);assert.equal(f.sqlite.prepare('SELECT enabled FROM hunt_queries').get().enabled,0);f.sqlite.exec('UPDATE settings SET enabled=1');f.env.APP_ENV='production';f.env.COMMERCIAL_ENABLED='true';assert.equal((await scheduledCycle(f.env,now)).state,'done');assert.equal((await scheduledCycle(f.env,now)).state,'duplicate_slot');});
test('política de retenção remove apenas observações reais não autorizadas',async()=>{const f=queueFixture();f.sqlite.exec("INSERT INTO price_observations(id,listing_id,source_ref,observed_at,price_cents,shipping_cents,available,evidence_kind) VALUES('real-1','listing','fixture','2026-12-01T12:00:00.000Z',1000,0,1,'manual_authorized')");assert.equal(await purgeExpiredCatalog(f.env.DB,f.now),1);assert.equal(f.sqlite.prepare("SELECT COUNT(*) n FROM price_observations WHERE evidence_kind='simulation'").get().n,4);assert.equal(f.sqlite.prepare("SELECT COUNT(*) n FROM price_observations WHERE evidence_kind='manual_authorized'").get().n,0);});

import {launchReady,canonicalOrigin} from '../src/launch.js';
import {reviewData,saveReview} from '../src/review.js';
test('lançamento fechado até origem e privacidade, sitemap e favicon',async()=>{const f=fixture();f.env.APP_ENV='production';f.env.PUBLIC_LAUNCH='true';assert.equal(launchReady(f.env),false);assert.equal((await f.call('/sitemap.xml')).status,404);f.env.PUBLIC_ORIGIN='https://example.test';f.env.CONTROLLER_NAME='Empresa Teste';f.env.PRIVACY_CONTACT='privacy@example.test';assert.equal(launchReady(f.env),true);assert.equal(canonicalOrigin('https://evil.test/path'),null);assert.equal((await f.call('/sitemap.xml')).status,200);assert.match(await(await f.call('/')).text(),/rel="canonical"/);assert.equal((await f.call('/favicon.svg')).status,200);});
test('RBAC read não altera, operador não muda orçamento',async()=>{const f=fixture();f.env.READ_EMAILS='read@example.test';f.env.OPERATOR_EMAILS='operator@example.test';const access=email=>({...f.admin,access:{aud:'test-aud',getIdentity:async()=>({email})}});const read=access('read@example.test'),op=access('operator@example.test');assert.equal((await f.call('/admin',{},read)).status,200);assert.equal((await f.post('/admin/campaigns/new',{},read)).status,403);assert.equal((await f.post('/admin/settings',{},op)).status,403);assert.equal((await f.post('/admin/campaigns/new',{version:'0',slug:'op-campaign',name:'Campanha operador',source:'organic',medium:'social'},op)).status,303);});
test('editorial simulado exige evidência e não envia',async()=>{const f=queueFixture(false);const d=await reviewData(f.env.DB,'o3',f.now);assert.ok(d);const base={observation:'o3',community:'casa-utilidades',version:'0',state:'approved',content:d.draft};await assert.rejects(saveReview(f.env.DB,new URLSearchParams(base),'admin',f.now));assert.equal(await saveReview(f.env.DB,new URLSearchParams({...base,attested:'on'}),'admin',f.now),true);assert.match(f.sqlite.prepare('SELECT content FROM editorial_reviews').get().content,/SIMULAÇÃO/);assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM publication_jobs').get().n,0);});

import {queueApprovedSimulation} from '../src/outbox.js';
test('ciclo completo: revisão, fila, pareamento, claim e confirmação por API',async()=>{
 const f=queueFixture(false),db=f.env.DB,d=await reviewData(db,'o3',f.now);
 await assert.rejects(enqueueSimulation(db,'o3','casa-utilidades','dev',f.now));
 assert.equal(await saveReview(db,new URLSearchParams({observation:'o3',community:'casa-utilidades',version:'0',state:'approved',content:d.draft,attested:'on'}),'admin',f.now),true);
 assert.deepEqual(await queueApprovedSimulation(db,'dev',f.now),{queued:1,skipped:0});assert.deepEqual(await queueApprovedSimulation(db,'dev',f.now),{queued:0,skipped:0});
 const p=await createPairing(db,'PC teste','admin',f.now),device=await pairDevice(db,p.code,f.now);
 const send=(path,data)=>deviceAPI(new Request('https://example.test'+path,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+device.token},body:JSON.stringify(data)}),f.env,path,f.now);
 const heartbeat=await(await send('/api/devices/heartbeat',{version:'0.10.0'})).json();assert.equal(heartbeat.enabled,true);
 const {job}=await(await send('/api/devices/claim',{})).json();assert.ok(job);assert.equal(job.community_slug,'casa-utilidades');assert.equal(job.payload,f.sqlite.prepare('SELECT content FROM editorial_reviews').get().content);
 assert.equal((await send('/api/devices/finish',{id:job.id,lease_token:job.lease_token,result:'simulated'})).status,200);
 assert.equal(f.sqlite.prepare('SELECT status FROM publication_jobs').get().status,'confirmed');
 assert.equal((await send('/api/devices/finish',{id:job.id,lease_token:job.lease_token,result:'simulated'})).status,409);
});
test('revogação editorial cancela fila e impede confirmação após lease',async()=>{
 const f=queueFixture();await enqueueSimulation(f.env.DB,'o3','casa-utilidades','dev',f.now);f.sqlite.exec("UPDATE editorial_reviews SET state='rejected',version=version+1");
 assert.equal(await claimSimulation(f.env.DB,'dev',f.now),null);assert.equal(f.sqlite.prepare('SELECT status FROM publication_jobs').get().status,'cancelled');
 const b=queueFixture();await enqueueSimulation(b.env.DB,'o3','casa-utilidades','dev',b.now);const job=await claimSimulation(b.env.DB,'dev',b.now);
 b.sqlite.exec("UPDATE editorial_reviews SET state='rejected',version=version+1");assert.equal(await finishSimulation(b.env.DB,job,'dev',b.now),false);
 assert.equal((await queueApprovedSimulation(b.env.DB,'production',b.now)).queued,0);
});

import {importCommissionReport} from '../src/reports.js';
test('relatório padronizado: idempotência, conflito e permissão',async()=>{
 const f=fixture(),db=f.env.DB,rows=[{reference:'r1',date:'2026-12-16',state:'approved',amount_cents:100,order_cents:1000},{reference:'r1',date:'2026-12-16',state:'received',amount_cents:100,order_cents:1000}];
 await assert.rejects(importCommissionReport(db,'shopee',rows,'fixture-report','admin','production'));
 assert.deepEqual(await importCommissionReport(db,'shopee',rows,'fixture-report','admin','dev'),{imported:2,duplicates:0,conflicts:0});
 assert.deepEqual(await importCommissionReport(db,'shopee',rows,'fixture-report','admin','dev'),{imported:0,duplicates:2,conflicts:0});
 assert.deepEqual(await importCommissionReport(db,'shopee',[{...rows[0],amount_cents:200}],'fixture-report','admin','dev'),{imported:0,duplicates:0,conflicts:1});
 await assert.rejects(importCommissionReport(db,'shopee',[{...rows[0],reference:'new'},{}],'fixture-report','admin','dev'));
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM commission_events').get().n,2);
});
test('configuração inicial protegida, sem expor secrets',async()=>{const f=fixture();f.env.LOMADEE_API_KEY='synthetic-secret-value';assert.equal((await f.call('/admin/setup')).status,403);const r=await f.call('/admin/setup',{},f.admin);assert.equal(r.status,200);const body=await r.text();assert.match(body,/Configuração inicial/);assert.match(body,/Não implementado/);assert.doesNotMatch(body,/synthetic-secret-value/);});

import {commercialRanking,saveCommissionTerms,grossCommission} from '../src/priority.js';
test('priorização preserva qualidade, demanda e comissão com evidência',async()=>{
 const f=queueFixture(),db=f.env.DB,form={observation:'o3',version:'0',base_cents:'7000',rate_bps:'600',cap_cents:'300',expires_at:'2026-12-16T16:00:00Z',evidence:'Campanha sintética verificada',attested:'on'};
 let rows=await commercialRanking(db,f.now);assert.equal(rows[0].commercial.gross_cents,null);const score=rows[0].analysis.score;
 await assert.rejects(saveCommissionTerms(db,new URLSearchParams({...form,attested:''}),'admin',f.now));
 assert.equal(await saveCommissionTerms(db,new URLSearchParams(form),'admin',f.now),true);
 f.sqlite.exec("INSERT INTO demand_requests(id,title,category,max_cents) VALUES('wish','Teste','Casa',8000)");
 rows=await commercialRanking(db,f.now);assert.equal(rows[0].analysis.score,score);assert.equal(rows[0].commercial.gross_cents,300);assert.equal(rows[0].commercial.demand_matches,1);assert.equal(rows[0].commercial.ready,true);
 assert.equal((await commercialRanking(db,new Date('2026-12-16T16:01:00Z')))[0].commercial.gross_cents,null);assert.equal(grossCommission({base_cents:999,rate_bps:500,cap_cents:null}),49);
 assert.equal((await f.call('/admin/priority')).status,403);assert.equal((await f.call('/admin/priority',{},f.admin)).status,200);
});

import {generateLomadeeLink,syncLomadeeOrders,normalizeOrders,selectShortLink} from '../src/lomadee.js';
function lomadeeFixture(){
 const f=fixture(),now=new Date('2026-12-16T13:00:00Z');
 f.sqlite.exec("UPDATE settings SET enabled=1; UPDATE provider_policies SET catalog=1,history_allowed=1,retention_days=10,links=1,reports=1,channel_allowed=1,verified_at='2026-12-16',evidence='synthetic',affiliate_hosts='lmdee.link' WHERE provider='lomadee'; INSERT INTO listings(id,provider,external_id,variant,title,category,merchant,condition) VALUES('lom-list','lomadee','org:p','v','Teste','Casa','Loja','new'); INSERT INTO price_observations(id,listing_id,source_ref,observed_at,price_cents,shipping_cents,available,evidence_kind) VALUES('lom-o','lom-list','fixture','2026-12-16T12:00:00.000Z',1000,0,1,'manual_authorized')");
 f.sqlite.prepare("INSERT INTO offer_evidence(observation_id,kind,reference_cents,effective_cents,reference_url,current_url,reference_at,verified_at,valid_until,conditions,evidence,reviewer) VALUES('lom-o','comparison',1500,1000,'https://other.example/p','https://store.example/p',?,?,?,'Mesmas condições','Fixture comparável de preço','test')").run(now.toISOString(),now.toISOString(),new Date(now.getTime()+3600000).toISOString());
 Object.assign(f.env,{APP_ENV:'production',COMMERCIAL_ENABLED:'true',LOMADEE_LINKS_ENABLED:'true',LOMADEE_ORDERS_ENABLED:'true',LOMADEE_API_KEY:'synthetic-key',LOMADEE_CHANNEL_ID:'channel',LOMADEE_DESTINATION_HOSTS:'store.example',LOMADEE_APPROVED_ORGANIZATIONS:'org'});
 return {...f,now};
}
test('Lomadee link: canal exato, candidato, sem reenvio ou publicação',async()=>{
 const f=lomadeeFixture(),form=new URLSearchParams({observation:'lom-o',organization:'org',destination:'https://store.example/p',attested:'on'});let calls=0;
 const fake=async(url,opts)=>{calls++;assert.equal(new URL(url).hostname,'api.lomadee.com.br');assert.equal(opts.redirect,'error');if(url.endsWith('/channels'))return Response.json({data:[{id:'channel',active:true}]});assert.equal(opts.method,'POST');const b=JSON.parse(opts.body);assert.equal(b.organizationId,'org');assert.equal(b.type,'Custom');assert.ok(b.mdasc);return Response.json([{availableChannel:{id:'channel'},shortUrls:['https://lmdee.link/test']}]);};
 await assert.rejects(generateLomadeeLink({...f.env,LOMADEE_LINKS_ENABLED:'false'},form,'admin',f.now,fake));assert.equal(calls,0);
 f.sqlite.exec("UPDATE offer_evidence SET valid_until='2026-12-16T12:00:00Z' WHERE observation_id='lom-o'");await assert.rejects(generateLomadeeLink(f.env,form,'admin',f.now,fake),/economia objetiva/);assert.equal(calls,0);f.sqlite.exec("UPDATE offer_evidence SET valid_until='2026-12-16T14:00:00Z' WHERE observation_id='lom-o'");
 const r=await generateLomadeeLink(f.env,form,'admin',f.now,fake);assert.equal(r.state,'candidate');assert.equal(r.href,'https://lmdee.link/test');assert.equal((await generateLomadeeLink(f.env,form,'admin',f.now,fake)).state,'candidate');assert.equal(calls,2);assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM affiliate_links').get().n,0);
 assert.throws(()=>selectShortLink([{availableChannel:{id:'other'},shortUrls:['https://lmdee.link/test']}],'channel','lmdee.link'));
});
test('Lomadee pedido: snapshot idempotente, sem inferir recebimento',async()=>{
 const f=lomadeeFixture(),form=new URLSearchParams({from:'2026-12-01',to:'2026-12-16',page:'1'});
 const body={data:[{data:{id:'order1',organizationId:'org',status:'pending',commissionStatus:'pending',createdAt:'2026-12-15T13:00:00Z',value:1000,commission:50,customer:'do not persist'}}],meta:{page:1,totalPages:2}};
 const fake=async(url,opts)=>{assert.equal(new URL(url).pathname,'/affiliate/orders');assert.equal(new URL(url).searchParams.get('limit'),'30');assert.equal(opts.redirect,'error');return Response.json(body);};
 assert.deepEqual(await syncLomadeeOrders(f.env,form,'admin',f.now,fake),{count:1,totalPages:2,page:1});
 await syncLomadeeOrders(f.env,form,'admin',new Date(f.now.getTime()+61000),fake);
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM lomadee_order_snapshots').get().n,1);
 assert.equal(f.sqlite.prepare('SELECT unit FROM lomadee_order_snapshots').get().unit,'unknown');assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM commission_events').get().n,0);
 assert.throws(()=>normalizeOrders({...body,meta:{page:2,totalPages:2}},1));
 assert.equal((await f.call('/admin/lomadee')).status,403);assert.equal((await f.call('/admin/lomadee',{},f.admin)).status,200);
});
test('link incerto não repete POST após resposta ambígua',async()=>{const f=lomadeeFixture(),form=new URLSearchParams({observation:'lom-o',organization:'org',destination:'https://store.example/p',attested:'on'});let count=0;const fake=async(url)=>{count++;return url.endsWith('/channels')?Response.json({data:[{id:'channel',active:true}]}):Response.json([]);};await assert.rejects(generateLomadeeLink(f.env,form,'admin',f.now,fake));assert.equal((await generateLomadeeLink(f.env,form,'admin',f.now,fake)).state,'uncertain');assert.equal(count,2);});

import {cents,saveStatusRule,reconcileLomadee} from '../src/reconcile.js';
test('Lomadee: conciliação opt-in, regra exata por marca, valores e deduplicação',async()=>{
 const f=lomadeeFixture(),db=f.env.DB,form=new URLSearchParams({organization:'org',order_status:'ok',commission_status:'ok',target_state:'approved',unit:'brl',evidence:'Documentação sintética',attested:'on',version:'0'});
 f.sqlite.exec("INSERT INTO lomadee_order_snapshots(order_key,organization_id,order_status,commission_status,value_raw,commission_raw,unit,order_date,fetched_at) VALUES('org:o','org','ok','ok','100.20','5.01','brl','2026-12-15','2026-12-16T13:00:00.000Z')");
 await assert.rejects(reconcileLomadee(f.env,['org:o'],'admin',f.now));
 f.env.LOMADEE_RECONCILE_ENABLED='true';
 assert.equal((await reconcileLomadee(f.env,['org:o'],'admin',f.now)).skipped,1);
 await assert.rejects(saveStatusRule(db,new URLSearchParams({...Object.fromEntries(form),target_state:'received'}),'admin',f.now));
 assert.equal(await saveStatusRule(db,form,'admin',f.now),true);
 assert.equal((await reconcileLomadee(f.env,['org:o'],'admin',f.now)).imported,1);
 const row=f.sqlite.prepare('SELECT * FROM commission_events').get();assert.equal(row.amount_cents,501);assert.equal(row.order_cents,10020);assert.equal(row.state,'approved');assert.equal(row.occurred_at,'2026-12-16');
 assert.equal((await reconcileLomadee(f.env,['org:o'],'admin',f.now)).duplicates,1);
 f.sqlite.exec("UPDATE lomadee_order_snapshots SET commission_raw='6.00'");assert.equal((await reconcileLomadee(f.env,['org:o'],'admin',f.now)).conflicts,1);
 f.sqlite.exec("UPDATE lomadee_order_snapshots SET unit='unknown'");assert.equal((await reconcileLomadee(f.env,['org:o'],'admin',f.now)).skipped,1);
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM commission_events').get().n,1);assert.equal(cents('0.01','brl'),1);assert.throws(()=>cents('2.01','cents'));
});
test('Lomadee sync reconcilia somente regra habilitada, sem receber automaticamente',async()=>{
 const f=lomadeeFixture();Object.assign(f.env,{LOMADEE_RECONCILE_ENABLED:'true',LOMADEE_ORDER_UNIT:'cents'});
 await saveStatusRule(f.env.DB,new URLSearchParams({organization:'org',order_status:'ok',commission_status:'ok',target_state:'approved',unit:'cents',evidence:'Documentação sintética',attested:'on',version:'0'}),'admin',f.now);
 const fake=async()=>Response.json({data:[{data:{id:'o2',organizationId:'org',status:'ok',commissionStatus:'ok',createdAt:'2026-12-15T12:00:00Z',value:1000,commission:50}}],meta:{page:1,totalPages:1}});
 const r=await syncLomadeeOrders(f.env,new URLSearchParams({from:'2026-12-01',to:'2026-12-16',page:'1'}),'admin',f.now,fake);
 assert.equal(r.reconciliation.imported,1);assert.equal(f.sqlite.prepare('SELECT state FROM commission_events').get().state,'approved');
 assert.equal((await f.call('/admin/lomadee',{},f.admin)).status,200);
});

import {pipelineData,pipelineCycle,communityDraft} from '../src/pipeline.js';
test('pipeline: rascunho personalizado, aprovação humana preservada, fila idempotente',async()=>{
 const f=queueFixture(false),db=f.env.DB;
 f.sqlite.exec("UPDATE communities SET editorial_voice='direto' WHERE slug='casa-utilidades'");
 let p=await pipelineData(f.env,f.now);assert.equal(p.candidates.length,1);assert.match(p.candidates[0].text,/Oferta selecionada/);assert.match(p.candidates[0].text,/Link de afiliado/);
 assert.deepEqual(await pipelineCycle(f.env,'admin',f.now),{state:'done',drafts:1,queued:0,skipped:0});
 assert.equal(f.sqlite.prepare('SELECT state FROM editorial_reviews').get().state,'draft');
 assert.equal((await pipelineCycle(f.env,'admin',f.now)).drafts,0);
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM publication_jobs').get().n,0);
 const r=f.sqlite.prepare('SELECT * FROM editorial_reviews').get();
 assert.equal(await saveReview(db,new URLSearchParams({observation:'o3',community:'casa-utilidades',version:String(r.version),state:'approved',content:r.content,attested:'on'}),'admin',f.now),true);
 assert.equal((await pipelineCycle(f.env,'admin',f.now)).queued,1);assert.equal((await pipelineCycle(f.env,'admin',f.now)).queued,0);
 const job=await claimSimulation(db,'dev',f.now);assert.ok(job);assert.equal(job.payload,r.content);assert.equal(await finishSimulation(db,job,'dev',f.now),true);
 assert.equal((await f.call('/admin/pipeline')).status,403);assert.equal((await f.call('/admin/pipeline',{},f.admin)).status,200);
});
test('pipeline: bloqueia produção, janela fechada e não altera revisão rejeitada',async()=>{
 const f=queueFixture(false);await assert.rejects(pipelineCycle({...f.env,APP_ENV:'production'},'admin',f.now));
 f.sqlite.exec('UPDATE settings SET enabled=0');assert.equal((await pipelineCycle(f.env,'admin',f.now)).state,'outside_window');
 f.sqlite.exec('UPDATE settings SET enabled=1');await pipelineCycle(f.env,'admin',f.now);
 f.sqlite.exec("UPDATE editorial_reviews SET state='rejected',content='rejeitado manualmente'");await pipelineCycle(f.env,'admin',f.now);
 assert.equal(f.sqlite.prepare('SELECT content FROM editorial_reviews').get().content,'rejeitado manualmente');assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM publication_jobs').get().n,0);
});

test('CSP de convite restrita à landing, admin protegido e navegação sem referrer externo',async()=>{
 const f=fixture(),publicResponse=await f.call('/'),adminResponse=await f.call('/admin',{},f.admin);
 assert.match(publicResponse.headers.get('content-security-policy'),/form-action 'self' https:\/\/chat\.whatsapp\.com/);
 assert.doesNotMatch(adminResponse.headers.get('content-security-policy'),/chat\.whatsapp\.com/);
 assert.equal(publicResponse.headers.get('referrer-policy'),'same-origin');
 assert.match(await adminResponse.text(),/aria-label="Navegação administrativa"/);
 assert.equal((await f.call('/admin/settings',{method:'POST',headers:{origin:'https://example.test','sec-fetch-site':'cross-site','content-type':'application/x-www-form-urlencoded'},body:'version=1'},f.admin)).status,400);
});
test('identificadores reservados não criam registros inacessíveis',async()=>{
 const f=fixture();
 assert.equal((await f.post('/admin/campaigns/new',{version:'0',slug:'new',name:'Reservado',source:'organic',medium:'social'})).status,400);
 assert.equal((await f.post('/admin/communities/new',{version:'0',slug:'new',name:'Reservado',kind:'segment',description:'Grupo reservado',status:'draft',sort_order:'1',min_score:'75',daily_limit:'3',interval_minutes:'60',cooldown_hours:'72'})).status,400);
});
test('API rejeita credencial sem esquema Bearer e homolog obsoleto',async()=>{
 const f=fixture(),p=await createPairing(f.env.DB,'PC teste','admin'),d=await pairDevice(f.env.DB,p.code);
 const req=new Request('https://example.test/api/devices/heartbeat',{method:'POST',headers:{'content-type':'application/json',authorization:d.token},body:'{}'});
 assert.equal((await deviceAPI(req,f.env,'/api/devices/heartbeat')).status,401);
 assert.equal(await claimSimulation(f.env.DB,'homolog'),null);
});

test('login simples: senha, sessão protegida, logout, expiração e troca de senha',async()=>{
 const f=fixture();f.env.AUTH_MODE='password';f.env.ADMIN_PASSWORD='synthetic-password-123';
 const get=await f.call('/admin');assert.equal(get.status,303);assert.equal(get.headers.get('location'),'/admin/login');
 assert.equal((await f.call('/admin',{},f.admin)).status,303);
 assert.equal((await f.post('/admin/login',{username:'admin',password:'wrong'})).status,401);
 assert.equal((await f.post('/admin/login',{username:'admin',password:f.env.ADMIN_PASSWORD},f.admin,'https://evil.test')).status,400);
 const login=await f.post('/admin/login',{username:'admin',password:f.env.ADMIN_PASSWORD});assert.equal(login.status,303);
 const cookie=login.headers.get('set-cookie');assert.match(cookie,/__Host-mb_session=/);assert.match(cookie,/HttpOnly/);assert.match(cookie,/Secure/);assert.match(cookie,/SameSite=Strict/);
 const token=cookie.split(';')[0];assert.notEqual(f.sqlite.prepare('SELECT token_hash FROM admin_sessions').get().token_hash,token.split('=')[1]);
 assert.equal((await f.call('/admin',{headers:{cookie:token}})).status,200);
 const out=await f.call('/admin/logout',{method:'POST',headers:{cookie:token,origin:'https://example.test','content-type':'application/x-www-form-urlencoded'},body:''});assert.equal(out.status,303);assert.match(out.headers.get('set-cookie'),/Max-Age=0/);
 assert.equal((await f.call('/admin',{headers:{cookie:token}})).status,303);
 const next=(await f.post('/admin/login',{username:'admin',password:f.env.ADMIN_PASSWORD})).headers.get('set-cookie').split(';')[0];
 f.env.ADMIN_PASSWORD='different-password-123';assert.equal((await f.call('/admin',{headers:{cookie:next}})).status,303);
 f.env.ADMIN_PASSWORD='synthetic-password-123';f.sqlite.exec("UPDATE admin_sessions SET expires_at='2000-01-01T00:00:00.000Z'");assert.equal((await f.call('/admin',{headers:{cookie:next}})).status,303);
});
test('login produção exige secret e limitador, sem credencial padrão',async()=>{
 const f=fixture();Object.assign(f.env,{AUTH_MODE:'password',APP_ENV:'production'});const data={username:'admin',password:'synthetic-password-123'};
 assert.equal((await f.post('/admin/login',data)).status,503);f.env.ADMIN_PASSWORD=data.password;
 assert.equal((await f.post('/admin/login',data)).status,503);
 f.env.ANALYTICS_LIMIT={limit:async()=>({success:false})};
 const r=await f.call('/admin/login',{method:'POST',headers:{origin:'https://example.test','content-type':'application/x-www-form-urlencoded','CF-Connecting-IP':'192.0.2.1'},body:new URLSearchParams(data)});
 assert.equal(r.status,429);
});

test('configuração da landing sem redeploy: publicar, domínio, pausar e proteger edição',async()=>{
 const f=fixture();f.env.APP_ENV='production';
 const form={version:'0',public_origin:'https://maisbarato.example.test',controller_name:'Empresa teste',privacy_contact:'privacy@example.test',published:'on'};
 assert.equal((await f.post('/admin/setup/site',form,f.admin)).status,400);
 assert.equal((await f.post('/admin/setup/site',form,{})).status,403);
 f.sqlite.exec("UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url='https://chat.whatsapp.com/fixture-only-1234' WHERE slug='tecnologia'");
 assert.equal((await f.post('/admin/setup/site',form)).status,303);
 assert.match(await(await f.call('/')).text(),/entrar\/tecnologia/);
 assert.match(await(await f.call('/sitemap.xml')).text(),/maisbarato\.example\.test/);
 assert.match(await(await f.call('/privacidade')).text(),/privacy@example\.test/);
 assert.equal((await f.post('/admin/setup/site',form)).status,409);
 assert.equal((await f.post('/admin/setup/site',{...form,version:'1',public_origin:'https://novo.example.test',published:''})).status,303);
 assert.equal((await f.call('/sitemap.xml')).status,404);
 assert.equal((await f.post('/entrar/tecnologia',{})).status,404);
 assert.doesNotMatch(await(await f.call('/')).text(),/entrar\/tecnologia/);
});

test('landing tecnológica: comunidades sem vitrine, painel sem tema público',async()=>{const f=fixture(),r=await f.call('/'),s=await r.text();assert.match(s,/class="tech-landing"/);assert.doesNotMatch(s,/class="offer-scene"|Oferta fictícia/);assert.match(s,/id="comunidades"/);assert.match(s,/prefers-reduced-motion/);assert.doesNotMatch(await(await f.call('/admin',{},f.admin)).text(),/class="tech-landing"/);});

import {communityArt,categoryArt,photoUrl} from '../src/community-art.js';
test('identidade visual das 20 categorias preservada',async()=>{const f=fixture();const slugs=f.sqlite.prepare('SELECT slug FROM communities').all().map(x=>x.slug);assert.equal(Object.keys(communityArt).length,20);assert.equal(new Set(Object.values(communityArt).map(x=>x.id)).size,20);assert.equal(categoryArt('constructor'),null);for(const slug of slugs){assert.ok(categoryArt(slug));assert.match(photoUrl(categoryArt(slug)),/^https:\/\/images\.pexels\.com\/photos\//);}f.sqlite.exec("UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url='https://chat.whatsapp.com/fixture-only-1234' WHERE slug='tecnologia'");const r=await f.call('/'),html=await r.text();assert.doesNotMatch(html,/<div class="tech-strip">/);assert.match(html,/Escolha por interesse/);assert.match(html,/class="category-photo"/);assert.match(html,/11857024/);assert.match(html,/referrerpolicy="no-referrer"/);assert.match(r.headers.get('content-security-policy'),/img-src 'self' https:\/\/images\.pexels\.com/);assert.doesNotMatch((await f.call('/admin',{},f.admin)).headers.get('content-security-policy'),/pexels/);});

test('landing sem hero, introdução ou pesquisa, demais seções preservadas',async()=>{const f=fixture();const html=await(await f.call('/')).text();assert.doesNotMatch(html,/<div class="tech-eyebrow">|<div class="tech-trust">/);assert.doesNotMatch(html,/<div class="tech-strip">|Escolher minhas comunidades|Seu próximo achado|Escolha sua comunidade ideal|Busque uma categoria|<form class="search"/);assert.match(html,/id="comunidades"/);assert.match(html,/id="como-funciona"/);assert.match(html,/<div class="scroll-hint"><span>Deslize para ver mais<\/span>/);});

import {lomadeeOrganizations,requireLomadeeOrganization,complementaryBrand,channelMatch} from '../src/lomadee-scope.js';
test('Lomadee: lista explícita complementar, bloqueio por padrão e exclusão de marcas diretas',()=>{assert.equal(lomadeeOrganizations({}).size,0);assert.throws(()=>requireLomadeeOrganization({},'org:p','Loja'));const env={LOMADEE_APPROVED_ORGANIZATIONS:'org,other'};assert.equal(requireLomadeeOrganization(env,'org:p','Loja'),'org');assert.throws(()=>requireLomadeeOrganization(env,'unknown:p','Loja'));for(const name of ['Shopee','Mercado Livre','Amazon','Magazine Luiza','Magalu']){assert.throws(()=>requireLomadeeOrganization(env,'org:p',name));assert.equal(complementaryBrand({id:'org',name,network:{active:true}}),false);}assert.equal(complementaryBrand({id:'org',name:'Loja Complementar',network:{active:true}}),true);assert.equal(channelMatch({channels:[{id:'channel'},{availableChannel:{id:'channel'}}]},'channel').length,2);});
test('Lomadee: geração real bloqueada sem organização aprovada antes de chamadas',async()=>{const f=lomadeeFixture(),form=new URLSearchParams({observation:'lom-o',organization:'org',destination:'https://store.example/p',attested:'on'});let calls=0;await assert.rejects(generateLomadeeLink({...f.env,LOMADEE_APPROVED_ORGANIZATIONS:''},form,'admin',f.now,async()=>{calls++;throw Error('unexpected');}),/Confirme organização/);assert.equal(calls,0);});

import {gtinKey,comparisonFor,comparisonCurrent} from '../src/offer-comparison.js';
import {lomadeePhysical} from '../src/lomadee-product.js';
test('GTIN com dígito verificador e filtro conservador de serviços Lomadee',()=>{assert.equal(gtinKey('7894900011517'),'gtin:07894900011517');assert.equal(gtinKey('7894900011518'),null);assert.equal(gtinKey('0000000000000'),null);assert.equal(lomadeePhysical('Panela de pressão',['Casa','Cozinha']),true);for(const name of ['Cupom de 20% OFF','Assinatura mensal','Voucher de R$ 50','Serviço de instalação'])assert.equal(lomadeePhysical(name,['Casa']),false);assert.equal(lomadeePhysical('Oferta especial',['Não classificado']),false);assert.equal(normalizeLomadee({data:[{id:'s',organizationId:'org',available:true,name:'Serviço de instalação',options:[{id:'v',available:true,seller:'Loja',categories:['Casa'],pricing:[{price:5000}]}]}]}).length,0);});
test('comparação no rascunho: mesmo produto, sem frete, atualidade, uma oferta por loja',async()=>{const f=queueFixture(false),db=f.env.DB;f.sqlite.exec("INSERT INTO listings(id,provider,external_id,variant,title,category,merchant,condition) VALUES('other-list','amazon','other','v','Teste','Casa','Outra loja','new'); INSERT INTO equivalence_keys(listing_id,equivalence_key,evidence,verified_at,reviewer) SELECT listing_id,'model:exact','fixture','2026-12-16','test' FROM price_observations WHERE id='o3'; INSERT INTO equivalence_keys VALUES('other-list','model:exact','fixture','2026-12-16','test')");const o=f.sqlite.prepare("SELECT * FROM price_observations WHERE id='o3'").get();f.sqlite.prepare("INSERT INTO price_observations(id,listing_id,source_ref,observed_at,price_cents,shipping_cents,available,evidence_kind) VALUES('other-o','other-list','fixture',?,?,?,1,'simulation')").run(o.observed_at,12345,500);const d=await reviewData(db,'o3',f.now);assert.match(d.draft,/Comparação de preços/);assert.match(d.draft,/Amazon: R\$\s*123,45/);assert.equal(comparisonCurrent(d.draft,d.comparison),true);assert.equal(comparisonCurrent('sem comparação',d.comparison),false);await assert.rejects(saveReview(db,new URLSearchParams({observation:'o3',community:'casa-utilidades',version:'0',state:'approved',content:d.draft.replace(d.comparison.lines.join('\n'),''),attested:'on'}),'admin',f.now),/comparação/);f.sqlite.exec("UPDATE price_observations SET available=0 WHERE id='other-o'");assert.equal((await reviewData(db,'o3',f.now)).comparison.lines.length,0);});

import {productPrice,shippingNotice,affiliateNotice} from '../src/intelligence.js';
test('frete não interfere no ranking, histórico, elegibilidade nem mensagem',async()=>{const f=queueFixture(false),db=f.env.DB;const before=await reviewData(db,'o3',f.now);f.sqlite.exec("UPDATE price_observations SET shipping_cents=NULL");const after=await reviewData(db,'o3',f.now);assert.equal(after.analysis.score,before.analysis.score);assert.equal(after.analysis.confidence,before.analysis.confidence);assert.equal(after.analysis.eligible,true);assert.deepEqual(after.analysis.history,before.analysis.history);assert.equal(productPrice({price_cents:7000,shipping_cents:9999}),7000);assert.ok(after.draft.includes(shippingNotice));assert.ok(after.draft.includes(affiliateNotice));assert.doesNotMatch(after.draft,/Podemos receber comissão|Total com frete/);});

test('categoria religiosa: arte, legenda, configuração inicial e migração idempotente',async()=>{const f=fixture(),row=f.sqlite.prepare("SELECT * FROM communities WHERE slug='religioso'").get();assert.equal(row.name,'Fé & Espiritualidade');assert.equal(row.status,'draft');assert.equal(row.invite_url,null);assert.match(row.description,/Bíblias, livros devocionais/);assert.match(row.category_include,/Artigos religiosos/);assert.equal(categoryArt('religioso').id,4330070);assert.equal(lomadeePhysical('Bíblia de estudo',['Artigos religiosos']),true);assert.equal(lomadeePhysical('Assinatura de curso religioso',['Artigos religiosos']),false);f.sqlite.exec("UPDATE communities SET description='Descrição personalizada' WHERE slug='religioso'");f.sqlite.exec(readFileSync(new URL('../migrations/0016_religious_community.sql',import.meta.url),'utf8'));assert.equal(f.sqlite.prepare("SELECT description FROM communities WHERE slug='religioso'").get().description,'Descrição personalizada');f.sqlite.exec("UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url='https://chat.whatsapp.com/fixture-only-1234' WHERE slug='religioso'");const html=await(await f.call('/')).text();assert.match(html,/Fé &amp; Espiritualidade/);assert.match(html,/4330070/);});

import {lomadeePriceUnits,lomadeePriceCents} from '../src/lomadee-scope.js';
test('Lomadee: reais confirmados por organização, conversão exata e classificação quando categoria ausente',()=>{const units=lomadeePriceUnits({LOMADEE_PRICE_UNITS:'{"brinox":"brl","other":"cents"}'});assert.equal(lomadeePriceCents(421.04,'brl'),42104);assert.equal(lomadeePriceCents(421.04,'cents'),null);assert.equal(lomadeePriceCents(421,'brl'),42100);assert.equal(lomadeePriceCents(421,'cents'),421);assert.equal(lomadeePriceCents(421.043,'brl'),null);assert.equal(lomadeePriceCents(421.04,undefined),null);const product={id:'p',organizationId:'brinox',name:'Panela',available:true,options:[{id:'v',seller:'Brinox',available:true,pricing:[{price:421.04,listPrice:421.04}],categories:['Casa']}]};assert.equal(normalizeLomadee({data:[product]},new Date(),units)[0].price_cents,42104);assert.equal(normalizeLomadee({data:[{...product,organizationId:'unknown'}]},new Date(),units).length,0);assert.equal(normalizeLomadee({data:[{...product,options:[{...product.options[0],categories:[]}]}]},new Date(),units)[0].category,'Casa');assert.equal(normalizeLomadee({data:[{...product,options:[{...product.options[0],categories:['   ']}]}]},new Date(),units)[0].category_source,'title_rule');assert.throws(()=>lomadeePriceUnits({LOMADEE_PRICE_UNITS:'{"org":"guess"}'}));});

import {classifyLomadee} from '../src/lomadee-product.js';
test('categoria ausente: classifica por termos concretos, bloqueia serviços e ambiguidade',()=>{for(const [name,segment] of [['Jogo de Panelas Brinox','casa-utilidades'],['Boneca articulada','mundo-infantil'],['Bíblia de estudo','religioso'],['Tênis infantil','mundo-infantil'],['Pneu aro 15','automotivo'],['Halter de 5 kg','esporte-fitness']])assert.equal(classifyLomadee(name)?.segment,segment);for(const name of ['Cupom de 20% em panelas','Assinatura mensal de brinquedos','Desconto genérico','Produto especial','Panela e smartphone'])assert.equal(classifyLomadee(name),null);assert.equal(classifyLomadee('Panela',[]).category_original,'');assert.equal(classifyLomadee('Panela',['Cozinha']).category_original,'Cozinha');});

test('cupom singular e plural não vira produto físico',()=>{for(const s of ['Cupom para panela','Cupons para panelas'])assert.equal(classifyLomadee(s),null);});

test('central híbrida expõe as 12 marcas e captura assistida com origem',async()=>{
 const f=fixture();const page=await f.call('/admin/integrations',{},f.admin);assert.equal(page.status,200);assert.match(await page.text(),/Marcas Lomadee \(12\)/);
 const form={provider:'mercado-livre',external_id:'MLB123',variant:'azul',title:'Produto teste',category:'Casa',merchant:'Loja',condition:'new',source_url:'https://www.mercadolivre.com.br/p/MLB123',price_brl:'99,90',available:'on',attested:'on'};
 assert.equal((await f.post('/admin/integrations/assisted',form)).status,200);
 const row=f.sqlite.prepare('SELECT price_cents,source_ref,evidence_kind FROM price_observations').get();assert.equal(row.price_cents,9990);assert.match(row.source_ref,/portal_assistido/);assert.equal(row.evidence_kind,'simulation');
 f.env.APP_ENV='production';assert.notEqual((await f.post('/admin/integrations/assisted',form)).status,200);assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM price_observations').get().n,1);
});

import {enqueueAssisted,assistedAction} from '../src/assisted-publication.js';
import {analyze as analyzeOffer,draftText as draftOffer} from '../src/intelligence.js';
import {economyLine,saveOfferEvidence} from '../src/offer-economics.js';
test('produto comum, nota subjetiva e preço riscado não constituem oferta real',()=>{
 const now=new Date('2026-12-17T15:00:00Z'),o={id:'real',evidence_kind:'manual_authorized',available:1,price_cents:9990,list_price_cents:19990,observed_at:now.toISOString(),benefit_grade:25,benefit_evidence:'Avaliação subjetiva de custo benefício'};
 const a=analyzeOffer(o,[],now);assert.equal(a.eligible,false);assert.equal(a.score,0);assert.equal(a.catalogSignal.saving_cents,10000);assert.doesNotMatch(draftOffer(o,a),/Economia verificada/);
 const b=analyzeOffer(o,[],now,{offers:[{id:'real',price_cents:9990},{id:'other',price_cents:12990}]});assert.equal(b.eligible,true);assert.equal(b.economics.best.saving_cents,3000);assert.match(draftOffer({...o,title:'Panela'},b),/Economia verificada/);
 assert.equal(analyzeOffer(o,[],now,{offers:[{id:'other',price_cents:9000},{id:'expensive',price_cents:19990}]}).eligible,false);
 assert.equal(analyzeOffer(o,[],now,{offers:[{id:'other',price_cents:10000}]}).eligible,false);
 assert.equal(analyzeOffer({...o,available:0},[],now,{offers:[{id:'other',price_cents:12990}]}).eligible,false);
});
test('fila assistida exige gates, revisão e link; entrega declarada não é confirmação automática',async()=>{
 const f=fixture(),db=f.env.DB,now=new Date('2026-12-17T15:00:00Z'),env={...f.env,APP_ENV:'production',COMMERCIAL_ENABLED:'true',ASSISTED_PUBLICATION_ENABLED:'true'};
 f.sqlite.exec("UPDATE settings SET enabled=1,days_mask=127,start_minute=0,end_minute=1439; UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url='https://chat.whatsapp.com/abcdefghijk123',category_include='Casa',min_score=75 WHERE slug='casa-utilidades'; UPDATE provider_policies SET catalog=1,links=1,channel_allowed=1,history_allowed=1,retention_days=365,verified_at='2026-12-17',evidence='fixture',affiliate_hosts='example.test' WHERE provider='shopee'; INSERT INTO listings(id,provider,external_id,variant,title,category,merchant,condition) VALUES('real-listing','shopee','x','v','Panela','Casa','Loja','new')");
 f.sqlite.prepare("INSERT INTO price_observations(id,listing_id,source_ref,observed_at,price_cents,available,evidence_kind,benefit_grade,benefit_evidence) VALUES('real-o','real-listing','fixture',?,9990,1,'manual_authorized',20,'Comparação documentada de mesma variante')").run(now.toISOString());
 const verifiedForm=new URLSearchParams({observation:'real-o',kind:'comparison',reference_cents:'12990',effective_cents:'9990',current_url:'https://example.test/product',reference_url:'https://other.example.test/product',reference_at:now.toISOString(),conditions:'Mesma variante e preço à vista',evidence:'Fixture: preço da segunda loja equivalente',attested:'on'});
 await assert.rejects(saveOfferEvidence(db,new URLSearchParams({...Object.fromEntries(verifiedForm),reference_url:'https://example.test/other'}),'admin',now));
 assert.equal(await saveOfferEvidence(db,verifiedForm,'admin',now),true);
 const economy=economyLine((await reviewData(db,'real-o',now)).analysis);
 const payload='Panela\\nPreço do produto: R$ 99,90\\nFrete calculado pela loja conforme seu CEP.\\nPreço, estoque e condições podem mudar.\\nPublicidade · Link de afiliado.\\nhttps://example.test/link'.replaceAll('\\n','\n')+'\n'+economy;
 f.sqlite.prepare("INSERT INTO affiliate_links(observation_id,url,verified_at,source_ref,reviewer) VALUES('real-o','https://example.test/link',?,'fixture','admin')").run(now.toISOString());
 f.sqlite.prepare("INSERT INTO editorial_reviews(id,observation_id,group_slug,content,state) VALUES('review-real','real-o','casa-utilidades',?,'approved')").run(payload);
 const form=new URLSearchParams({observation:'real-o',community:'casa-utilidades',attested:'on'});
 await assert.rejects(enqueueAssisted({...env,ASSISTED_PUBLICATION_ENABLED:'false'},form,'admin',now));
 const id=await enqueueAssisted(env,form,'admin',now);assert.ok(id);assert.equal(await enqueueAssisted(env,form,'admin',now),null);
 const task=new URLSearchParams({id,attested:'on',receipt_ref:'Fixture de conferência humana'});
 await assert.rejects(assistedAction(env,'confirm',task,'admin',now));
 const handoff=await assistedAction(env,'handoff',task,'admin',now);assert.equal(handoff.payload,payload);
 assert.equal(f.sqlite.prepare('SELECT status FROM assisted_publications').get().status,'handed_off');
 await assert.rejects(assistedAction(env,'handoff',task,'admin',now));
 await assert.rejects(assistedAction(env,'confirm',task,'another',now));
 assert.equal((await assistedAction(env,'confirm',task,'admin',now)).ok,true);
 assert.equal(f.sqlite.prepare('SELECT status FROM assisted_publications').get().status,'confirmed');
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM publication_jobs').get().n,0);
});

import {mercadoLivreOffer} from '../src/mercado-livre.js';
test('Mercado Livre: captura individual, confirmação de elegibilidade e nenhuma ativação de fila',async()=>{
 const f=fixture();assert.equal((await f.call('/admin/mercado-livre')).status,403);
 const page=await f.call('/admin/mercado-livre',{},f.admin);assert.equal(page.status,200);assert.match(await page.text(),/Capturar produto elegível/);
 const data={provider:'shopee',external_id:'MLB123',variant:'azul',title:'Panela de pressão 3L',category:'',merchant:'Loja',condition:'new',source_url:'https://www.mercadolivre.com.br/p/MLB123',price_brl:'99,90',available:'on',attested:'on',affiliate_eligible:'on'};
 assert.equal(mercadoLivreOffer(new URLSearchParams(data)).provider,'mercado-livre');
 assert.throws(()=>mercadoLivreOffer(new URLSearchParams({...data,source_url:'https://www.mercadolivre.com.br/ofertas'})));
 assert.throws(()=>mercadoLivreOffer(new URLSearchParams({...data,affiliate_eligible:''})));
 assert.throws(()=>mercadoLivreOffer(new URLSearchParams({...data,condition:'used'})));
 assert.equal((await f.post('/admin/integrations/meli-capture',data)).status,303);
 assert.equal(f.sqlite.prepare('SELECT provider FROM listings').get().provider,'mercado-livre');
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM assisted_publications').get().n,0);
 f.env.APP_ENV='production';assert.notEqual((await f.post('/admin/integrations/meli-capture',data)).status,303);
});

import {saveExternalCheck,externalChecks,researchQueries} from '../src/external-research.js';
test('investigação externa guarda referências negativas, revoga elegibilidade e expira',async()=>{
 const f=lomadeeFixture(),db=f.env.DB,now=f.now;
 const o=f.sqlite.prepare("SELECT * FROM price_observations WHERE id='lom-o'").get();
 const input=new URLSearchParams({observation:'lom-o',seller:'Outra loja',source_url:'https://other.example/produto',price_cents:'900',conditions:'Mesmo produto novo e pagamento à vista',evidence:'Fixture de conferência da variante e estoque',attested:'on'});
 assert.equal((await reviewData(db,'lom-o',now)).analysis.eligible,true);
 await saveExternalCheck(db,input,'admin',now);assert.equal((await externalChecks(db,o,now)).length,1);
 assert.equal((await reviewData(db,'lom-o',now)).analysis.economics.reason,'cheaper_equivalent');
 assert.equal((await reviewData(db,'lom-o',now)).analysis.eligible,false);
 await assert.rejects(saveExternalCheck(db,new URLSearchParams({...Object.fromEntries(input),seller:'Loja'}),'admin',now));
 assert.equal((await externalChecks(db,o,new Date(now.getTime()+6*3600000))).length,0);
 assert.equal(researchQueries({title:'Panela',category_original:''}).length,3);
});

import {magaluOffer,magaluStore,magaluProductUrl,magaluLinkForObservation} from '../src/magalu.js';
import {savePlatformPromotion} from '../src/offer-economics.js';
test('Magalu: somente produto da loja informada, código consistente e sem ativação',async()=>{
 const f=fixture();assert.equal((await f.call('/admin/magalu')).status,403);const page=await f.call('/admin/magalu',{},f.admin);assert.equal(page.status,200);assert.match(await page.text(),/magazinein_1589922/);
 const data={provider:'shopee',external_id:'12345',variant:'azul',title:'Panela de pressão 3L',category:'',merchant:'Loja',condition:'new',source_url:magaluStore+'panela/p/12345/ud/pan/',price_brl:'99,90',available:'on',attested:'on',affiliate_eligible:'on'};
 assert.equal(magaluOffer(new URLSearchParams(data)).provider,'magalu');assert.equal(magaluProductUrl(magaluStore),null);assert.throws(()=>magaluOffer(new URLSearchParams({...data,external_id:'54321'})));assert.throws(()=>magaluOffer(new URLSearchParams({...data,source_url:'https://www.magazinevoce.com.br/magazineoutra/panela/p/12345/'})));
 assert.equal((await f.post('/admin/integrations/magalu-capture',data)).status,303);assert.equal(f.sqlite.prepare('SELECT provider FROM listings').get().provider,'magalu');f.env.APP_ENV='production';assert.notEqual((await f.post('/admin/integrations/magalu-capture',data)).status,303);
});
test('promoção explícita permite via rápida sem histórico mas não supera concorrente menor',async()=>{
 const f=lomadeeFixture(),db=f.env.DB,now=f.now;f.sqlite.exec("DELETE FROM offer_evidence WHERE observation_id='lom-o'");
 const input=new URLSearchParams({observation:'lom-o',reference_cents:'1500',effective_cents:'1000',source_url:'https://store.example/p',label:'Promoção oficial',conditions:'Pagamento à vista',evidence:'Fixture de promoção explícita e estoque',attested:'on'});
 await assert.rejects(savePlatformPromotion(db,new URLSearchParams({...Object.fromEntries(input),label:'Preço normal'}),'admin',now));
 await savePlatformPromotion(db,input,'admin',now);const d=await reviewData(db,'lom-o',now);assert.equal(d.analysis.eligible,true);assert.equal(d.analysis.economics.best.kind,'platform_promotion');assert.match(d.draft,/Promoção informada pela loja/);assert.doesNotMatch(d.draft,/Economia verificada/);
 await saveExternalCheck(db,new URLSearchParams({observation:'lom-o',seller:'Outra loja',source_url:'https://other.example/p',price_cents:'900',conditions:'Mesmo produto novo e pagamento à vista',evidence:'Fixture de conferência de estoque e variante',attested:'on'}),'admin',now);assert.equal((await reviewData(db,'lom-o',now)).analysis.eligible,false);
});

test('Magalu OneLink preserva URL original, exige destino equivalente e rejeita domínios falsos',()=>{
 const link='https://magazineluiza.onelink.me/589508454/abc12345', dest='https://www.magazineluiza.com.br/panela/p/12345/ud/pan/';
 assert.equal(magaluLinkForObservation(link,dest,'12345'),link);
 assert.equal(magaluLinkForObservation(link,dest,'12346'),null);
 assert.equal(magaluLinkForObservation(link,null,'12345'),null);
 assert.equal(magaluLinkForObservation(link.replace('onelink.me','onelink.me.example.test'),dest,'12345'),null);
 assert.equal(magaluLinkForObservation(link+'?x=1',dest,'12345'),null);
});

import {parseMagaluCodes,resolvedMagalu,normalizeMagaluBatch,generateMagaluBatch,confirmMagaluCandidate,findMagaluCodes,magaluCommercialPrice} from '../src/magalu-batch.js';
test('Magalu lote: códigos oficiais, alias e promotor exatos, sem preço presumido',()=>{
 const codes=parseMagaluCodes('12345, 12345; https://www.magazineluiza.com.br/panela/p/67890/ud/pan/');
 assert.deepEqual(codes,['12345','67890']);assert.throws(()=>parseMagaluCodes('https://example.test/p/12345'));
 const account=resolvedMagalu({status:'success',store_name:'in_1589922',input_name:'magazinein_1589922',promoter_id:'123'});
 assert.throws(()=>resolvedMagalu({status:'success',store_name:'outra',promoter_id:'123'}));
 const item={navigation_id:'12345',promoter_id:'123',canonical_product_url:'https://www.magazineluiza.com.br/panela/p/12345/ud/pan/',affiliate_url:'https://magazineluiza.onelink.me/589508454/abc12345',price:999};
 const body={store_name:'in_1589922',promoter_id:'123',links:[item]};
 assert.deepEqual(normalizeMagaluBatch(body,['12345'],account,'magazineluiza.onelink.me').get('12345'),{href:item.affiliate_url,dest:item.canonical_product_url});
 assert.throws(()=>normalizeMagaluBatch({...body,promoter_id:'outro'},['12345'],account,'magazineluiza.onelink.me'));
 assert.throws(()=>normalizeMagaluBatch({...body,links:[{...item,navigation_id:'67890'}]},['12345'],account,'magazineluiza.onelink.me'));
});
test('Magalu lote: elegibilidade, trava de repetição, confirmação e fila desligada',async()=>{
 const f=fixture(),db=f.env.DB,now=new Date('2026-12-17T15:00:00Z');
 const env={...f.env,APP_ENV:'production',COMMERCIAL_ENABLED:'true',MAGALU_LINKS_ENABLED:'true'};
 f.sqlite.exec("UPDATE settings SET enabled=1,days_mask=127,start_minute=0,end_minute=1439; UPDATE provider_policies SET catalog=1,links=1,channel_allowed=1,history_allowed=1,retention_days=365,verified_at='2026-12-17',evidence='fixture',affiliate_hosts='magazineluiza.onelink.me' WHERE provider='magalu'; INSERT INTO listings(id,provider,external_id,variant,title,category,merchant,condition) VALUES('mag-list','magalu','12345','v','Panela','Casa','Magalu','new')");
 f.sqlite.prepare("INSERT INTO price_observations(id,listing_id,source_ref,observed_at,price_cents,available,evidence_kind) VALUES('mag-o','mag-list','fixture',?,1000,1,'manual_authorized')").run(now.toISOString());
 let calls=0;const dest='https://www.magazineluiza.com.br/panela/p/12345/ud/pan/',href='https://magazineluiza.onelink.me/589508454/abc12345';
 const fake=async(url,opts)=>{calls++;assert.equal(new URL(url).hostname,'ia.magalu.com.br');return url.includes('resolve-store')?Response.json({status:'success',store_name:'in_1589922',promoter_id:'123'}):Response.json({store_name:'in_1589922',promoter_id:'123',links:[{navigation_id:'12345',promoter_id:'123',canonical_product_url:dest,affiliate_url:href,current_price:10,original_price:15,discount_pct:33.3}]});};
 await assert.rejects(generateMagaluBatch(env,['mag-o'],'admin',now,fake));assert.equal(calls,0);
 assert.equal((await findMagaluCodes(db,'12345 98765',now))[0].status,'observed');
 await savePlatformPromotion(db,new URLSearchParams({observation:'mag-o',reference_cents:'1500',effective_cents:'1000',source_url:dest,label:'Promoção oficial',conditions:'Pagamento à vista',evidence:'Fixture de promoção explícita e estoque',attested:'on'}),'admin',now);
 assert.deepEqual(await generateMagaluBatch(env,['mag-o'],'admin',now,fake),{created:1,existing:0});assert.equal(calls,2);
 assert.deepEqual(await generateMagaluBatch(env,['mag-o'],'admin',now,fake),{created:0,existing:1});assert.equal(calls,2);
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM affiliate_links').get().n,0);
 await confirmMagaluCandidate(env,'mag-o','admin',now);
 assert.equal(f.sqlite.prepare('SELECT url FROM affiliate_links').get().url,href);
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM assisted_publications').get().n,0);
});

import {parseMagaluPromotions,importMagaluPromotions} from '../src/magalu-intake.js';
test('Magalu entrada promocional: valores BRL explícitos, promoção e produto, sem aprovação por preço normal',async()=>{
 const f=fixture(),db=f.env.DB,now=new Date('2026-12-17T15:00:00Z');
 const url='https://www.magazineluiza.com.br/panela/p/12345/ud/pan/';
 const line=[url,'Panela 3L','azul','Magalu','Casa','99,90','129,90','Oferta oficial','Pagamento à vista'].join('\t');
 const source='Seleção oficial conferida em 17/12/2026';
 const rows=parseMagaluPromotions(line,source,now);assert.equal(rows[0].price,9990);assert.equal(rows[0].ref,12990);
 assert.throws(()=>parseMagaluPromotions(line+'\n'+line,source,now));
 assert.throws(()=>parseMagaluPromotions(line.replace('129,90','99,90'),source,now));
 assert.throws(()=>parseMagaluPromotions(line.replace('Oferta oficial','Preço normal'),source,now));
 const form=new URLSearchParams({rows:line,source_ref:source,attested:'on'});
 await assert.rejects(importMagaluPromotions(f.env,form,'admin',now));
 const env={...f.env,APP_ENV:'production',COMMERCIAL_ENABLED:'true',MAGALU_CATALOG_ENABLED:'true'};
 f.sqlite.exec("UPDATE provider_policies SET catalog=1,history_allowed=1,retention_days=365,verified_at='2026-12-17',evidence='fixture' WHERE provider='magalu'");
 const result=await importMagaluPromotions(env,form,'admin',now);assert.equal(result[0].state,'eligible');
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM affiliate_links').get().n,0);
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM assisted_publications').get().n,0);
 assert.equal((await importMagaluPromotions(env,form,'admin',now))[0].state,'duplicate');
});

test('Cursos & Produtos Digitais: preset em rascunho, arte e convite preservado',async()=>{
 const f=fixture(),slug='cursos-produtos-digitais',row=f.sqlite.prepare('SELECT * FROM communities WHERE slug=?').get(slug);
 assert.equal(row.name,'Cursos & Produtos Digitais');assert.equal(row.kind,'segment');assert.equal(row.status,'draft');assert.equal(row.invite_url,null);assert.equal(row.admins_confirmed,0);
 assert.match(row.category_include,/Produtos digitais/);assert.match(row.group_rules,/promessas de renda fácil/);assert.equal(categoryArt(slug).id,9159665);
 assert.doesNotMatch(await(await f.call('/')).text(),/entrar\/cursos-produtos-digitais/);
 assert.match(await(await f.call('/admin',{},f.admin)).text(),/Cursos &amp; Produtos Digitais/);
 f.sqlite.prepare("UPDATE communities SET description='Descrição personalizada' WHERE slug=?").run(slug);
 f.sqlite.exec(readFileSync(new URL('../migrations/0024_digital_community.sql',import.meta.url),'utf8'));
 assert.equal(f.sqlite.prepare('SELECT description FROM communities WHERE slug=?').get(slug).description,'Descrição personalizada');
 f.sqlite.prepare("UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url='https://chat.whatsapp.com/fixture-only-1234' WHERE slug=?").run(slug);
 const html=await(await f.call('/')).text();assert.match(html,/Cursos &amp; Produtos Digitais/);assert.match(html,/9159665/);
});

test('Hotmart: cadastro, política inativa e módulo físico bloqueado',async()=>{
 const f=fixture();const p=f.sqlite.prepare("SELECT * FROM providers WHERE slug='hotmart'").get();assert.equal(p.name,'Hotmart');assert.equal(p.status,'review');
 const policy=f.sqlite.prepare("SELECT * FROM provider_policies WHERE provider='hotmart'").get();assert.equal(policy.catalog,0);assert.equal(policy.links,0);assert.equal(policy.channel_allowed,0);
 assert.match(await(await f.call('/admin',{},f.admin)).text(),/Hotmart/);
 assert.match(await(await f.call('/admin/integrations',{},f.admin)).text(),/hotmart/);
 f.sqlite.exec("UPDATE providers SET notes='Configuração do titular' WHERE slug='hotmart'");f.sqlite.exec(readFileSync(new URL('../migrations/0025_hotmart_provider.sql',import.meta.url),'utf8'));assert.equal(f.sqlite.prepare("SELECT notes FROM providers WHERE slug='hotmart'").get().notes,'Configuração do titular');
 const result=await f.post('/admin/integrations/assisted',{provider:'hotmart',external_id:'12345',variant:'curso',title:'Curso online',category:'Cursos',merchant:'Produtor',condition:'new',source_url:'https://hotmart.com/pt-br/marketplace/produtos/curso',price_brl:'99,90',available:'on',attested:'on'});assert.notEqual(result.status,303);assert.equal(f.sqlite.prepare("SELECT COUNT(*) n FROM listings WHERE provider='hotmart'").get().n,0);
});

import {digitalCandidate,digitalDraft,hotmartLink,saveDigitalCandidate,hotmartData} from '../src/hotmart.js';
test('Hotmart: produto digital, promoção, pagamento único e link próprio preservado',async()=>{
 const f=fixture(),now=new Date('2026-12-17T15:00:00Z');
 const input={title:'Curso de planilhas',producer:'Produtor teste',format:'Curso online',offer_code:'abc123',source_url:'https://hotmart.com/pt-br/marketplace/produtos/curso',hotlink:'https://go.hotmart.com/A12345678B?src=fixture',price_brl:'99,90',reference_brl:'129,90',promotion:'Oferta oficial',refund_days:'7',payment_mode:'one_time',access:'Acesso por 12 meses',conditions:'Pagamento à vista',evidence:'Fixture: promoção e conteúdo conferidos',attested:'on'};
 const form=new URLSearchParams(input),c=digitalCandidate(form,now);assert.equal(c.price,9990);assert.equal(c.link,input.hotlink);assert.doesNotMatch(digitalDraft(c),/frete|estoque/i);assert.match(digitalDraft(c),/Publicidade/);
 assert.equal(hotmartLink('https://pay.hotmart.com/A12345678B'),null);assert.equal(hotmartLink('https://go.hotmart.com.example.test/A12345678B'),null);
 assert.throws(()=>digitalCandidate(new URLSearchParams({...input,payment_mode:'subscription'}),now));assert.throws(()=>digitalCandidate(new URLSearchParams({...input,reference_brl:'99,90'}),now));
 assert.throws(()=>digitalCandidate(new URLSearchParams({...input,title:'Lucro garantido'}),now));
 assert.equal((await f.call('/admin/hotmart')).status,403);assert.match(await(await f.call('/admin/hotmart',{},f.admin)).text(),/Hotmart — produtos digitais/);
 await assert.rejects(saveDigitalCandidate(f.env,form,'admin',now));const env={...f.env,APP_ENV:'production',COMMERCIAL_ENABLED:'true',HOTMART_ENABLED:'true'};
 await assert.rejects(saveDigitalCandidate(env,form,'admin',now));
 f.sqlite.exec("UPDATE provider_policies SET catalog=1,links=1,history_allowed=1,channel_allowed=1,retention_days=10,verified_at='2026-12-17',evidence='fixture',affiliate_hosts='go.hotmart.com' WHERE provider='hotmart'");
 await saveDigitalCandidate(env,form,'admin',now);await saveDigitalCandidate(env,form,'admin',now);
 assert.equal((await hotmartData(f.env.DB,now)).rows.length,1);assert.equal((await hotmartData(f.env.DB,new Date(now.getTime()+6*3600000))).rows.length,0);
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM publication_jobs').get().n,0);assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM listings').get().n,0);
});

import {campaignCandidates,readLomadeeCampaigns} from '../src/lomadee-campaigns.js';
test('Magalu API BRL: preço e desconto coerentes, divergência de campos rejeitada',()=>{
 assert.deepEqual(magaluCommercialPrice({current_price:229.26,original_price:349.63,price:229.26,price_from:349.63,discount_pct:34.4}),{current:22926,reference:34963});
 assert.equal(magaluCommercialPrice({current_price:229.26,original_price:349.63,price:199,discount_pct:34.4}),null);
 assert.equal(magaluCommercialPrice({current_price:229.26,original_price:349.63,discount_pct:50}),null);
});
test('Lomadee campanhas: apenas marca, período e canal exatos, sem persistir nem publicar',async()=>{
 const f=lomadeeFixture(),now=f.now,env={...f.env,LOMADEE_CAMPAIGNS_ENABLED:'true'};
 const item={id:'offer1',name:'Campanha de teste',organizationId:'org',status:'onTime',type:'Offer',offerType:'Url',period:{startAt:new Date(now.getTime()-60000).toISOString(),endAt:new Date(now.getTime()+60000).toISOString()},url:'https://store.example/p',channels:[{availableChannel:{id:'channel'},shortUrls:['https://lmdee.link/fixture']}]};
 const body={data:[item,{...item,id:'wrong',organizationId:'elsewhere'},{...item,id:'expired',period:{...item.period,endAt:now.toISOString()}}]};
 const rows=campaignCandidates(body,'org','channel',now);assert.equal(rows.length,1);assert.equal(rows[0].needsProductValidation,true);assert.equal(rows[0].href,'https://lmdee.link/fixture');
 let calls=0;const form=new URLSearchParams({organization:'org',page:'1'}),fake=async url=>{calls++;assert.equal(new URL(url).searchParams.get('organizationId'),'org');return Response.json(body)};
 await assert.rejects(readLomadeeCampaigns({...env,LOMADEE_CAMPAIGNS_ENABLED:'false'},form,now,fake));assert.equal(calls,0);
 assert.equal((await readLomadeeCampaigns(env,form,now,fake)).length,1);assert.equal(calls,1);
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM publication_jobs').get().n,0);
});

import {dailyCoverage,launchGroups} from '../src/daily-coverage.js';
test('Cobertura diária: nove filtros Shopee ampliados sem alterar convites, critérios ou demais grupos',async()=>{
 const f=fixture(),now=new Date('2026-12-17T15:00:00Z'),invite='https://chat.whatsapp.com/fixture-only-1234';
 const update=f.sqlite.prepare("UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url=?,provider_filter=? WHERE slug=?");
 for(const slug of launchGroups)update.run(invite,'shopee',slug);
 update.run(invite,'lomadee,shopee','religioso');update.run(invite,'','cursos-produtos-digitais');
 const sql=readFileSync(new URL('../migrations/0027_daily_supplier_coverage.sql',import.meta.url),'utf8');f.sqlite.exec(sql);f.sqlite.exec(sql);
 assert.equal(f.sqlite.prepare("SELECT COUNT(*) n FROM communities WHERE provider_filter='lomadee,magalu,shopee'").get().n,9);
 assert.equal(f.sqlite.prepare("SELECT provider_filter FROM communities WHERE slug='religioso'").get().provider_filter,'lomadee,shopee');
 assert.equal(f.sqlite.prepare("SELECT invite_url FROM communities WHERE slug='casa-utilidades'").get().invite_url,invite);
 const rows=await dailyCoverage(f.env.DB,[],now);assert.equal(rows.length,11);assert.equal(rows.filter(x=>x.launch).reduce((n,r)=>n+r.target,0),18);assert.ok(rows.every(r=>r.confirmed===0&&r.missing===2));
 assert.match(await(await f.call('/admin/priority',{},f.admin)).text(),/Abastecimento diário dos grupos/);
});

import {prepareDailyDrafts,lookupDailyLomadee} from '../src/daily-desk.js';
test('Preparação diária sem histórico e sem envio, respeita elegibilidade e filtros de grupo',async()=>{
 const f=fixture(),now=new Date('2026-12-17T15:00:00Z'),invite='https://chat.whatsapp.com/fixture-only-1234';
 f.sqlite.prepare("UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url=?,provider_filter='magalu,lomadee',category_include='',min_score=75 WHERE slug IN ('casa-utilidades','premium')").run(invite);
 const groups=f.sqlite.prepare("SELECT * FROM communities WHERE status='active'").all();
 const line=['magalu','Jogo de panelas 10 peças','Loja teste','https://www.magazineluiza.com.br/panela/p/12345/ud/pan/','https://magazineluiza.onelink.me/589508454/abc12345','99,90','129,90','Oferta oficial','Pagamento à vista'].join('\t');
 const form=new URLSearchParams({rows:line,attested:'on'});
 const drafts=prepareDailyDrafts(form,groups,now);
 assert.deepEqual(drafts[0].groups,['casa-utilidades']);
 assert.match(drafts[0].draft,/Promoção informada pela loja/);
 assert.match(drafts[0].draft,/Publicidade/);
 assert.throws(()=>prepareDailyDrafts(new URLSearchParams({rows:line}),groups,now));
 assert.throws(()=>prepareDailyDrafts(new URLSearchParams({rows:line.replace('129,90','99,90'),attested:'on'}),groups,now));
 assert.throws(()=>prepareDailyDrafts(new URLSearchParams({rows:line.replace('Oferta oficial','Cupom promocional'),attested:'on'}),groups,now));
 assert.equal((await f.call('/admin/daily-desk')).status,403);
 assert.equal((await f.post('/admin/daily-desk',{mode:'draft',rows:line,attested:'on'})).status,200);
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM price_observations').get().n,0);
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM assisted_publications').get().n,0);
});
test('Busca diária Lomadee: escopo e unidades confirmados, não grava catálogo nem apresenta sinal como oferta',async()=>{
 const f=fixture(),env={...f.env,APP_ENV:'production',LOMADEE_API_KEY:'fixture',LOMADEE_APPROVED_ORGANIZATIONS:'org',LOMADEE_PRICE_UNITS:'{"org":"brl"}'};
 const body={data:[{id:'p',organizationId:'org',name:'Panela 3L',available:true,options:[{id:'v',available:true,seller:'Marca',categories:['Casa'],pricing:[{price:10,listPrice:20}]}]}]};
 let n=0;const fake=async url=>{n++;assert.equal(new URL(url).searchParams.get('organizationIds'),'org');return Response.json(body);};
 const rows=await lookupDailyLomadee(env,'panela',new Date(),fake);
 assert.equal(n,1);assert.equal(rows[0].price,1000);assert.equal(rows[0].signal.reference_cents,2000);
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM price_observations').get().n,0);
});

import {deepLink,catalogOpportunities,huntCatalog} from '../src/auto-hunt.js';
import {autoAdCycle,autoAdRows} from '../src/auto-ad-store.js';
test('garimpo automático: catálogo, disponibilidade, link próprio sem POST, grupos e validade',async()=>{
 const f=fixture(),now=new Date('2026-12-17T15:00:00Z'),invite='https://chat.whatsapp.com/fixture-only-1234';
 f.sqlite.prepare("UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url=?,provider_filter='lomadee',category_include='',min_score=75 WHERE slug IN ('casa-utilidades','premium')").run(invite);
 const groups=f.sqlite.prepare("SELECT * FROM communities WHERE status='active'").all();
 const dest='https://www.brinox.com.br/panela-3l/p',brand={name:'Brinox',organization_id:'org',channel_id:'channel',sample_unit:'brl'};
 const product={organizationId:'org',id:'prod',name:'Panela 3L',url:dest,available:true,options:[{id:'var',name:'Panela 3L',available:true,seller:'Brinox',categories:['Casa'],pricing:[{price:30,listPrice:50}],stocks:[{value:5}]}]};
 let calls=0;const fake=async (url,opts)=>{calls++;assert.equal(opts.method,'GET');const path=new URL(url).pathname;if(path==='/affiliate/channels')return Response.json({data:[{id:'channel',active:true}]});if(path==='/affiliate/brands/org')return Response.json({data:{id:'org',name:'Brinox',slug:'brinox',network:{active:true},channels:[{availableChannel:{id:'channel'},shortUrls:['https://lmdee.link/fixture']}]}});return Response.json({data:[product]});};
 const result=await huntCatalog({key:'fixture',brands:[brand],groups,fetcher:fake,pause:async()=>{},now});
 assert.equal(result.ads.length,1);assert.equal(calls,3);assert.deepEqual(result.ads[0].groups,['casa-utilidades']);assert.match(result.ads[0].draft,/De R\$\s50,00 por R\$\s30,00 \(40% OFF\)/);assert.doesNotMatch(result.ads[0].draft,/Atenção|Não é histórico/);assert.doesNotMatch(result.ads[0].draft,/Economia verificada/);
 assert.equal(new URL(result.ads[0].link).searchParams.get('url'),dest);assert.equal(deepLink('channel','https://evil.example/p','Brinox'),null);
 assert.equal(catalogOpportunities({data:[{...product,available:false}]},brand).length,0);
 assert.equal(catalogOpportunities({data:[{...product,options:[{...product.options[0],stocks:[{value:0}]}]}]},brand).length,0);
 f.sqlite.prepare("UPDATE lomadee_brands SET organization_id='org',channel_id='channel',channel_matched=1,matched_at='2026-12-17T15:00:00Z',sample_unit='brl',sample_evidence='fixture BRL' WHERE name='Brinox'").run();
 const env={...f.env,APP_ENV:'production',AUTO_HUNT_ENABLED:'true',LOMADEE_API_KEY:'fixture'};
 const cycle=await autoAdCycle(env,now,fake,async()=>{});assert.equal(cycle.count,1);
 assert.equal((await autoAdRows(f.env.DB,now)).length,1);
 assert.equal((await autoAdCycle(env,now,fake,async()=>{})).state,'already_run');
 // Manual "send now": runs outside the 2h slot but never duplicates the product already announced today.
 const manual=await autoAdCycle(env,now,fake,async()=>{},false,false,true);assert.equal(manual.state,'done');assert.equal(manual.count,0);assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM auto_ad_daily_keys').get().n,1);
 assert.equal((await autoAdRows(f.env.DB,new Date(now.getTime()+7200000))).length,0);
 const later=new Date(now.getTime()+7200000),renewal=await autoAdCycle(env,later,fake,async()=>{});
 // Same product, same day: no new quota, but the expiring ad is re-issued with the re-checked price and same groups.
 assert.equal(renewal.count,0);assert.equal(renewal.stats.renewed,1);
 const renewed=await autoAdRows(f.env.DB,later);assert.equal(renewed.length,1);assert.equal(renewed[0].price_cents,3000);assert.deepEqual(JSON.parse(renewed[0].groups_json),['casa-utilidades']);
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM auto_ad_daily_keys').get().n,1);assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM auto_ads').get().n,1);
 assert.match(f.sqlite.prepare('SELECT stats FROM auto_ad_runs WHERE count=1').get().stats,/"eligibleGroups":2/);
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM price_observations').get().n,0);assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM assisted_publications').get().n,0);
});

import {huntMagalu,normalizeMagaluFeed,magaluFeedUrl} from '../src/magalu-auto.js';
test('Magalu automático: fonte autorizada, disponibilidade explícita, preços iguais, lote e anúncios',async()=>{
 const f=fixture(),now=new Date('2026-12-17T15:00:00Z'),invite='https://chat.whatsapp.com/fixture-only-1234';
 f.sqlite.prepare("UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url=?,provider_filter='magalu',category_include='',min_score=75 WHERE slug IN ('casa-utilidades','premium')").run(invite);
 const groups=f.sqlite.prepare("SELECT * FROM communities WHERE status='active'").all(),dest='https://www.magazineluiza.com.br/panela/p/12345/ud/pan/';
 const env={...f.env,APP_ENV:'production',AUTO_HUNT_ENABLED:'true',MAGALU_AUTO_ENABLED:'true',MAGALU_FEED_AUTHORIZED:'true',MAGALU_OFFER_FEED_URL:'https://authorized.example/feed.json'};
 const item={code:'12345',source_url:dest,price_cents:3000,available:true,condition:'new',affiliate_eligible:true,coupon_required:false,seller_id:'magazineluiza',seller_name:'Magalu',payment_terms:'Pagamento à vista',checked_at:now.toISOString(),expires_at:new Date(now.getTime()+1200000).toISOString()};
 assert.equal(normalizeMagaluFeed({items:[{...item,available:false}]},now).length,0);
 assert.equal(normalizeMagaluFeed({items:[{...item,checked_at:new Date(now.getTime()-1900000).toISOString()}]},now).length,0);
 assert.equal(magaluFeedUrl({...env,MAGALU_FEED_AUTHORIZED:'false'}),null);
 let calls=0,posts=0;const fake=async (url,opts)=>{calls++;if(url.includes('authorized.example'))return Response.json({items:[item]});if(url.includes('resolve-store'))return Response.json({status:'success',store_name:'in_1589922',promoter_id:'123'});posts++;assert.equal(opts.method,'POST');assert.deepEqual(JSON.parse(opts.body).navigation_ids,['12345']);return Response.json({store_name:'in_1589922',promoter_id:'123',links:[{status:'success',navigation_id:'12345',promoter_id:'123',seller_id:'magazineluiza',title:'Panela 3L',canonical_product_url:dest,affiliate_url:'https://magazineluiza.onelink.me/589508454/abc12345',current_price:30,original_price:50,discount_pct:40}]});};
 assert.equal((await huntMagalu({env:{...env,MAGALU_FEED_AUTHORIZED:'false'},groups,now,fetcher:fake})).ads.length,0);assert.equal(calls,0);
 const result=await huntMagalu({env,groups,now,fetcher:fake});assert.equal(result.ads.length,1);assert.equal(posts,1);assert.deepEqual(result.ads[0].groups,['casa-utilidades']);assert.match(result.ads[0].draft,/Publicidade/);
 const cycle=await autoAdCycle(env,now,fake,async()=>{});assert.equal(cycle.count,1);assert.equal((await autoAdRows(f.env.DB,now)).length,1);
 assert.equal((await autoAdCycle(env,now,fake,async()=>{})).state,'already_run');assert.equal(posts,2);
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM assisted_publications').get().n,0);
});

import {normalizeMagaluResearch,researchUrl} from '../src/magalu-auto.js';
test('Agente Magalu: entrada pública, referência coincidente, sem afirmar estoque por CEP',async()=>{
 const f=fixture(),now=new Date('2026-12-17T15:00:00Z'),invite='https://chat.whatsapp.com/fixture-only-1234';
 f.sqlite.prepare("UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url=?,provider_filter='magalu',category_include='',min_score=75 WHERE slug IN ('casa-utilidades','premium')").run(invite);
 const dest='https://www.magazineluiza.com.br/panela/p/12345/ud/pan/',item={code:'12345',source_url:dest+'?seller_id=magazineluiza',price_cents:3000,reference_cents:5000,seller_id:'magazineluiza',seller_name:'Magalu',purchase_button_seen:true,page_indexed_today:true,coupon_required:false,condition:'new',payment_terms:'Pix',checked_at:now.toISOString()};
 const env={...f.env,APP_ENV:'production',AUTO_HUNT_ENABLED:'true',MAGALU_RESEARCH_ENABLED:'true'};
 assert.equal(normalizeMagaluResearch({items:[{...item,page_indexed_today:false}]},now).length,0);
 assert.equal(normalizeMagaluResearch({items:[{...item,purchase_button_seen:false}]},now).length,0);
 assert.equal(normalizeMagaluResearch({items:[{...item,checked_at:new Date(now.getTime()-46*60000).toISOString()}]},now).length,0);
 let posts=0;const fake=async (url,opts)=>{if(url.startsWith(researchUrl+'?slot='))return Response.json({items:[item]});if(url.includes('resolve-store'))return Response.json({status:'success',store_name:'in_1589922',promoter_id:'123'});posts++;return Response.json({store_name:'in_1589922',promoter_id:'123',links:[{status:'success',navigation_id:'12345',promoter_id:'123',seller_id:'magazineluiza',title:'Panela 3L',canonical_product_url:dest,affiliate_url:'https://magazineluiza.onelink.me/589508454/abc12345',current_price:30,original_price:50,discount_pct:40}]});};
 const x=await autoAdCycle(env,now,fake,async()=>{},true);assert.equal(x.count,1);
 const rows=await autoAdRows(f.env.DB,now);assert.equal(rows[0].provider,'magalu');assert.doesNotMatch(rows[0].payload,/Atenção|CEP/);assert.match(rows[0].payload,/% OFF/);assert.deepEqual(JSON.parse(rows[0].groups_json),['casa-utilidades']);
 assert.equal((await autoAdCycle(env,new Date(now.getTime()+900000),fake,async()=>{},true)).count,0);assert.equal(posts,1);
 assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM assisted_publications').get().n,0);
});

test('ciclo automático: Magalu reservado recebe a cota antes da Lomadee',async()=>{
 const f=fixture(),now=new Date('2026-12-17T16:00:00Z'),invite='https://chat.whatsapp.com/fixture-only-1234';
 f.sqlite.prepare("UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url=?,provider_filter='lomadee,magalu',category_include='',min_score=75,daily_limit=1 WHERE slug='casa-utilidades'").run(invite);
 f.sqlite.prepare("UPDATE lomadee_brands SET organization_id='org',channel_id='channel',channel_matched=1,matched_at='2026-12-17T15:00:00Z',sample_unit='brl',sample_evidence='fixture BRL' WHERE name='Brinox'").run();
 const mdest='https://www.magazineluiza.com.br/panela/p/12345/ud/pan/',item={code:'12345',source_url:mdest+'?seller_id=magazineluiza',price_cents:3000,reference_cents:5000,seller_id:'magazineluiza',seller_name:'Magalu',purchase_button_seen:true,page_indexed_today:true,coupon_required:false,condition:'new',payment_terms:'Pix',checked_at:now.toISOString()};
 const product={organizationId:'org',id:'prod',name:'Panela 3L',url:'https://www.brinox.com.br/panela-3l/p',available:true,options:[{id:'var',name:'Panela 3L',available:true,seller:'Brinox',categories:['Casa'],pricing:[{price:30,listPrice:50}],stocks:[{value:5}]}]};
 const fake=async (url,opts)=>{const u=new URL(url);
  if(url.startsWith(researchUrl+'?slot='))return Response.json({items:[item]});
  if(url.includes('resolve-store'))return Response.json({status:'success',store_name:'in_1589922',promoter_id:'123'});
  if(url.includes('/links/bulk'))return Response.json({store_name:'in_1589922',promoter_id:'123',links:[{status:'success',navigation_id:'12345',promoter_id:'123',seller_id:'magazineluiza',title:'Panela 3L',canonical_product_url:mdest,affiliate_url:'https://magazineluiza.onelink.me/589508454/abc12345',current_price:30,original_price:50,discount_pct:40}]});
  if(u.pathname==='/affiliate/channels')return Response.json({data:[{id:'channel',active:true}]});
  if(u.pathname==='/affiliate/brands/org')return Response.json({data:{id:'org',name:'Brinox',slug:'brinox',network:{active:true},channels:[{availableChannel:{id:'channel'},shortUrls:['https://lmdee.link/fixture']}]}});
  return Response.json({data:[product]});};
 const env={...f.env,APP_ENV:'production',AUTO_HUNT_ENABLED:'true',LOMADEE_API_KEY:'fixture',MAGALU_RESEARCH_ENABLED:'true'};
 const x=await autoAdCycle(env,now,fake,async()=>{});
 assert.equal(x.count,1);assert.equal((await autoAdRows(f.env.DB,now))[0].provider,'magalu');assert.equal(x.stats.lomadee.quotaFull,1);
});
test('classificação por grupo: colecionáveis adultos fora do infantil e brinquedo fora de casa',async()=>{
 const {classifyLomadee}=await import('../src/lomadee-product.js');
 assert.equal(classifyLomadee('Boneco Funko Pop! John Wick 4 - Winston',[]).segment,'colecionaveis');
 assert.equal(classifyLomadee('Mesa de Água Árvore Divertida - Xalingo',[]).segment,'mundo-infantil');
 assert.equal(classifyLomadee('Pelúcia Tartarugas Ninjas - Donatello',[]).segment,'mundo-infantil');
 assert.equal(classifyLomadee('Escorredor de Louças Brinox Suprema 16 Pratos',[]).segment,'casa-utilidades');
});
test('landing oferece Telegram quando a comunidade tem convite e redireciona com clique medido',async()=>{const f=fixture();
 const body={version:'1',name:'Tecnologia',kind:'segment',description:'Ofertas úteis de tecnologia',status:'active',invite_url:'https://chat.whatsapp.com/abcdefghijk123',invite_verified:'on',admins_confirmed:'on',sort_order:'1',min_score:'75',daily_limit:'3',interval_minutes:'60',cooldown_hours:'72'};
 assert.equal((await f.post('/admin/communities/tecnologia',{...body,telegram_url:'https://evil.test/+abc'})).status,400);
 assert.equal((await f.post('/admin/communities/tecnologia',{...body,telegram_url:'https://t.me/+AbCdEfGhIjK123'})).status,303);
 const page=await (await f.call('/')).text();assert.match(page,/Entrar no Telegram/);assert.match(page,/Entrar no WhatsApp/);assert.doesNotMatch(page,/AbCdEfGhIjK123/);
 const r=await f.post('/entrar/tecnologia',{channel:'telegram'});assert.equal(r.status,303);assert.equal(r.headers.get('location'),'https://t.me/+AbCdEfGhIjK123');
 await Promise.all(f.pending);assert.equal(f.sqlite.prepare("SELECT count FROM analytics_daily WHERE community_slug='tecnologia@telegram'").get().count,1);
 assert.equal((await f.post('/entrar/tecnologia',{})).headers.get('location'),'https://chat.whatsapp.com/abcdefghijk123');
 f.sqlite.exec("UPDATE communities SET telegram_url=NULL WHERE slug='tecnologia'");assert.equal((await f.post('/entrar/tecnologia',{channel:'telegram'})).status,404);
 assert.doesNotMatch(await (await f.call('/')).text(),/Entrar no Telegram/);
});
test('Magalu: piso de 15% e R$10 decidido pelo titular',async()=>{
 const {normalizeMagaluResearch}=await import('../src/magalu-auto.js');
 const now=new Date('2026-12-18T13:00:00Z'),dest='https://www.magazineluiza.com.br/panela/p/12345/ud/pan/?seller_id=magazineluiza';
 const item={code:'12345',source_url:dest,price_cents:8500,reference_cents:10000,seller_id:'magazineluiza',seller_name:'Magalu',purchase_button_seen:true,page_indexed_today:true,coupon_required:false,condition:'new',payment_terms:'Pix',checked_at:now.toISOString()};
 assert.equal(normalizeMagaluResearch({items:[item]},now).length,1);
 assert.equal(normalizeMagaluResearch({items:[{...item,price_cents:8600}]},now).length,0);
 assert.equal(normalizeMagaluResearch({items:[{...item,price_cents:5100,reference_cents:6000}]},now).length,0);
});
test('botão geral Enviar anúncios agora fica em Preparar ofertas e responde com resumo por canal',async()=>{const f=fixture();
 const page=await (await f.call('/admin/daily-desk',{},f.admin)).text();assert.match(page,/action="\/admin\/send-now"/);
 const r=await f.post('/admin/send-now',{});assert.equal(r.status,303);const loc=decodeURIComponent(r.headers.get('location'));assert.match(loc,/^\/admin\/daily-desk\?msg=/);assert.match(loc,/Telegram: desligado/);assert.match(loc,/WhatsApp: transporte ainda não ativo/);
});
test('botão manual ignora a cota diária, sem repetir produto do dia',async()=>{
 const f=fixture(),now=new Date('2026-12-18T14:00:00Z'),invite='https://chat.whatsapp.com/fixture-only-1234';
 f.sqlite.prepare("UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url=?,provider_filter='lomadee',category_include='',min_score=75,daily_limit=1 WHERE slug='casa-utilidades'").run(invite);
 f.sqlite.prepare("UPDATE lomadee_brands SET organization_id='org',channel_id='channel',channel_matched=1,matched_at='2026-12-17T15:00:00Z',sample_unit='brl',sample_evidence='fixture BRL' WHERE name='Brinox'").run();
 const p=(id,name)=>({organizationId:'org',id,name,url:'https://www.brinox.com.br/'+id+'/p',available:true,options:[{id:'v'+id,name,available:true,seller:'Brinox',categories:['Casa'],pricing:[{price:30,listPrice:50}],stocks:[{value:5}]}]});
 const fake=async url=>{const u=new URL(url);if(u.pathname==='/affiliate/channels')return Response.json({data:[{id:'channel',active:true}]});if(u.pathname==='/affiliate/brands/org')return Response.json({data:{id:'org',name:'Brinox',slug:'brinox',network:{active:true},channels:[{availableChannel:{id:'channel'},shortUrls:['https://lmdee.link/fixture']}]}});return Response.json({data:[p('a','Panela 3L'),p('b','Frigideira 24cm')]});};
 const env={...f.env,APP_ENV:'production',AUTO_HUNT_ENABLED:'true',LOMADEE_API_KEY:'fixture'};
 assert.equal((await autoAdCycle(env,now,fake,async()=>{})).count,1);
 // Cron respects the quota; the manual button adds the next product anyway.
 const m=await autoAdCycle(env,new Date(now.getTime()+60000),fake,async()=>{},false,false,true);
 assert.equal(m.count,1);assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM auto_ad_daily_keys').get().n,2);
 assert.equal(m.stats.openSlots,0);
});
test('Magalu: departamento oficial da URL classifica o grupo quando o título não basta',async()=>{
 const f=fixture(),now=new Date('2026-12-18T16:15:00Z'),invite='https://chat.whatsapp.com/fixture-only-1234';
 f.sqlite.prepare("UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url=?,provider_filter='magalu',category_include='',min_score=75 WHERE slug IN ('automotivo','casa-utilidades')").run(invite);
 const dest='https://www.magazineluiza.com.br/multimidia-pioneer-dmh145br/p/eddc5790kd/au/aucm/',item={code:'eddc5790kd',source_url:dest+'?seller_id=carrosomshop',price_cents:114210,reference_cents:134900,seller_id:'carrosomshop',seller_name:'Carrosom Shop',purchase_button_seen:true,page_indexed_today:true,coupon_required:false,condition:'new',payment_terms:'Pix',checked_at:'2026-12-18T16:00:00Z'};
 const env={...f.env,APP_ENV:'production',AUTO_HUNT_ENABLED:'true',MAGALU_RESEARCH_ENABLED:'true'};
 const fake=async url=>{if(url.startsWith(researchUrl+'?slot='))return Response.json({items:[item]});if(url.includes('resolve-store'))return Response.json({status:'success',store_name:'in_1589922',promoter_id:'123'});return Response.json({store_name:'in_1589922',promoter_id:'123',links:[{status:'success',navigation_id:'eddc5790kd',promoter_id:'123',seller_id:'carrosomshop',title:'Multimídia Pioneer DMH145BR Bluetooth Espelhamento Android',canonical_product_url:dest,affiliate_url:'https://magazineluiza.onelink.me/589508454/abc12345',current_price:1142.10,original_price:1349,discount_pct:15}]});};
 const x=await autoAdCycle(env,now,fake,async()=>{},true);
 assert.equal(x.count,1);const rows=await autoAdRows(f.env.DB,now);assert.equal(rows[0].provider,'magalu');assert.deepEqual(JSON.parse(rows[0].groups_json),['automotivo']);
});
test('classificação: brinquedo com palavra de moda no título vai para Infantil',async()=>{
 const {classifyLomadee}=await import('../src/lomadee-product.js');
 assert.equal(classifyLomadee('Blocos de Montar Mega Bloks Bolsa de Construção - Mattel 60 Peças',[]).segment,'mundo-infantil');
});
