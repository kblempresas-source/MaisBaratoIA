import {radar} from './catalog.js';
import {comparisonFor,comparisonCurrent} from './offer-comparison.js';
import {inWindow,publicEligible,localParts} from './domain.js';
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const run=(db,s,...p)=>db.prepare(s).bind(...p).run();
const event=(db,id,action,now,detail='')=>db.prepare('INSERT INTO publication_events(id,job_id,action,created_at,detail) SELECT ?,?,?,?,? WHERE changes()=1').bind(crypto.randomUUID(),id,action,now,detail);
const safeEnv=env=>['dev','test'].includes(env);
const iso=d=>d.toISOString();
export async function enqueueSimulation(db,observationId,slug,env,now=new Date()){
 if(!safeEnv(env))throw Error('Simulação desabilitada neste ambiente.');
 const row=(await radar(db,now)).find(r=>r.o.id===observationId);
 if(!row||!row.analysis.simulation||!row.groups.includes(slug))throw Error('Oportunidade não elegível.');
 const g=await first(db,'SELECT * FROM communities WHERE slug=?',slug),s=await first(db,'SELECT * FROM settings WHERE id=1');
 if(!g||!s||!publicEligible(g)||!inWindow(s,now))throw Error('Comunidade indisponível.');
 const expiry=new Date(Math.min(Date.parse(row.o.observed_at)+6*3600000,row.o.expires_at?Date.parse(row.o.expires_at):Infinity));
 if(expiry<=now)throw Error('Oportunidade expirada.');
 const review=await first(db,"SELECT version,content FROM editorial_reviews WHERE observation_id=? AND group_slug=? AND state='approved'",observationId,slug);
 if(!review||!review.content.startsWith('[SIMULAÇÃO — NÃO ENVIAR]'))throw Error('Revisão aprovada necessária.');
 if(!comparisonCurrent(review.content,await comparisonFor(db,row.o,now)))throw Error('Comparação desatualizada.');
 const at=iso(now),id=crypto.randomUUID(),payload=review.content;
 // The WHERE checks versions inside the atomic insertion and bounds outstanding jobs. Confirmation is not real delivery.
 const stmt=db.prepare(`INSERT OR IGNORE INTO publication_jobs(id,observation_id,community_slug,community_version,settings_version,payload,not_before,expires_at,created_at,updated_at,review_version)
 SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM editorial_reviews WHERE observation_id=? AND group_slug=? AND state='approved' AND version=? AND content=?) AND EXISTS(SELECT 1 FROM communities WHERE slug=? AND version=? AND status='active' AND invite_verified=1 AND admins_confirmed=1)
 AND EXISTS(SELECT 1 FROM settings WHERE id=1 AND version=? AND enabled=1)
 AND NOT EXISTS(SELECT 1 FROM publication_jobs j JOIN price_observations p ON p.id=j.observation_id WHERE j.community_slug=? AND (p.listing_id=? OR EXISTS(SELECT 1 FROM equivalence_keys a JOIN equivalence_keys b ON a.equivalence_key=b.equivalence_key JOIN listings l ON l.id=a.listing_id JOIN listings k ON k.id=b.listing_id WHERE a.listing_id=p.listing_id AND b.listing_id=? AND l.condition=k.condition)) AND j.created_at>=? AND j.status NOT IN ('cancelled','expired'))
 AND (SELECT COUNT(*) FROM publication_jobs WHERE community_slug=? AND created_at>=? AND status NOT IN('cancelled','expired')) < ?`).bind(id,observationId,slug,g.version,s.version,payload,at,iso(expiry),at,at,review.version,observationId,slug,review.version,payload,slug,g.version,s.version,slug,row.o.listing_id,row.o.listing_id,iso(new Date(now.getTime()-g.cooldown_hours*3600000)),slug,localDayStart(now),g.daily_limit);
 const r=await db.batch([stmt,event(db,id,'queued',at)]);
 return r[0].meta.changes===1?id:null;
}
function localDayStart(now){
 // Campo Grande fixed UTC-04 for the current supported zone; derive offset via Intl to tolerate future changes.
 const parts=localParts(now),wall=Date.parse(parts.date+'T00:00:00.000Z');
 const localNow=Date.parse(parts.date+'T'+String(Math.floor(parts.minute/60)).padStart(2,'0')+':'+String(parts.minute%60).padStart(2,'0')+':00.000Z');
 const offset=Math.floor(now.getTime()/60000)*60000-localNow;
 return iso(new Date(wall+offset));
}
export async function expireSimulation(db,now=new Date()){
 const at=iso(now);
 // A leased task may have completed before a crash. Never recycle an ambiguous lease automatically.
 await run(db,"UPDATE publication_jobs SET status='uncertain',updated_at=? WHERE status='leased' AND lease_until<=?",at,at);
 await run(db,"UPDATE publication_jobs SET status='expired',updated_at=? WHERE status='queued' AND expires_at<=?",at,at);
}
export async function claimSimulation(db,env,now=new Date(),deviceId=null){
 if(!safeEnv(env))return null;
 const at=iso(now);await expireSimulation(db,now);
 const s=await first(db,'SELECT * FROM settings WHERE id=1');if(!inWindow(s,now))return null;
 const jobs=await all(db,"SELECT j.*,g.days_mask,g.start_minute,g.end_minute,g.interval_minutes,g.version current_version,g.invite_url,g.invite_verified,g.admins_confirmed,g.status group_status,p.listing_id FROM publication_jobs j JOIN communities g ON g.slug=j.community_slug JOIN price_observations p ON p.id=j.observation_id WHERE j.status='queued' AND j.not_before<=? AND j.expires_at>? ORDER BY j.created_at,j.id LIMIT 50",at,at);
 for(const j of jobs){
  if(j.community_version!==j.current_version||j.settings_version!==s.version||!publicEligible({...j,status:j.group_status})){await run(db,"UPDATE publication_jobs SET status='cancelled',updated_at=? WHERE id=? AND status='queued'",at,j.id);continue;}
  const review=await first(db,"SELECT version,content FROM editorial_reviews WHERE observation_id=? AND group_slug=? AND state='approved'",j.observation_id,j.community_slug);
  if(!review||review.version!==j.review_version||review.content!==j.payload){await run(db,"UPDATE publication_jobs SET status='cancelled',updated_at=? WHERE id=? AND status='queued'",at,j.id);continue;}
  const o=await first(db,'SELECT l.provider,l.merchant,l.condition,p.* FROM price_observations p JOIN listings l ON l.id=p.listing_id WHERE p.id=?',j.observation_id);
  if(!o||!comparisonCurrent(j.payload,await comparisonFor(db,o,now))){await run(db,"UPDATE publication_jobs SET status='cancelled',updated_at=? WHERE id=? AND status='queued'",at,j.id);continue;}
  const rule={enabled:1,days_mask:j.days_mask??s.days_mask,start_minute:j.start_minute??s.start_minute,end_minute:j.end_minute??s.end_minute};if(!inWindow(rule,now))continue;
  const token=crypto.randomUUID(),leaseUntil=iso(new Date(now.getTime()+120000));
  const stmt=db.prepare(`UPDATE publication_jobs SET status='leased',lease_token=?,lease_until=?,lease_device=?,attempts=attempts+1,updated_at=? WHERE id=? AND status='queued' AND expires_at>?
  AND EXISTS(SELECT 1 FROM editorial_reviews r WHERE r.observation_id=publication_jobs.observation_id AND r.group_slug=publication_jobs.community_slug AND r.state='approved' AND r.version=publication_jobs.review_version AND r.content=publication_jobs.payload)
  AND (? IS NULL OR EXISTS(SELECT 1 FROM devices WHERE id=? AND state='active'))
  AND EXISTS(SELECT 1 FROM settings WHERE id=1 AND enabled=1 AND version=?)
  AND EXISTS(SELECT 1 FROM communities WHERE slug=? AND status='active' AND invite_verified=1 AND admins_confirmed=1 AND version=?)
  AND NOT EXISTS(SELECT 1 FROM publication_jobs x WHERE x.community_slug=? AND (x.status IN('leased','uncertain') OR (x.status='confirmed' AND x.confirmed_at>?)))
  AND NOT EXISTS(SELECT 1 FROM price_observations n JOIN price_observations o ON o.id=? WHERE n.listing_id=o.listing_id AND n.evidence_kind=o.evidence_kind AND n.observed_at>o.observed_at)`).bind(token,leaseUntil,deviceId,at,j.id,at,deviceId,deviceId,s.version,j.community_slug,j.community_version,j.community_slug,iso(new Date(now.getTime()-j.interval_minutes*60000)),j.observation_id);
  const r=await db.batch([stmt,event(db,j.id,'leased',at)]);
  if(r[0].meta.changes===1)return {id:j.id,lease_token:token,lease_until:leaseUntil,transport:'simulation',community_slug:j.community_slug,payload:j.payload};
 }
 return null;
}
export async function finishSimulation(db,{id,lease_token},env,now=new Date(),deviceId=null){
 if(!safeEnv(env))return false;
 const at=iso(now),s=await first(db,'SELECT * FROM settings WHERE id=1');
 const j=await first(db,"SELECT j.*,g.status group_status,g.invite_url,g.invite_verified,g.admins_confirmed,g.version current_version,g.days_mask,g.start_minute,g.end_minute FROM publication_jobs j JOIN communities g ON g.slug=j.community_slug WHERE j.id=?",id);
 if(!j||!s||!inWindow(s,now)||!publicEligible({...j,status:j.group_status})||!inWindow({enabled:1,days_mask:j.days_mask??s.days_mask,start_minute:j.start_minute??s.start_minute,end_minute:j.end_minute??s.end_minute},now))return false;
 const o=await first(db,'SELECT l.provider,l.merchant,l.condition,p.* FROM price_observations p JOIN listings l ON l.id=p.listing_id WHERE p.id=?',j.observation_id);if(!o||!comparisonCurrent(j.payload,await comparisonFor(db,o,now)))return false;
 const stmt=db.prepare(`UPDATE publication_jobs SET status='confirmed',confirmed_at=?,updated_at=?,lease_token=NULL,lease_until=NULL WHERE id=? AND status='leased' AND transport='simulation' AND lease_token=? AND lease_until>? AND expires_at>? AND lease_device IS ?
 AND EXISTS(SELECT 1 FROM editorial_reviews r WHERE r.observation_id=publication_jobs.observation_id AND r.group_slug=publication_jobs.community_slug AND r.state='approved' AND r.version=publication_jobs.review_version AND r.content=publication_jobs.payload)
 AND (? IS NULL OR EXISTS(SELECT 1 FROM devices WHERE id=? AND state='active'))
 AND EXISTS(SELECT 1 FROM settings WHERE id=1 AND enabled=1 AND version=publication_jobs.settings_version)
 AND EXISTS(SELECT 1 FROM communities WHERE slug=publication_jobs.community_slug AND status='active' AND invite_verified=1 AND admins_confirmed=1 AND version=publication_jobs.community_version)
 AND NOT EXISTS(SELECT 1 FROM price_observations n JOIN price_observations o ON o.id=publication_jobs.observation_id WHERE n.listing_id=o.listing_id AND n.evidence_kind=o.evidence_kind AND n.observed_at>o.observed_at)`).bind(at,at,id,lease_token,at,at,deviceId,deviceId,deviceId);
 const r=await db.batch([stmt,event(db,id,'confirmed_simulated',at,'Nenhuma mensagem externa enviada')]);return r[0].meta.changes===1;
}
export async function cancelSimulation(db,id,env,now=new Date()){
 if(!safeEnv(env))return false;const at=iso(now);
 const r=await db.batch([db.prepare("UPDATE publication_jobs SET status='cancelled',updated_at=? WHERE id=? AND status IN ('queued','uncertain') AND transport='simulation'").bind(at,id),event(db,id,'cancelled',at,'Revisão administrativa de simulação')]);return r[0].meta.changes===1;
}
export async function listSimulation(db){return all(db,"SELECT j.id,j.status,j.transport,j.community_slug,j.created_at,j.expires_at,j.confirmed_at,l.title FROM publication_jobs j JOIN price_observations p ON p.id=j.observation_id JOIN listings l ON l.id=p.listing_id ORDER BY j.created_at DESC LIMIT 100");}

export async function queueApprovedSimulation(db,env,now=new Date()){
 if(!safeEnv(env))return {queued:0,skipped:0};
 const reviews=await all(db,"SELECT r.observation_id,r.group_slug FROM editorial_reviews r JOIN price_observations o ON o.id=r.observation_id WHERE r.state='approved' AND o.evidence_kind='simulation' AND NOT EXISTS(SELECT 1 FROM publication_jobs j WHERE j.observation_id=r.observation_id AND j.community_slug=r.group_slug) ORDER BY o.observed_at DESC,r.id LIMIT 10");
 let queued=0,skipped=0;
 for(const r of reviews){try{if(await enqueueSimulation(db,r.observation_id,r.group_slug,env,now))queued++;else skipped++;}catch{skipped++;}}
 return {queued,skipped};
}
