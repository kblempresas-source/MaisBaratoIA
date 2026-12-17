import {inWindow,integer,textField} from './domain.js';
import {runLomadee} from './providers.js';
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
const run=(db,s,...p)=>db.prepare(s).bind(...p).run();
export async function listHunts(db){return all(db,'SELECT * FROM hunt_queries ORDER BY provider,query LIMIT 100');}
export async function changeHunt(db,f,actor,now=new Date()){
 const action=f.get('action');let stmt,id=crypto.randomUUID();
 if(action==='create'){
  // No phantom scheduler integrations; only the implemented and documented catalog connector is selectable.
  if(f.get('provider')!=='lomadee')throw Error('Provedor inválido');
  const query=textField(f.get('query'),2,100,'Busca'),interval=integer(f.get('interval_minutes'),15,1440,'Intervalo');
  stmt=db.prepare("INSERT OR IGNORE INTO hunt_queries(id,provider,query,interval_minutes,next_due) SELECT ?,'lomadee',?,?,? WHERE (SELECT COUNT(*) FROM hunt_queries)<100").bind(id,query,interval,now.toISOString());
 }else if(action==='toggle'){
  id=textField(f.get('id'),36,36,'Identificador');const version=integer(f.get('version'),1,2147483647,'Versão');
  stmt=db.prepare('UPDATE hunt_queries SET enabled=?,version=version+1 WHERE id=? AND version=?').bind(+(f.get('enabled')==='on'),id,version);
 }else throw Error('Ação inválida');
 const r=await db.batch([stmt,db.prepare('INSERT INTO audit_log(id,actor,action,entity) SELECT ?,?,?,? WHERE changes()=1').bind(crypto.randomUUID(),actor,'hunt.'+action,id)]);return r[0].meta.changes===1;
}
export async function purgeExpiredCatalog(db,now=new Date()){
 // Policy maintenance only. Never delete synthetic records or finance/audit events.
 const rows=await all(db,`SELECT o.id FROM price_observations o JOIN listings l ON l.id=o.listing_id LEFT JOIN provider_policies p ON p.provider=l.provider
 WHERE o.evidence_kind='manual_authorized' AND (COALESCE(p.history_allowed,0)<>1 OR COALESCE(p.retention_days,0)=0 OR datetime(o.observed_at)<=datetime(?,'-'||p.retention_days||' days')) LIMIT 50`,now.toISOString());
 if(!rows.length)return 0;
 const ids=rows.map(r=>r.id),marks=ids.map(()=>'?').join(',');
 // The selected records are rechecked by a stable ID list in one atomic transaction; no real send jobs exist.
 const statements=[
  db.prepare('DELETE FROM publication_events WHERE job_id IN(SELECT id FROM publication_jobs WHERE observation_id IN('+marks+'))').bind(...ids),
  ...['publication_jobs','affiliate_links','editorial_reviews','ai_drafts','analyses'].map(t=>db.prepare('DELETE FROM '+t+' WHERE observation_id IN('+marks+')').bind(...ids)),
  db.prepare("DELETE FROM price_observations WHERE evidence_kind='manual_authorized' AND id IN("+marks+")").bind(...ids),
  db.prepare('DELETE FROM equivalence_keys WHERE listing_id NOT IN(SELECT listing_id FROM price_observations)').bind(),
  db.prepare('DELETE FROM listings WHERE id NOT IN(SELECT listing_id FROM price_observations)').bind(),
  db.prepare('INSERT INTO audit_log(id,actor,action,entity) VALUES(?,?,?,?)').bind(crypto.randomUUID(),'system','catalog.retention.purge',String(rows.length))];
 await db.batch(statements);return rows.length;
}
export async function scheduledCycle(env,now=new Date(),fetcher=fetch){
 const db=env.DB;if(env.APP_ENV!=='production')return {state:'disabled'};
 // Retention is maintenance, not commercial collection; allowed outside operating hours.
 await run(db,"DELETE FROM hotmart_candidates WHERE expires_at<=? OR NOT EXISTS(SELECT 1 FROM provider_policies p WHERE p.provider='hotmart' AND p.catalog=1 AND p.history_allowed=1 AND p.retention_days>0 AND p.links=1 AND p.channel_allowed=1 AND p.verified_at IS NOT NULL AND datetime(hotmart_candidates.checked_at)>datetime(?,'-'||p.retention_days||' days'))",now.toISOString(),now.toISOString());
 const purged=await purgeExpiredCatalog(db,now);
 if(env.COMMERCIAL_ENABLED!=='true')return {state:'disabled',purged};
 const s=await first(db,'SELECT * FROM settings WHERE id=1');
 if(!inWindow(s,now))return {state:'outside_window',purged};
 const interval=Math.max(15,s.interval_minutes||15),slot=new Date(Math.floor(now.getTime()/(interval*60000))*interval*60000).toISOString(),id=crypto.randomUUID();
 const lock=await run(db,"INSERT OR IGNORE INTO scheduler_runs(id,slot,started_at,status) VALUES(?,?,?,'running')",id,slot,now.toISOString());
 if(lock.meta.changes!==1)return {state:'duplicate_slot',purged};
 let status='done',detail='idle';
 try{
  const q=await first(db,"SELECT * FROM hunt_queries WHERE enabled=1 AND next_due<=? AND provider='lomadee' ORDER BY next_due,id LIMIT 1",now.toISOString());
  if(q){
   const claim=await run(db,"UPDATE hunt_queries SET next_due=?,last_status='running',version=version+1 WHERE id=? AND version=? AND enabled=1",new Date(now.getTime()+q.interval_minutes*60000).toISOString(),q.id,q.version);
   if(claim.meta.changes===1){try{const result=await runLomadee(db,env,q.query,'scheduler',now,fetcher);detail='imported:'+result.imported;await run(db,"UPDATE hunt_queries SET last_status='done' WHERE id=?",q.id);}catch{status='failed';detail='provider_failure';await run(db,"UPDATE hunt_queries SET last_status='failed',next_due=? WHERE id=?",new Date(now.getTime()+3600000).toISOString(),q.id);}}
  }
 }catch{status='failed';detail='scheduler_failure';}
 await run(db,'UPDATE scheduler_runs SET status=?,detail=? WHERE id=?',status,detail,id);return {state:status,detail,purged};
}
