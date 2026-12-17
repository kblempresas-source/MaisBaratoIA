import {commercialRanking} from './priority.js';
import {comparisonFor,appendComparison} from './offer-comparison.js';
import {total} from './intelligence.js';
import {enqueueSimulation,expireSimulation} from './outbox.js';
import {inWindow,publicEligible} from './domain.js';
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
const enabled=env=>['dev','test'].includes(env.APP_ENV);
const prefix='[SIMULAÇÃO — NÃO ENVIAR]';
export function communityDraft(row,group){
 // Controlled styles change emphasis only; no free-form instructions or claims from group configuration.
 const a=row.analysis,o=row.o;
 const lines=row.draft.split('\n').filter(x=>!x.startsWith('Rascunho interno'));
 const tone=(group.editorial_voice||'').trim().toLocaleLowerCase('pt-BR');
 const opener=group.requires_history&&a.history?.positive?'Destaque de preço verificado':group.requires_coupon&&o.coupon?'Oferta com cupom informado':tone==='técnico'||tone==='tecnico'?'Ficha da oportunidade':tone==='direto'?'Oferta selecionada':'Seleção da comunidade';
 const body=appendComparison([prefix,opener,...lines].join('\n'),row.comparison||{lines:[]});
 return body.length<=2500?body:null;
}
export async function pipelineData(env,now=new Date()){
 const db=env.DB;
 const [settings,groups,rows,reviews,jobs]=await Promise.all([first(db,'SELECT * FROM settings WHERE id=1'),all(db,"SELECT * FROM communities WHERE status='active' ORDER BY sort_order,slug"),commercialRanking(db,now),all(db,"SELECT observation_id,group_slug,state FROM editorial_reviews WHERE observation_id IN (SELECT id FROM price_observations WHERE evidence_kind='simulation')"),all(db,"SELECT observation_id,community_slug,status FROM publication_jobs WHERE transport='simulation'")]);
 const groupMap=new Map(groups.map(g=>[g.slug,g])), reviewMap=new Map(reviews.map(r=>[r.observation_id+':'+r.group_slug,r.state])),jobMap=new Map(jobs.map(j=>[j.observation_id+':'+j.community_slug,j.status]));
 const candidates=[],winners=new Map();
 for(const row of rows){
  if(!row.analysis.simulation||!row.commercial.ready)continue;
  const comparison=await comparisonFor(db,row.o,now);
  for(const slug of row.groups){
   const g=groupMap.get(slug);if(!g||!publicEligible(g))continue;
   const text=communityDraft({...row,comparison},g);if(!text)continue;
   const key=row.o.id+':'+slug;
   const identity=JSON.stringify([slug,comparison.key||row.o.listing_id]);const candidate={row,g,text,state:reviewMap.get(key)||null,job:jobMap.get(key)||null,settings_version:settings.version};
   const prior=winners.get(identity);if(!prior||total(row.o)<total(prior.row.o))winners.set(identity,candidate);
  }
 }
 candidates.push(...[...winners.values()].sort((a,b)=>b.row.analysis.score-a.row.analysis.score||b.row.analysis.confidence-a.row.analysis.confidence).slice(0,30));
 return {enabled:enabled(env),window:inWindow(settings,now),candidates};
}
export async function pipelineCycle(env,actor,now=new Date()){
 if(!enabled(env))throw Error('Simulação desativada');
 const db=env.DB;await expireSimulation(db,now);
 const data=await pipelineData(env,now);
 if(!data.window)return {state:'outside_window',drafts:0,queued:0,skipped:0};
 const result={state:'done',drafts:0,queued:0,skipped:0};
 // No automatic approval: do not overwrite an existing human revision, including rejected ones.
 // A bounded batch, with atomic version and current observation checks for draft creation.
 for(const c of data.candidates.filter(c=>!c.state||(c.state==='approved'&&!c.job)).slice(0,10)){
  const oid=c.row.o.id,slug=c.g.slug;
  if(!c.state){
   const stmt=db.prepare(`INSERT OR IGNORE INTO editorial_reviews(id,observation_id,group_slug,content,state,reviewer)
   SELECT ?,?,?,?,'draft',? WHERE EXISTS(SELECT 1 FROM communities WHERE slug=? AND version=? AND status='active' AND invite_verified=1 AND admins_confirmed=1)
   AND EXISTS(SELECT 1 FROM settings WHERE id=1 AND enabled=1 AND version=?)
   AND EXISTS(SELECT 1 FROM price_observations WHERE id=? AND evidence_kind='simulation' AND available=1 AND (expires_at IS NULL OR expires_at>?))
   AND NOT EXISTS(SELECT 1 FROM price_observations p JOIN price_observations o ON o.id=? WHERE p.listing_id=o.listing_id AND p.evidence_kind=o.evidence_kind AND p.observed_at>o.observed_at)`).bind(crypto.randomUUID(),oid,slug,c.text,actor,slug,c.g.version,c.settings_version,oid,now.toISOString(),oid);
   const r=await db.batch([stmt,db.prepare("INSERT INTO audit_log(id,actor,action,entity) SELECT ?,?,'pipeline.draft',? WHERE changes()=1").bind(crypto.randomUUID(),actor,oid+':'+slug)]);
   if(r[0].meta.changes===1)result.drafts++;else result.skipped++;
  }else if(c.state==='approved'&&!c.job){
   try{if(await enqueueSimulation(db,oid,slug,env.APP_ENV,now))result.queued++;else result.skipped++;}catch{result.skipped++;}
  }else result.skipped++;
 }
 return result;
}
