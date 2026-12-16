import {providerKeys,integer,textField,localParts} from './domain.js';
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const run=(db,s,...p)=>db.prepare(s).bind(...p).run();
const date=v=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)throw Error('Data inválida');return v};
const allowed=(v,keys)=>{if(!keys.includes(v))throw Error('Opção inválida');return v;};
const text=(v,max,label)=>textField(v??'',1,max,label);
export async function commercialAction(db,action,f,actor){
 const g=k=>f.get(k);let stmt,id=crypto.randomUUID(),entity=id;
 if(action==='commission'){
  const provider=allowed(g('provider'),providerKeys),reference=text(g('reference'),120,'Referência'),state=allowed(g('state'),['pending','approved','reversed','received']),amount=integer(g('amount_cents'),0,100000000,'Comissão');
  const source=text(g('source_ref'),300,'Origem'),day=date(g('date')),order=g('order_cents')?integer(g('order_cents'),0,100000000,'Venda'):null;
  if(g('attested')!=='on')throw Error('Confirme o relatório autorizado');
  // One state event per provider/transaction. Received/reversed require a preceding approved event, with the same amount.
  stmt=db.prepare(`INSERT OR IGNORE INTO commission_events(id,provider,reference,occurred_at,state,amount_cents,order_cents,source_ref)
   SELECT ?,?,?,?,?,?,?,? WHERE (? IN('pending','approved') OR EXISTS(SELECT 1 FROM commission_events WHERE provider=? AND reference=? AND state='approved' AND amount_cents=? AND occurred_at<=?))
   AND NOT EXISTS(SELECT 1 FROM commission_events WHERE provider=? AND reference=? AND state='reversed')
   AND (?<>'pending' OR NOT EXISTS(SELECT 1 FROM commission_events WHERE provider=? AND reference=? AND state='approved'))`).bind(id,provider,reference,day,state,amount,order,source,state,provider,reference,amount,day,provider,reference,state,provider,reference);
 }else if(action==='expense'){
  stmt=db.prepare('INSERT OR IGNORE INTO expenses(id,reference,date,category,amount_cents,note) VALUES(?,?,?,?,?,?)').bind(id,text(g('reference'),120,'Referência'),date(g('date')),allowed(g('category'),['infra','ai','energy','phone','labor','tax','other']),integer(g('amount_cents'),1,100000000,'Despesa'),text(g('note'),300,'Descrição'));
 }else if(action==='demand'){
  stmt=db.prepare('INSERT INTO demand_requests(id,title,category,max_cents) VALUES(?,?,?,?)').bind(id,text(g('title'),160,'Produto'),text(g('category'),100,'Categoria'),g('max_cents')?integer(g('max_cents'),1,100000000,'Preço'):null);
 }else if(action==='calendar'){
  stmt=db.prepare('INSERT INTO commercial_calendar(id,title,date,note) VALUES(?,?,?,?)').bind(id,text(g('title'),120,'Campanha'),date(g('date')),text(g('note'),500,'Descrição'));
 }else if(action==='demand-state'||action==='calendar-state'){
  entity=text(g('id'),80,'Identificador');const table=action==='demand-state'?'demand_requests':'commercial_calendar',states=action==='demand-state'?['open','done','archived']:['planned','done','cancelled'];
  stmt=db.prepare('UPDATE '+table+' SET state=? WHERE id=?').bind(allowed(g('state'),states),entity);
 }else if(action==='policy'){
  entity=allowed(g('provider'),providerKeys);const v=integer(g('version'),1,2147483647,'Versão');const flags=['catalog','links','reports','channel_allowed','history_allowed','ai_allowed'].map(k=>+(g(k)==='on'));
  const evidence=g('evidence')?.trim()||'',verified=g('verified_at')||null;
  if(flags.some(Boolean)&&(!evidence||!verified))throw Error('Confirme data e evidência das permissões');
  if(verified)date(verified);
  if(evidence.length>500)throw Error('Evidência fora do limite');
  const retention=flags[4]?integer(g('retention_days'),1,365,'Retenção'):0;
  const hosts=(g('affiliate_hosts')||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);if(hosts.length>20||hosts.some(x=>!(/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(x)&&x.length<=100)))throw Error('Domínios inválidos');
  stmt=db.prepare('UPDATE provider_policies SET catalog=?,links=?,reports=?,channel_allowed=?,history_allowed=?,ai_allowed=?,affiliate_hosts=?,retention_days=?,verified_at=?,evidence=?,version=version+1 WHERE provider=? AND version=?').bind(...flags,[...new Set(hosts)].join(','),retention,verified,evidence,entity,v);
 }else if(action==='ai-settle'){
  entity=text(g('id'),36,'Reserva');const cost=integer(g('actual_cents'),0,100000000,'Custo');text(g('source_ref'),300,'Comprovante');if(g('attested')!=='on')throw Error('Confirme o custo real');
  stmt=db.prepare("UPDATE ai_reservations SET actual_cents=?,state='settled' WHERE id=? AND state IN('reserved','uncertain')").bind(cost,entity);
 }else if(action==='review'){
  const oid=text(g('observation'),80,'Observação'),group=text(g('community'),64,'Comunidade'),state=allowed(g('state'),['draft','approved','rejected']),content=text(g('content'),2500,'Texto');
  // Approval is editorial only; does not authorize publication or create affiliate links.
  const v=integer(g('version'),0,2147483647,'Versão');entity=oid+':'+group;
  if(v===0)stmt=db.prepare('INSERT OR IGNORE INTO editorial_reviews(id,observation_id,group_slug,content,state,reviewer) VALUES(?,?,?,?,?,?)').bind(id,oid,group,content,state,actor);
  else stmt=db.prepare("UPDATE editorial_reviews SET content=?,state=?,reviewer=?,version=version+1,updated_at=datetime('now') WHERE observation_id=? AND group_slug=? AND version=?").bind(content,state,actor,oid,group,v);
 }else throw Error('Ação inválida');
 const r=await db.batch([stmt,db.prepare('INSERT INTO audit_log(id,actor,action,entity) SELECT ?,?,?,? WHERE changes()=1').bind(crypto.randomUUID(),actor,'commercial.'+action,entity)]);
 return r[0].meta.changes===1;
}
export async function commercialData(db){
 const [finance,costs,demands,calendar,policies,reviews,reservations]=await Promise.all([
 all(db,`SELECT provider,reference,MAX(CASE WHEN state='approved' THEN amount_cents ELSE 0 END) approved,MAX(CASE WHEN state='reversed' THEN amount_cents ELSE 0 END) reversed,MAX(CASE WHEN state='received' THEN amount_cents ELSE 0 END) received,MAX(CASE WHEN state='pending' THEN amount_cents ELSE 0 END) pending FROM commission_events GROUP BY provider,reference`),
 all(db,'SELECT category,SUM(amount_cents) amount FROM expenses GROUP BY category'),
 all(db,'SELECT * FROM demand_requests ORDER BY updated_at DESC LIMIT 100'),all(db,'SELECT * FROM commercial_calendar ORDER BY date LIMIT 100'),all(db,'SELECT * FROM provider_policies ORDER BY provider'),all(db,'SELECT r.*,l.title FROM editorial_reviews r JOIN price_observations o ON o.id=r.observation_id JOIN listings l ON l.id=o.listing_id ORDER BY r.updated_at DESC LIMIT 50'),all(db,'SELECT * FROM ai_reservations ORDER BY created_at DESC LIMIT 100')]);
 const sums=finance.reduce((s,x)=>({approved:s.approved+x.approved-x.reversed,received:s.received+x.received,pending:s.pending+(x.approved||x.reversed?0:x.pending),reversed:s.reversed+x.reversed}),{approved:0,received:0,pending:0,reversed:0});
 const expense=costs.reduce((n,x)=>n+x.amount,0);return {sums,expense,net:sums.approved-expense,finance,costs,demands,calendar,policies,reviews,reservations};
}
export async function reserveAI(db,id,maxCents,now=new Date()){
 if(!Number.isSafeInteger(maxCents)||maxCents<1)throw Error('Reserva inválida');
 const month=localParts(now).date.slice(0,7);
 const r=await run(db,`INSERT OR IGNORE INTO ai_reservations(id,month,max_cents) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM settings WHERE id=1 AND enabled=1 AND monthly_budget_cents >= ? + (SELECT COALESCE(SUM(CASE WHEN state='settled' THEN actual_cents WHEN state IN('reserved','uncertain') THEN max_cents ELSE 0 END),0) FROM ai_reservations WHERE month=?))`,id,month,maxCents,maxCents,month);
 return r.meta.changes===1;
}
export async function settleAI(db,id,actual){
 if(!Number.isSafeInteger(actual)||actual<0)throw Error('Custo inválido');
 // Record actual cost even if it exceeded estimate; future reservations remain blocked by budget.
 return (await run(db,"UPDATE ai_reservations SET actual_cents=?,state='settled' WHERE id=? AND state IN('reserved','uncertain')",actual,id)).meta.changes===1;
}
export async function markAIUncertain(db,id){return (await run(db,"UPDATE ai_reservations SET state='uncertain' WHERE id=? AND state='reserved'",id)).meta.changes===1;}
