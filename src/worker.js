import {campaignKey,campaignInput,validSlug,publicEligible,inviteUrl,telegramUrl,communityInput,settingsInput,integer,textField,localParts} from './domain.js';
import {page,landing,adminPage} from './views.js';
import {storeObservation,radar} from './catalog.js';
import {radarPage} from './radar-view.js';
import {enqueueSimulation,claimSimulation,finishSimulation,cancelSimulation,listSimulation,queueApprovedSimulation} from './outbox.js';
import {queuePage} from './queue-view.js';
import {commercialAction,commercialData} from './commercial.js';
import {commercialPage} from './commercial-view.js';
import {deviceAPI,createPairing,listDevices,deviceState} from './devices.js';
import {devicePage} from './device-view.js';
import {providerCapabilities,requireHistoryPolicy,importBatch,runLomadee,saveAffiliateLink,verifyEquivalence,compareEquivalent} from './providers.js';
import {requireLomadeeOrganization} from './lomadee-scope.js';
import {generateDraft} from './ai.js';
import {aiCategoryEnabled,aiSegment,categoryModel} from './category-ai.js';
import {providerPage} from './provider-view.js';
import {assistedOffer,hybridData,resolveLomadeeRegistry} from './hybrid-integrations.js';
import {saveExternalCheck} from './external-research.js';
import {savePlatformPromotion,saveOfferEvidence} from './offer-economics.js';
import {hotmartData,hotmartPage,digitalCandidate,digitalDraft,saveDigitalCandidate} from './hotmart.js';
import {importMagaluPromotions,parseMagaluPromotions} from './magalu-intake.js';
import {generateMagaluBatch,confirmMagaluCandidate,magaluCandidates,findMagaluCodes} from './magalu-batch.js';
import {magaluOffer,magaluData,magaluPage,magaluLinkForObservation} from './magalu.js';
import {mercadoLivreOffer,mercadoLivreData,mercadoLivrePage} from './mercado-livre.js';
import {enqueueAssisted,assistedAction,assistedRows,assistedPage} from './assisted-publication.js';
import {changeHunt,listHunts,scheduledCycle} from './scheduler.js';
import {huntPage} from './hunt-view.js';
import {canonicalOrigin,privacyConfig,launchReady} from './launch.js';
import {reviewData,saveReview,reviewPage} from './review.js';
import {escapeHtml as e} from './domain.js';
import {setupData,setupPage} from './setup.js';
import {importCommissionReport} from './reports.js';
import {commercialRanking,saveCommissionTerms} from './priority.js';
import {magaluFeedUrl} from './magalu-auto.js';
import {autoAdCycle,autoAdRows,autoAdPanel} from './auto-ad-store.js';
import {shopeeConfig} from './shopee.js';
import {aliexpressConfig} from './aliexpress.js';
import {distributeNow,distributionSummary,sendNowForm} from './distribution.js';
import {adRedirect,resultsData,resultsPage} from './results.js';
import {telegramData,telegramPage,telegramDispatch,detectTelegramChats,addTelegramChat,telegramInvite,saveTelegramChat,removeTelegramChat,testTelegramChat} from './telegram.js';
import {dailyDeskGroups,dailyDeskPage,prepareDailyDrafts,lookupDailyLomadee} from './daily-desk.js';
import {dailyCoverage} from './daily-coverage.js';
import {priorityPage} from './priority-view.js';
import {generateLomadeeLink,syncLomadeeOrders,lomadeeData} from './lomadee.js';
import {readLomadeeCampaigns,lomadeeCampaignBrands,campaignPage} from './lomadee-campaigns.js';
import {lomadeePage} from './lomadee-view.js';
import {saveStatusRule,reconcileLomadee} from './reconcile.js';
import {pipelineData,pipelineCycle} from './pipeline.js';
import {pipelinePage} from './pipeline-view.js';
import {login,logout,sessionIdentity} from './auth.js';
import {publicEnvironment,saveSiteSettings} from './site-settings.js';
const headers={'content-type':'text/html; charset=utf-8','cache-control':'no-store','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",'x-content-type-options':'nosniff','referrer-policy':'same-origin','permissions-policy':'camera=(), microphone=(), geolocation=()'};
const html=(body,status=200,extra={})=>new Response(body,{status,headers:{...headers,...extra}});
const error=(message,status=400)=>html(page('MaisBarato IA','<div class="error">'+String(message).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))+'</div><p><a href="/">Voltar à página inicial</a></p>',{noindex:true}),status);
const redirect=location=>new Response(null,{status:303,headers:{location,'cache-control':'no-store','referrer-policy':'no-referrer'}});
const all=async(db,sql,...args)=>(await db.prepare(sql).bind(...args).all()).results;
const first=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
function background(ctx,p){if(ctx?.waitUntil)ctx.waitUntil(p.catch(()=>{}));}
async function event(db,type,slug,campaign){return db.prepare('INSERT INTO analytics_daily(day,event,community_slug,campaign,count) VALUES(?,?,?,?,1) ON CONFLICT(day,event,community_slug,campaign) DO UPDATE SET count=count+1').bind(localParts(new Date()).date,type,slug,campaign).run();}
function sameOrigin(req){const site=req.headers.get('sec-fetch-site');return (!site||site==='same-origin')&&req.headers.get('origin')===new URL(req.url).origin;}
async function form(req){
 if(!sameOrigin(req))throw new Error('Origem inválida');
 if(!/^application\/x-www-form-urlencoded(?:;|$)/i.test(req.headers.get('content-type')||''))throw new Error('Formato inválido');
 const reader=req.body?.getReader();if(!reader)throw new Error('Dados ausentes');
 const decoder=new TextDecoder();let bytes=0,body='';
 try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>12000){await reader.cancel();throw new Error('Dados excedem o limite');}body+=decoder.decode(value,{stream:true});}body+=decoder.decode();}finally{reader.releaseLock();}
 return new URLSearchParams(body);
}
async function adminIdentity(env,ctx,req){
 if(env.AUTH_MODE!=='access')return sessionIdentity(env,req);
 // Cloudflare Access context is provided by the runtime, not request headers.
 // No Static Assets binding is used; see Cloudflare Access ctx.access limitations.
 const audience=env.ACCESS_AUD,lists=[['admin',env.ADMIN_EMAILS],['operator',env.OPERATOR_EMAILS],['read',env.READ_EMAILS]].map(([role,value])=>[role,(value||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean)]);
 if(!audience||!ctx?.access||ctx.access.aud!==audience)return null;
 try {const user=await ctx.access.getIdentity();const email=typeof user?.email==='string'?user.email.toLowerCase():'';const role=lists.find(x=>x[1].includes(email))?.[0];return role?{email,role}:null;}catch{return null;}
}
const audit=(db,actor,action,entity)=>db.prepare('INSERT INTO audit_log(id,actor,action,entity) SELECT ?,?,?,? WHERE changes()=1').bind(crypto.randomUUID(),actor,action,entity);
async function mutate(db,table,keyColumn,key,version,values,actor,action){
 // Only internal static table/column names enter SQL; values are bound.
 const cols=Object.keys(values);const sql='UPDATE '+table+' SET '+cols.map(k=>k+'=?').join(',')+",version=version+1,updated_at=datetime('now') WHERE "+keyColumn+'=? AND version=?';
 const r=await db.batch([db.prepare(sql).bind(...Object.values(values),key,version),audit(db,actor,action,String(key))]);return r[0].meta.changes===1;
}
async function recordAllowed(req,env){
 // Do not retain IP addresses. If the production limiter is missing, disable analytics writes, not navigation.
 if(!env.ANALYTICS_LIMIT)return env.APP_ENV!=='production';
 try {const ip=req.headers.get('CF-Connecting-IP');if(!ip)return false;return (await env.ANALYTICS_LIMIT.limit({key:ip})).success===true;}catch{return false;}
}
async function recordCampaign(db,key){
 if(!key)return '';
 const row=await first(db,"SELECT slug FROM campaigns WHERE slug=? AND status='active'",key);
 return row?.slug??'';
}
const loginPage=(message='')=>page('Entrar — MaisBarato IA','<section class="login-card card"><h1>Entrar no painel</h1><p class="muted">Acesse sua operação MaisBarato IA.</p>'+(message?'<p class="error" role="alert">'+e(message)+'</p>':'')+'<form method="post" action="/admin/login"><label>Usuário<input name="username" value="admin" autocomplete="username" required></label><label>Senha<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label><button>Entrar</button></form></section>',{noindex:true});
async function admin(req,env,ctx,url){
 if(env.AUTH_MODE!=='access'&&url.pathname==='/admin/login'){
  if(req.method==='GET')return await sessionIdentity(env,req)?redirect('/admin'):html(loginPage());
  if(req.method!=='POST')return error('Método inválido.',405);
  let f;try{f=await form(req);}catch{return error('Solicitação inválida.',400);}
  const r=await login(env,req,f);
  if(r.status===303)return new Response(null,{status:303,headers:{location:'/admin','set-cookie':r.cookie,'cache-control':'no-store'}});
  return html(loginPage(r.status===401?'Usuário ou senha incorretos.':r.status===429?'Muitas tentativas. Tente novamente em um minuto.':'Login ainda não configurado.'),r.status);
 }
 const identity=await adminIdentity(env,ctx,req);if(!identity)return env.AUTH_MODE!=='access'&&req.method==='GET'?redirect('/admin/login'):error('Acesso administrativo restrito.',403);
 if(url.pathname==='/admin/logout'&&req.method==='POST'){try{await form(req);}catch{return error('Solicitação inválida.',400);}return new Response(null,{status:303,headers:{location:'/admin/login','set-cookie':await logout(env,req),'cache-control':'no-store'}});}
 env=await resolveLomadeeRegistry(env);
 const actor=identity.email,db=env.DB,p=url.pathname;
 if(req.method!=='GET'&&identity.role!=='admin'){
  const allowed=identity.role==='operator'&&(p.startsWith('/admin/communities/')||p.startsWith('/admin/campaigns/')||p==='/admin/radar/import'||p==='/admin/editorial'||p.startsWith('/admin/queue/'));
  if(!allowed)return error('Permissão insuficiente.',403);
 }
 if(req.method==='GET'&&p==='/admin/daily-desk'){const g=await dailyDeskGroups(db);return html(dailyDeskPage(g,[],[],(url.searchParams.get('msg')?'<p class="notice">'+e(url.searchParams.get('msg'))+'</p>':'')+sendNowForm+autoAdPanel(await autoAdRows(db),g,env.APP_ENV==='production'&&env.AUTO_HUNT_ENABLED==='true',Boolean(magaluFeedUrl(env))||(env.MAGALU_RESEARCH_ENABLED==='true'||env.MAGALU_RESEARCH_ENABLED===true),{shopee:Boolean(shopeeConfig(env)),aliexpress:Boolean(aliexpressConfig(env))})),200,{'x-robots-tag':'noindex, nofollow','cache-control':'no-store'});}
 // Conferência da IA de categoria: título de teste -> segmento (somente leitura, sem envio).
 if(req.method==='GET'&&p==='/admin/category-ai-check'){const t=String(url.searchParams.get('t')||'').slice(0,180),h=String(url.searchParams.get('h')||'').slice(0,120);return new Response(JSON.stringify({enabled:aiCategoryEnabled(env),model:categoryModel(env),title:t,...await (async()=>{const d={};return {segment:t?await aiSegment(env,t,h,new Date(),d):null,raw:d.raw||null};})()}),{headers:{'content-type':'application/json','cache-control':'no-store','x-robots-tag':'noindex'}});}
 if(req.method==='GET'&&p==='/admin/results'){const d=Number(url.searchParams.get('d'));return html(resultsPage(await resultsData(env,[1,7,30].includes(d)?d:7)),200,{'x-robots-tag':'noindex, nofollow','cache-control':'no-store'});}
 if(req.method==='GET'&&p==='/admin/telegram')return html(telegramPage(await telegramData(env),url.searchParams.get('msg')||''),200,{'x-robots-tag':'noindex, nofollow','cache-control':'no-store'});
 if(req.method==='GET'&&p==='/admin/priority'){const rows=await commercialRanking(db);return html(priorityPage(rows,await dailyCoverage(db,rows)),200,{'x-robots-tag':'noindex, nofollow'});}
 if(req.method==='GET'&&p==='/admin/setup')return html(setupPage(await setupData(env),url.origin),200,{'x-robots-tag':'noindex, nofollow'});
 if(req.method==='GET'&&p==='/admin/pipeline')return html(pipelinePage(await pipelineData(env)),200,{'x-robots-tag':'noindex, nofollow'});
 if(req.method==='GET'&&p==='/admin/editorial'){const d=await reviewData(db,url.searchParams.get('observation')||'');return d?html(reviewPage(d),200,{'x-robots-tag':'noindex, nofollow'}):error('Observação não encontrada.',404);}
 if(req.method==='GET'&&p==='/admin/hunt')return html(huntPage(await listHunts(db)),200,{'x-robots-tag':'noindex, nofollow'});
 if(req.method==='GET'&&p==='/admin/lomadee')return html(lomadeePage({...await lomadeeData(db),campaignBrands:await lomadeeCampaignBrands(db),campaignsEnabled:env.COMMERCIAL_ENABLED==='true'&&env.LOMADEE_CAMPAIGNS_ENABLED==='true'}),200,{'x-robots-tag':'noindex, nofollow'});
 if(req.method==='GET'&&p==='/admin/hotmart')return html(hotmartPage(await hotmartData(db),env.APP_ENV==='production'&&env.COMMERCIAL_ENABLED==='true'&&env.HOTMART_ENABLED==='true'),200,{'x-robots-tag':'noindex, nofollow'});
 if(req.method==='GET'&&p==='/admin/magalu')return html(magaluPage({...await magaluData(db),candidates:await magaluCandidates(db),batchEnabled:env.COMMERCIAL_ENABLED==='true'&&env.MAGALU_LINKS_ENABLED==='true',intakeEnabled:env.APP_ENV==='production'&&env.COMMERCIAL_ENABLED==='true'&&env.MAGALU_CATALOG_ENABLED==='true'}),200,{'x-robots-tag':'noindex, nofollow'});
 if(req.method==='GET'&&p==='/admin/mercado-livre')return html(mercadoLivrePage(await mercadoLivreData(db)),200,{'x-robots-tag':'noindex, nofollow'});
 if(req.method==='GET'&&p==='/admin/integrations')return html(providerPage(providerCapabilities(),await compareEquivalent(db),await all(db,'SELECT id,provider,title,variant FROM listings ORDER BY created_at DESC LIMIT 100'),await all(db,'SELECT provider,query,status,imported,skipped,error_code,started_at FROM provider_runs ORDER BY started_at DESC LIMIT 20'),await hybridData(env)),200,{'x-robots-tag':'noindex, nofollow'});
 if(req.method==='GET'&&p==='/admin/devices')return html(devicePage(await listDevices(db),['dev','test'].includes(env.APP_ENV)),200,{'x-robots-tag':'noindex, nofollow'});
 if(req.method==='GET'&&p==='/admin/commercial')return html(commercialPage(await commercialData(db)),200,{'x-robots-tag':'noindex, nofollow'});
 if(req.method==='GET'&&p==='/admin/assisted')return html(assistedPage(await assistedRows(env),env),200,{'x-robots-tag':'noindex, nofollow'});
 if(req.method==='GET'&&p==='/admin/queue')return html(queuePage(await listSimulation(db),['dev','test'].includes(env.APP_ENV),url.searchParams.has('saved')?'Ciclo simulado processado. Consulte os estados.':''),200,{'x-robots-tag':'noindex, nofollow'});
 if(req.method==='GET'&&p==='/admin/radar')return html(radarPage(await radar(db),env.APP_ENV!=='production'),200,{'x-robots-tag':'noindex, nofollow'});
 if(req.method==='GET'&&p==='/admin'){
  const [groups,providers,s,metrics,audits,campaigns]=await Promise.all([all(db,'SELECT * FROM communities ORDER BY sort_order,slug'),all(db,'SELECT * FROM providers ORDER BY slug'),first(db,'SELECT * FROM settings WHERE id=1'),all(db,"SELECT event,SUM(count) n FROM analytics_daily WHERE day>=date('now','-29 days') GROUP BY event"),all(db,'SELECT action,entity,created_at FROM audit_log ORDER BY created_at DESC LIMIT 20'),all(db,"SELECT c.*,COALESCE(SUM(CASE WHEN a.event='landing_view' THEN a.count ELSE 0 END),0) views,COALESCE(SUM(CASE WHEN a.event='community_click' THEN a.count ELSE 0 END),0) clicks FROM campaigns c LEFT JOIN analytics_daily a ON a.campaign=c.slug AND a.day>=date('now','-29 days') GROUP BY c.slug ORDER BY c.created_at DESC")]);
  return html(adminPage(groups,providers,s,{views:metrics.find(x=>x.event==='landing_view')?.n??0,clicks:metrics.find(x=>x.event==='community_click')?.n??0},audits,url.searchParams.has('saved')?'Alteração salva.':'',campaigns,url.origin),200,{'x-robots-tag':'noindex, nofollow'});
 }
 if(req.method!=='POST')return error('Página não encontrada.',404);
 let f;try{f=await form(req);}catch{return error('Solicitação inválida.',400);}
 if(p==='/admin/setup/site'){try{return await saveSiteSettings(env,f,actor)?redirect('/admin/setup'):error('Configuração alterada. Reabra o painel.',409);}catch(e){return error(/inválid|Configure/.test(e.message)?e.message:'Não foi possível salvar configuração.',400);}}
 if(p==='/admin/send-now'){try{return redirect('/admin/daily-desk?msg='+encodeURIComponent(distributionSummary(await distributeNow(env,new Date(),(...a)=>globalThis.fetch(...a)))));}catch{return error('Não foi possível enviar agora.',503);}}
 if(p==='/admin/daily-desk'){try{const groups=await dailyDeskGroups(db);if(f.get('mode')==='auto'){const result=await autoAdCycle(env,new Date(),(...args)=>globalThis.fetch(...args),undefined,false,true);const response=redirect('/admin/daily-desk');response.headers.set('x-mb-auto-summary',JSON.stringify(result));return response;}if(f.get('mode')==='search'){if(f.get('attested')!=='on')throw Error('Confirme consulta autorizada');return html(dailyDeskPage(groups,[],await lookupDailyLomadee(env,f.get('query'))),200,{'cache-control':'no-store','x-robots-tag':'noindex, nofollow'});}if(f.get('mode')!=='draft')throw Error('Modo inválido');return html(dailyDeskPage(groups,prepareDailyDrafts(f,groups)),200,{'cache-control':'no-store','x-robots-tag':'noindex, nofollow'});}catch(e){return error(/inválid|Confirme|Promoção|Cupom|duplicado|colunas|ofertas|indisponível|confirmadas/.test(e.message)?e.message:'Não foi possível preparar ofertas.',400);}}
 if(p==='/admin/telegram'){try{const action=f.get('action'),fx=(...a)=>globalThis.fetch(...a);let msg='Salvo.';
  if(action==='detect')msg='Grupos e canais detectados: '+await detectTelegramChats(env,fx);
  else if(action==='add'){await addTelegramChat(env,f.get('chat_id'),fx);msg='Destino adicionado.';}
  else if(action==='save'){if(!await saveTelegramChat(db,f,(await all(db,'SELECT slug FROM communities')).map(x=>x.slug)))throw Error('Destino inválido');await audit(db,actor,'telegram.save',String(f.get('chat_id'))).run();}
  else if(action==='remove'){await removeTelegramChat(db,f.get('chat_id'));msg='Destino removido.';}
  else if(action==='invite'){await telegramInvite(env,f.get('chat_id'),fx);msg='Convite do Telegram salvo na comunidade; o botão aparece na landing.';}
  else if(action==='test'){await testTelegramChat(env,f.get('chat_id'),fx);msg='Mensagem de teste enviada.';}
  else if(action==='run-now'){msg=distributionSummary(await distributeNow(env,new Date(),fx));}
  else if(action==='send'){const r=await telegramDispatch(env,new Date(),fx,undefined,20,true);msg='Envio: '+r.state+(r.state==='done'?' · enviados '+r.sent+' · falhas '+r.failed+(r.retry?' · limite do Telegram, nova tentativa no próximo ciclo':''):'');}
  else throw Error('Ação inválida');
  return redirect('/admin/telegram?msg='+encodeURIComponent(msg));
 }catch(e){return error(/inválid|Telegram|Destino|Ação/.test(e.message)?e.message:'Não foi possível concluir a ação do Telegram.',400);}}
 if(p==='/admin/priority'){try{return await saveCommissionTerms(db,f,actor)?redirect('/admin/priority'):error('Registro alterado.',409);}catch(e){return error(/inválid|Confirme|limite/.test(e.message)?e.message:'Não foi possível registrar condições.',400);}}
 if(p==='/admin/pipeline'){try{const summary=await pipelineCycle(env,actor);return html(pipelinePage(await pipelineData(env),summary));}catch{return error('Ciclo simulado indisponível.',403);}}
 if(p.startsWith('/admin/assisted/')){try{const action=p.slice('/admin/assisted/'.length);if(action==='enqueue'){const id=await enqueueAssisted(env,f,actor);return id?redirect('/admin/assisted'):error('Tarefa duplicada ou limite atingido.',409);}const result=await assistedAction(env,action,f,actor);if(!result)return error('Tarefa indisponível.',409);return action==='handoff'?html(assistedPage(await assistedRows(env),env,result)):redirect('/admin/assisted');}catch(e){return error(/Confirme|inválid|desativada|desatualizada|expirada|indisponível/.test(e.message)?e.message:'Não foi possível preparar entrega.',400);}}
 if(p==='/admin/editorial'){try{return await saveReview(db,f,actor)?redirect('/admin/editorial?observation='+encodeURIComponent(f.get('observation'))):error('Revisão alterada.',409);}catch(e){return error(/inválid|Confirme|Ressalva|Aviso/.test(e.message)?e.message:'Não foi possível salvar revisão.',400);}}
 if(p==='/admin/hunt'){try{return await changeHunt(db,f,actor)?redirect('/admin/hunt'):error('Registro duplicado ou alterado.',409);}catch{return error('Busca inválida.',400);}}
 if(p.startsWith('/admin/lomadee/')){try{if(p==='/admin/lomadee/campaigns'){if(f.get('attested')!=='on')throw Error('Confirme permissão da consulta');return html(campaignPage(await readLomadeeCampaigns(env,f)),200,{'x-robots-tag':'noindex, nofollow'});}if(p==='/admin/lomadee/rule')return await saveStatusRule(db,f,actor)?redirect('/admin/lomadee'):error('Regra duplicada ou alterada.',409);if(p==='/admin/lomadee/reconcile'){const r=await reconcileLomadee(env,[f.get('order_key')],actor);return html(page('Conciliação Lomadee','<h1>Resultado</h1><p>Novos eventos: '+r.imported+' · Duplicados: '+r.duplicates+' · Ignorados: '+r.skipped+' · Conflitos: '+r.conflicts+'</p><a href="/admin/lomadee">Voltar</a>',{admin:true}));}if(p==='/admin/lomadee/link'){await generateLomadeeLink(env,f,actor);return redirect('/admin/lomadee');}if(p==='/admin/lomadee/orders'){const r=await syncLomadeeOrders(env,f,actor);return html(page('Pedidos Lomadee','<h1>Consulta concluída</h1><p>Registros: '+r.count+' · Página '+r.page+' de '+r.totalPages+'</p>'+(r.reconciliation?'<p>Conciliação: '+e(JSON.stringify(r.reconciliation))+'</p>':'')+'<a href="/admin/lomadee">Voltar</a>',{admin:true}));}return error('Página não encontrada.',404);}catch(e){return error(/inválid|Confirme|desativada|janela|Falha|Limite/.test(e.message)?e.message:'Não foi possível consultar.',400);}}
 if(p.startsWith('/admin/integrations/')){try{
  const action=p.slice('/admin/integrations/'.length);let message='Registro salvo.';
  if(action==='platform-promotion'){if(env.APP_ENV!=='production')throw Error('Confirme ambiente de produção');await savePlatformPromotion(db,f,actor);return redirect('/admin/radar');}
  else if(action==='external-check'){if(env.APP_ENV!=='production')throw Error('Confirme ambiente de produção');await saveExternalCheck(db,f,actor);return redirect('/admin/radar');}
  else if(action==='economics'){if(env.APP_ENV!=='production')throw Error('Confirme ambiente de produção');await saveOfferEvidence(db,f,actor);return redirect('/admin/radar');}
  else if(action==='hotmart-candidate'){const mode=f.get('mode');if(!['preview','save'].includes(mode))throw Error('Modo inválido');const draft=mode==='preview'?digitalDraft(digitalCandidate(f)):(await saveDigitalCandidate(env,f,actor)).draft;return html(page('Prévia Hotmart','<h1>Rascunho digital — não publicado</h1><textarea readonly rows="14">'+e(draft)+'</textarea><p>Dados declarados pelo operador; afiliação, condições e destino exigem conferência. Nenhum envio.</p><a href="/admin/hotmart">Voltar</a>',{admin:true}));}
  else if(action==='magalu-intake'){if(f.get('mode')==='preview'){const rows=parseMagaluPromotions(f.get('rows'),f.get('source_ref'));return html(page('Prévia Magalu','<h1>Prévia da seleção promocional</h1><p>Dados fornecidos, ainda não verificados pelo sistema. Nenhum registro ou link gerado.</p>'+rows.map(r=>'<p>'+e(r.code)+' · '+e(r.title)+' · R$ '+(r.price/100).toFixed(2).replace('.',',')+' · '+r.pct+'% declarado</p>').join('')+'<a href="/admin/magalu">Voltar à central</a>',{admin:true}));}const rows=await importMagaluPromotions(env,f,actor);return html(page('Importação Magalu','<h1>Resultado da seleção</h1>'+rows.map(r=>'<p>'+e(r.code)+' · '+e(r.state==='eligible'?'Elegível para revisão':r.state==='duplicate'?'Duplicado':r.state==='blocked'?'Bloqueado':'Revisão necessária')+'</p>').join('')+'<a href="/admin/magalu">Voltar à central</a> · <a href="/admin/radar">Radar</a>',{admin:true}));}
  else if(action==='magalu-codes'){if(f.get('attested')!=='on')throw Error('Confirme origem oficial dos códigos');const rows=await findMagaluCodes(db,f.get('codes'));return html(page('Triagem Magalu','<h1>Triagem de códigos Magalu</h1><p>Sem consulta externa, sem geração de links.</p>'+rows.map(r=>'<p>'+e(r.code)+' · '+e(r.title||'')+' · '+e(r.status==='observed'?'Observação atual localizada':r.status==='ambiguous'?'Variante ambígua':'Captura ainda necessária')+'</p>').join('')+'<a href="/admin/magalu">Voltar à central</a>',{admin:true}));}
  else if(action==='magalu-batch'){if(f.get('attested')!=='on')throw Error('Confirme códigos e oportunidades autorizados');await generateMagaluBatch(env,f.getAll('observations'),actor);return redirect('/admin/magalu');}
  else if(action==='magalu-confirm'){if(f.get('attested')!=='on')throw Error('Confirme destino e atribuição');await confirmMagaluCandidate(env,f.get('observation'),actor);return redirect('/admin/magalu');}
  else if(action==='magalu-capture'){const item=magaluOffer(f);await importBatch(db,item.provider,[item],{actor,simulation:env.APP_ENV!=='production',env});return redirect('/admin/magalu');}
  else if(action==='magalu-link'){if(f.get('attested')!=='on')throw Error('Confirme link autorizado');const o=await first(db,"SELECT o.id,l.external_id FROM price_observations o JOIN listings l ON l.id=o.listing_id WHERE o.id=? AND l.provider='magalu' AND o.evidence_kind='manual_authorized'",f.get('observation'));const href=o&&magaluLinkForObservation(f.get('url'),f.get('destination'),o.external_id);if(!href)throw Error('Link inválido ou produto divergente');await saveAffiliateLink(db,o.id,href,f.get('source_ref'),actor,new Date(),env,f.get('destination'));return redirect('/admin/magalu');}
  else if(action==='meli-capture'){const item=mercadoLivreOffer(f);await importBatch(db,item.provider,[item],{actor,simulation:env.APP_ENV!=='production',env});return redirect('/admin/mercado-livre');}
  else if(action==='meli-link'){if(f.get('attested')!=='on')throw Error('Confirme o link autorizado');const o=await first(db,"SELECT o.id FROM price_observations o JOIN listings l ON l.id=o.listing_id WHERE o.id=? AND l.provider='mercado-livre' AND o.evidence_kind='manual_authorized'",f.get('observation'));if(!o)throw Error('Observação inválida');await saveAffiliateLink(db,o.id,f.get('url'),f.get('source_ref'),actor,new Date(),env);return redirect('/admin/mercado-livre');}
  else if(action==='assisted'){const item=assistedOffer(f);const result=await importBatch(db,item.provider,[item],{actor,simulation:env.APP_ENV!=='production',env});message='Importados: '+result.imported+' · Duplicados: '+result.duplicates;}
  else if(action==='import'){if(f.get('attested')!=='on')throw Error('Confirme a origem autorizada');const result=await importBatch(db,f.get('provider'),JSON.parse(f.get('items')||'[]'),{actor,simulation:env.APP_ENV!=='production',env});message='Importados: '+result.imported+' · Duplicados: '+result.duplicates;}
  else if(action==='lomadee'){const result=await runLomadee(db,env,f.get('query'),actor);message='Importados: '+result.imported+' · Duplicados: '+result.duplicates;}
  else if(action==='link'){if(f.get('attested')!=='on')throw Error('Confirme o link autorizado');await saveAffiliateLink(db,f.get('observation'),f.get('url'),f.get('source_ref'),actor,new Date(),env);}
  else if(action==='equivalence'){if(f.get('attested')!=='on')throw Error('Confirme a equivalência exata');await verifyEquivalence(db,f.get('listing'),f.get('key'),f.get('evidence'),actor);}
  else if(action==='draft'){const result=await generateDraft(db,env,f.get('observation'));return html(page('Rascunho — MaisBarato IA','<p><a href="/admin/radar">← Radar</a></p><h1>Rascunho '+(result.simulation?'simulado':'para revisão')+'</h1><textarea readonly rows="12">'+String(result.draft).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))+'</textarea><p>Nenhuma mensagem publicada.</p>',{admin:true}));}
  else return error('Página não encontrada.',404);
  return html(page('Integrações — MaisBarato IA','<p class="notice">'+message+'</p><a href="/admin/integrations">Voltar</a>',{admin:true}));
 }catch(e){return error(/inválid|limite|Confirme|desativada|janela|Falha|Limite/.test(e.message)?e.message:'Não foi possível processar.',400);}}
 if(p.startsWith('/admin/devices/')){if(!['dev','test'].includes(env.APP_ENV))return error('Simulação indisponível.',403);try{if(p==='/admin/devices/create'){const pair=await createPairing(db,f.get('name'),actor);return html(devicePage(await listDevices(db),true,pair));}if(p==='/admin/devices/state')return await deviceState(db,f.get('id'),f.get('state'),actor)?redirect('/admin/devices'):error('Dispositivo indisponível.',409);return error('Página não encontrada.',404);}catch{return error('Solicitação inválida.',400);}}
 if(p==='/admin/commercial/import'){try{if(f.get('attested')!=='on')throw Error('Confirme a origem autorizada');const result=await importCommissionReport(db,f.get('provider'),JSON.parse(f.get('items')||'[]'),f.get('source_ref'),actor,env.APP_ENV);return html(page('Importação de comissões','<h1>Resultado da importação</h1><p>Registrados: '+result.imported+' · Duplicados idênticos: '+result.duplicates+' · Conflitos ou transições inválidas: '+result.conflicts+'</p><a href="/admin/commercial">Voltar ao financeiro</a>',{admin:true}));}catch(e){return error(/inválid|Confirme|limite/.test(e.message)?e.message:'Importação interrompida. Consulte o financeiro antes de repetir.',400);}}
 if(p==='/admin/commercial/review')return error('Use a revisão editorial.',404);
 if(p.startsWith('/admin/commercial/')){try{const ok=await commercialAction(db,p.slice('/admin/commercial/'.length),f,actor);return ok?redirect('/admin/commercial'):error('Registro duplicado, alterado ou transição inválida.',409);}catch(e){return error(/inválid|limite|Confirme/.test(e.message)?e.message:'Não foi possível registrar.',400);}}
 const versionRaw=f.get('version');let version;
 try{version=integer(versionRaw,0,2147483647,'Versão');}catch{return error('Versão inválida.');}
 try{
  if(p.startsWith('/admin/queue/')){
   if(!['dev','test'].includes(env.APP_ENV))return error('Simulação indisponível.',403);
   if(p==='/admin/queue/enqueue'){
    const id=f.get('observation'),slug=f.get('community');
    if(!/^[a-f0-9]{64}$/.test(id||'')||!validSlug(slug))return error('Tarefa inválida.');
    let job;try{job=await enqueueSimulation(db,id,slug,env.APP_ENV);}catch{return error('Oferta sem revisão aprovada ou não elegível para simulação.',409);}
    if(!job)return error('Tarefa duplicada ou limite de comunidade atingido.',409);
   }else if(p==='/admin/queue/approved'){await queueApprovedSimulation(db,env.APP_ENV);
   }else if(p==='/admin/queue/step'){
    const job=await claimSimulation(db,env.APP_ENV);if(job)await finishSimulation(db,job,env.APP_ENV);
   }else if(p==='/admin/queue/cancel'){
    if(!await cancelSimulation(db,f.get('id'),env.APP_ENV))return error('Tarefa não disponível.',409);
   }else return error('Página não encontrada.',404);
   return redirect('/admin/queue?saved=1');
  }else if(p==='/admin/radar/import'){
   if(f.get('attested')!=='on')return error('Confirme a origem autorizada.');
   try{if(env.APP_ENV==='production'){await requireHistoryPolicy(db,f.get('provider'));if(f.get('provider')==='lomadee')requireLomadeeOrganization(env,f.get('external_id'),f.get('merchant'));}await storeObservation(db,f,{actor,simulation:env.APP_ENV!=='production'});}catch(e){if(/UNIQUE constraint failed/i.test(String(e)))return error('Observação já registrada.',409);if(e instanceof Error&&/inválid|limite/.test(e.message))return error(e.message);return error('Não foi possível registrar observação.',503);}
   return redirect('/admin/radar');
  }else if(p==='/admin/settings'){
   const v=settingsInput(f);if(!await mutate(db,'settings','id',1,version,v,actor,'settings.update'))return error('Configuração mudou. Reabra o painel.',409);
  }else if(p.startsWith('/admin/communities/')){
   const slug=p.slice('/admin/communities/'.length);
   if(slug==='new'){
    const values=communityInput(f,null);if(values.slug==='new')return error('Identificador reservado.',400);const keys=Object.keys(values);
    const r=await db.batch([db.prepare('INSERT OR IGNORE INTO communities('+keys.join(',')+') VALUES('+keys.map(()=>'?').join(',')+')').bind(...Object.values(values)),audit(db,actor,'community.create',values.slug)]);
    if(r[0].meta.changes!==1)return error('Identificador já existe.',409);
   }else{
    if(!validSlug(slug))return error('Comunidade inválida.');
    const prev=await first(db,'SELECT * FROM communities WHERE slug=?',slug);if(!prev)return error('Comunidade inexistente.',404);
    const v=communityInput(f,prev);delete v.slug;if(!await mutate(db,'communities','slug',slug,version,v,actor,'community.update'))return error('Registro mudou. Reabra o painel.',409);
   }
  }else if(p==='/admin/campaigns/new'){
   const v=campaignInput(f),keys=Object.keys(v);if(v.slug==='new')return error('Identificador reservado.',400);
   const r=await db.batch([db.prepare('INSERT OR IGNORE INTO campaigns('+keys.join(',')+') VALUES('+keys.map(()=>'?').join(',')+')').bind(...Object.values(v)),audit(db,actor,'campaign.create',v.slug)]);
   if(r[0].meta.changes!==1)return error('Campanha já existe.',409);
  }else if(p.startsWith('/admin/campaigns/')){
   const slug=p.slice('/admin/campaigns/'.length),status=f.get('status');
   if(!validSlug(slug)||!['active','paused','archived'].includes(status))return error('Campanha inválida.');
   if(!await mutate(db,'campaigns','slug',slug,version,{status},actor,'campaign.update'))return error('Campanha inexistente ou alterada.',409);
  }else if(p.startsWith('/admin/providers/')){
   const slug=p.slice('/admin/providers/'.length),status=f.get('status');
   if(!validSlug(slug)||!['pending','review','paused'].includes(status))return error('Provedor inválido.');
   const notes=f.get('notes')||'';textField(notes,0,500,'Observação');
   if(!await mutate(db,'providers','slug',slug,version,{status,notes},actor,'provider.update'))return error('Provedor inexistente ou alterado.',409);
  }else return error('Página não encontrada.',404);
 }catch(err){if(err instanceof Error&&/inválid|limite|Confirme|Horários|Preencha|Escolha|Faixa/.test(err.message))return error(err.message);return error('Não foi possível salvar. Nenhuma confirmação disponível.',503);}
 return redirect('/admin?saved=1');
}
export default {
 async scheduled(controller,env,ctx){ctx.waitUntil((async()=>{const resolved=await resolveLomadeeRegistry(env),now=new Date(controller.scheduledTime);const researchOnly=now.getUTCMinutes()!==0||now.getUTCHours()%2!==0;await autoAdCycle(resolved,now,(...args)=>globalThis.fetch(...args),undefined,researchOnly);await telegramDispatch(resolved,now,(...args)=>globalThis.fetch(...args)).catch(()=>{});if(!researchOnly)await scheduledCycle(resolved,now);})());},
 async fetch(req,env,ctx){
  const url=new URL(req.url),p=url.pathname;
  try{
   if(['/', '/robots.txt','/sitemap.xml','/privacidade'].includes(p)||p.startsWith('/entrar/'))env=await publicEnvironment(env);
   if(p==='/health'&&req.method==='GET'){if(!await first(env.DB,'SELECT id FROM settings WHERE id=1'))return error('Banco indisponível.',503);return new Response(JSON.stringify({ok:true,version:'0.49.2',commercial:false,categoryAI:aiCategoryEnabled(env),magaluResearch:env.MAGALU_RESEARCH_ENABLED==='true'||env.MAGALU_RESEARCH_ENABLED===true}),{headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}});}
   if(p==='/robots.txt'&&req.method==='GET')return new Response(launchReady(env)?'User-agent: *\nDisallow: /admin\nDisallow: /api/\nDisallow: /entrar/\nSitemap: '+canonicalOrigin(env.PUBLIC_ORIGIN)+'/sitemap.xml\n':'User-agent: *\nDisallow: /\n',{headers:{'content-type':'text/plain; charset=utf-8'}});
   if(p==='/sitemap.xml'&&req.method==='GET')return launchReady(env)?new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+e(canonicalOrigin(env.PUBLIC_ORIGIN))+'/</loc></url></urlset>',{headers:{'content-type':'application/xml; charset=utf-8'}}):error('Não publicado.',404);
   if(p==='/favicon.svg'&&req.method==='GET')return new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="#12683a"/><path d="M14 43V21h7l11 13 11-13h7v22h-8V32l-10 11-10-11v11z" fill="#fff"/></svg>',{headers:{'content-type':'image/svg+xml','cache-control':'public,max-age=86400','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'"}});

   if(p==='/privacidade'&&req.method==='GET'){const priv=privacyConfig(env);return html(page('Privacidade — MaisBarato IA','<h1>Privacidade e transparência</h1><div class="card"><p>Não exigimos cadastro para escolher uma comunidade. Nesta versão, registramos contagens agregadas de visitas e cliques por dia e código de campanha, sem coletar números de telefone ou conteúdo das conversas.</p><p>Ao entrar em um grupo, você será direcionado ao WhatsApp ou ao Telegram, conforme sua escolha, e estará sujeito às regras e políticas desse aplicativo. Podemos receber comissões de afiliados; não realizamos o checkout.</p>'+(priv?'<p>Responsável: '+e(priv.controller)+'. Contato para solicitações de privacidade: '+e(priv.email)+'.</p>':'<p>Política preliminar: identificação e contato pendentes.</p>')+'<p>As contagens servem para medir aquisição. Solicitações administrativas, registros de segurança e dados de operação são acessíveis somente a usuários autorizados. A landing utiliza fotografias ilustrativas hospedadas na Pexels; o navegador carrega essas imagens diretamente, sem enviar o endereço da página como referência. A Pexels e demais serviços externos seguem políticas próprias.</p></div>',{noindex:true}));}
   if(p.startsWith('/o/')&&(req.method==='GET'||req.method==='HEAD')){const r=await adRedirect(req,env,url,()=>recordAllowed(req,env));if(r.count)background(ctx,r.count);return r.response;}
   if(p.startsWith('/api/devices/'))return await deviceAPI(req,env,p);
   if(p==='/admin'||p.startsWith('/admin/'))return await admin(req,env,ctx,url);
   if(p==='/'&&req.method==='GET'){
    const campaign=await recordCampaign(env.DB,campaignKey(url.searchParams.get('utm_campaign')||url.searchParams.get('ref')));
    const groups=env.APP_ENV==='production'&&!launchReady(env)?[]:(await all(env.DB,"SELECT slug,name,kind,description,icon,status,invite_url,invite_verified,admins_confirmed,telegram_url FROM communities WHERE status='active' AND invite_verified=1 AND admins_confirmed=1 ORDER BY featured DESC,sort_order,slug")).filter(publicEligible);
    if(!/bot|crawler|spider|preview/i.test(req.headers.get('user-agent')||'')&&!req.headers.get('purpose')&&!url.searchParams.has('q')&&await recordAllowed(req,env))background(ctx,event(env.DB,'landing_view','',campaign));
    return html(landing(groups,campaign,(url.searchParams.get('q')||'').slice(0,80),!launchReady(env),launchReady(env)?canonicalOrigin(env.PUBLIC_ORIGIN):null),200,{'content-security-policy':headers['content-security-policy'].replace("form-action 'self'","form-action 'self' https://chat.whatsapp.com https://t.me").replace("img-src 'self'","img-src 'self' https://images.pexels.com")});
   }
   if(p.startsWith('/entrar/')&&req.method==='POST'){
    if(env.APP_ENV==='production'&&!launchReady(env))return error('Comunidades ainda não publicadas.',404);
    const slug=p.slice(8);if(!validSlug(slug))return error('Comunidade não encontrada.',404);
    let f;try{f=await form(req);}catch{return error('Solicitação inválida.');}
    const g=await first(env.DB,'SELECT * FROM communities WHERE slug=?',slug);
    if(!g||!publicEligible(g))return error('Esta comunidade está indisponível no momento.',404);
    // Telegram clicks share the click event, attributed as "<slug>@telegram".
    const tg=f.get('channel')==='telegram'?telegramUrl(g.telegram_url):null;if(f.get('channel')==='telegram'&&!tg)return error('Esta comunidade ainda não tem grupo no Telegram.',404);
    if(await recordAllowed(req,env))background(ctx,event(env.DB,'community_click',tg?slug+'@telegram':slug,await recordCampaign(env.DB,campaignKey(f.get('campaign')))));
    return redirect(tg||inviteUrl(g.invite_url));
   }
   return error('Página não encontrada.',404);
  }catch{return error('Serviço temporariamente indisponível.',503);}
 }
};
