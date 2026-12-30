import {radar} from './catalog.js';
import {inWindow,integer,textField} from './domain.js';
import {verifiedHostUrl} from './providers.js';
import {requireLomadeeOrganization} from './lomadee-scope.js';
import {reconcileLomadee,statusRules} from './reconcile.js';
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
const run=(db,s,...p)=>db.prepare(s).bind(...p).run();
const keyPattern=/^[a-zA-Z0-9_-]{1,100}$/;
const key=v=>typeof v==='string'&&keyPattern.test(v)?v:(()=>{throw Error('Identificador inválido');})();
const date=v=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)throw Error('Data inválida');return v;};
async function request(apiKey,path,params,body,fetcher){
 if(typeof apiKey!=='string'||!apiKey||apiKey.length>512)throw Error('Integração desativada');
 if(!['/affiliate/orders','/affiliate/channels','/affiliate/shortener/url'].includes(path))throw Error('Endpoint inválido');
 const u=new URL(path,'https://api.lomadee.com.br');for(const [k,v] of Object.entries(params||{}))u.searchParams.set(k,String(v));
 const res=await fetcher(u.href,{method:body?'POST':'GET',headers:{'x-api-key':apiKey,accept:'application/json',...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!res.ok)throw Error('provider_http_'+res.status);
 const reader=res.body?.getReader();if(!reader)throw Error('provider_empty');
 let n=0;const chunks=[];try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>512000){await reader.cancel();throw Error('provider_limit');}chunks.push(value);}}finally{reader.releaseLock();}
 const data=new Uint8Array(n);let off=0;for(const c of chunks){data.set(c,off);off+=c.length;}return JSON.parse(new TextDecoder().decode(data));
}
async function gate(env,kind,now){
 if(env.APP_ENV!=='production'||env.COMMERCIAL_ENABLED!=='true'||env['LOMADEE_'+kind.toUpperCase()+'_ENABLED']!=='true'||!env.LOMADEE_API_KEY)throw Error('Integração desativada');
 const p=await first(env.DB,"SELECT * FROM provider_policies WHERE provider='lomadee'");
 if(!p?.verified_at||!p.evidence||!(kind==='links'?p.links&&p.channel_allowed&&p.catalog&&p.history_allowed&&p.retention_days:p.reports))throw Error('Confirme permissões da Lomadee');
 if(!inWindow(await first(env.DB,'SELECT * FROM settings WHERE id=1'),now))throw Error('Fora da janela operacional');
 return p;
}
async function begin(db,kind,now){
 const id=crypto.randomUUID(),at=now.toISOString();
 const r=await run(db,"INSERT INTO lomadee_api_runs(id,operation,started_at,state) SELECT ?,?,?,'running' WHERE NOT EXISTS(SELECT 1 FROM lomadee_api_runs WHERE operation=? AND started_at>?)",id,kind,at,kind,new Date(now.getTime()-60000).toISOString());
 if(r.meta.changes!==1)throw Error('Limite de consultas: aguarde um minuto');return id;
}
const end=(db,id,state,count=0)=>run(db,'UPDATE lomadee_api_runs SET state=?,count=? WHERE id=?',state,count,id);
export function selectShortLink(body,channelId,hosts){
 // The published schema exposes channel results; only accept an exact configured channel and a single URL.
 if(!Array.isArray(body))throw Error('Resposta inválida');
 const matches=body.filter(x=>x&&x.availableChannel&&x.availableChannel.id===channelId);
 if(matches.length!==1||!Array.isArray(matches[0].shortUrls)||matches[0].shortUrls.length!==1)throw Error('Canal ou link ambíguo');
 const href=verifiedHostUrl(matches[0].shortUrls[0],hosts);
 if(!href)throw Error('Domínio de link inválido');return href;
}
export async function generateLomadeeLink(env,f,actor,now=new Date(),fetcher=fetch){
 const db=env.DB,p=await gate(env,'links',now),oid=textField(f.get('observation'),1,80,'Observação'),org=key(f.get('organization')),channel=key(env.LOMADEE_CHANNEL_ID);
 if(f.get('attested')!=='on')throw Error('Confirme produto, marca, campanha e canal');
 const dest=verifiedHostUrl(f.get('destination'),env.LOMADEE_DESTINATION_HOSTS||'');
 if(!dest)throw Error('Destino inválido');
 const row=await first(db,"SELECT o.*,l.provider,l.external_id,l.merchant FROM price_observations o JOIN listings l ON l.id=o.listing_id WHERE o.id=?",oid);
 if(!row||row.provider!=='lomadee'||row.evidence_kind!=='manual_authorized'||row.available!==1||!row.external_id.startsWith(org+':')||Date.parse(row.observed_at)>now.getTime()||Date.parse(row.observed_at)<now.getTime()-Math.min(6*3600000,p.retention_days*86400000)||(row.expires_at&&Date.parse(row.expires_at)<=now.getTime()))throw Error('Observação inválida ou expirada');
 requireLomadeeOrganization(env,row.external_id,row.merchant);
 const opportunity=(await radar(db,now,oid)).find(x=>x.o.id===oid);
 if(!opportunity?.analysis.eligible||opportunity.analysis.simulation)throw Error('Confirme economia objetiva antes de gerar link');
 const existing=await first(db,'SELECT state,short_url FROM lomadee_link_requests WHERE observation_id=?',oid);
 if(existing)return {state:existing.state,href:existing.short_url};
 const id=await begin(db,'links',now),at=now.toISOString(),tracking=crypto.randomUUID().replaceAll('-','');
 try{
  const channels=await request(env.LOMADEE_API_KEY,'/affiliate/channels',{},null,fetcher);
  if(!Array.isArray(channels.data)||!channels.data.some(x=>x.id===channel&&x.active===true))throw Error('Canal inválido');
  const reserved=await run(db,"INSERT OR IGNORE INTO lomadee_link_requests(observation_id,channel_id,organization_id,destination,state,tracking_id,created_at,updated_at) VALUES(?,?,?,?,'requested',?,?,?)",oid,channel,org,dest,tracking,at,at);
  if(reserved.meta.changes!==1)throw Error('Solicitação duplicada');
  try{
   const result=await request(env.LOMADEE_API_KEY,'/affiliate/shortener/url',{}, {organizationId:org,type:'Custom',url:dest,mdasc:tracking},fetcher);
   const href=selectShortLink(result,channel,p.affiliate_hosts);
   // Candidate only: the existing affiliate link verification/review remains mandatory.
   await db.batch([db.prepare("UPDATE lomadee_link_requests SET short_url=?,state='candidate',updated_at=? WHERE observation_id=? AND state='requested'").bind(href,at,oid),db.prepare('INSERT INTO audit_log(id,actor,action,entity) VALUES(?,?,?,?)').bind(crypto.randomUUID(),actor,'lomadee.link.candidate',oid)]);
   await end(db,id,'done',1);return {state:'candidate',href};
  }catch(e){await run(db,"UPDATE lomadee_link_requests SET state='uncertain',updated_at=? WHERE observation_id=? AND state='requested'",at,oid);throw e;}
 }catch{await end(db,id,'failed');throw Error('Falha Lomadee; confira o estado antes de repetir');}
}
function rawAmount(v){if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>1000000000||!/^\d+(?:\.\d{1,2})?$/.test(String(v)))throw Error('Valor inválido');return String(v);}
export function normalizeOrders(body,page,unit='unknown'){
 if(!['unknown','cents','brl'].includes(unit)||!Array.isArray(body?.data)||body.data.length>30||!Number.isInteger(body.meta?.totalPages)||body.meta.totalPages<0||body.meta.page!==page)throw Error('Resposta inválida');
 const rows=body.data.map(wrapper=>{
  const x=wrapper?.data??wrapper;
  const id=key(x?.id),org=key(x?.organizationId),status=key(x?.status),commissionStatus=key(x?.commissionStatus);
  const day=typeof x.createdAt==='string'?date(x.createdAt.slice(0,10)):date('');
  const value=rawAmount(x.value),commission=rawAmount(x.commission);
  if(unit==='cents'&&(!Number.isInteger(x.value)||!Number.isInteger(x.commission)))throw Error('Unidade inválida');
  // No customer details, item names, raw response or inferred payment status are retained.
  return {id,org,status,commissionStatus,day,value,commission,unit};
 });
 if(new Set(rows.map(x=>x.org+':'+x.id)).size!==rows.length)throw Error('Pedido duplicado na página');
 return {rows,totalPages:body.meta.totalPages};
}
export async function syncLomadeeOrders(env,f,actor,now=new Date(),fetcher=fetch){
 const db=env.DB;await gate(env,'orders',now);
 const from=date(f.get('from')),to=date(f.get('to')),page=integer(f.get('page'),1,10000,'Página');
 if(to<from||Date.parse(to)-Date.parse(from)>31*86400000||to>now.toISOString().slice(0,10))throw Error('Período inválido');
 const unit=env.LOMADEE_ORDER_UNIT||'unknown';if(!['unknown','cents','brl'].includes(unit))throw Error('Unidade inválida');
 const id=await begin(db,'orders',now);
 try{
  const body=await request(env.LOMADEE_API_KEY,'/affiliate/orders',{from,to,page,limit:30},null,fetcher),result=normalizeOrders(body,page,unit),at=now.toISOString();
  if(result.rows.some(x=>x.day<from||x.day>to))throw Error('Data inválida');
  const stmts=result.rows.map(x=>db.prepare("INSERT INTO lomadee_order_snapshots(order_key,organization_id,order_status,commission_status,value_raw,commission_raw,unit,order_date,fetched_at) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(order_key) DO UPDATE SET order_status=excluded.order_status,commission_status=excluded.commission_status,value_raw=excluded.value_raw,commission_raw=excluded.commission_raw,unit=excluded.unit,order_date=excluded.order_date,fetched_at=excluded.fetched_at WHERE excluded.fetched_at>=lomadee_order_snapshots.fetched_at").bind(x.org+':'+x.id,x.org,x.status,x.commissionStatus,x.value,x.commission,x.unit,x.day,at));
  await db.batch([...stmts,db.prepare('INSERT INTO audit_log(id,actor,action,entity) VALUES(?,?,?,?)').bind(crypto.randomUUID(),actor,'lomadee.orders.sync',id)]);
  await end(db,id,'done',result.rows.length);
  const summary={count:result.rows.length,totalPages:result.totalPages,page};
  if(env.LOMADEE_RECONCILE_ENABLED==='true'&&result.rows.length){try{summary.reconciliation=await reconcileLomadee(env,result.rows.map(x=>x.org+':'+x.id),actor,now);}catch{summary.reconciliation={error:'reconciliation_failed'};}}
  return summary;
 }catch{await end(db,id,'failed');throw Error('Falha Lomadee; nenhum recebimento inferido');}
}
export async function lomadeeData(db){
 const p=await first(db,"SELECT * FROM provider_policies WHERE provider='lomadee'");
 return {rules:p?.reports?await statusRules(db):[],links:p?.links&&p?.channel_allowed?await all(db,'SELECT observation_id,state,short_url FROM lomadee_link_requests ORDER BY created_at DESC LIMIT 50'):[],orders:p?.reports?await all(db,'SELECT order_key,organization_id,order_status,commission_status,value_raw,commission_raw,unit,order_date FROM lomadee_order_snapshots ORDER BY order_date DESC,order_key LIMIT 100'):[],runs:await all(db,'SELECT operation,started_at,state,count FROM lomadee_api_runs ORDER BY started_at DESC LIMIT 20')};
}
