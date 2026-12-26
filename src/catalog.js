import {observationInput,analyze,draftText,matchCommunities} from './intelligence.js';
import {externalChecks,researchQueries} from './external-research.js';
import {gtinKey,comparisonFor} from './offer-comparison.js';
import {lomadeePhysical,classifyLomadee} from './lomadee-product.js';
const all=async(db,sql,...args)=>(await db.prepare(sql).bind(...args).all()).results;
const first=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const stable=async parts=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(parts)))),b=>b.toString(16).padStart(2,'0')).join('');
export async function storeObservation(db,form,{actor,simulation=false,now=new Date()}){
 const v=observationInput(form,{simulation,now});
 if(!simulation&&v.provider==='lomadee'&&!lomadeePhysical(v.title,v.category))throw Error('Produto Lomadee inválido: serviço, desconto genérico ou categoria não confirmada');
 // Recompute internal classification rather than trusting imported category metadata.
 const original=(form.get('category_original')||'').slice(0,400);const source=form.get('category_source');
 const derived=source==='title_rule'?classifyLomadee(v.title,original.split(' > ').filter(Boolean)):null;
 if(source==='title_rule'&&(!derived||derived.category!==v.category))throw Error('Classificação inválida');
 Object.assign(v,{category_original:original,category_source:derived?'title_rule':source==='provider'?'provider':'manual',classification_evidence:derived?.classification_evidence||((form.get('classification_evidence')||'').slice(0,400)),category_segment:derived?.segment||''});
 const gtin=form.get('gtin')?gtinKey(form.get('gtin')):null;if(form.get('gtin')&&!gtin)throw Error('GTIN inválido');
 const listingId=await stable([v.provider,v.external_id,v.variant,v.merchant,v.condition]);
 if(gtin){const prior=await first(db,'SELECT equivalence_key FROM equivalence_keys WHERE listing_id=?',listingId);if(prior?.equivalence_key.startsWith('gtin:')&&prior.equivalence_key!==gtin)throw Error('GTIN inválido: identidade divergente');}
 const observationId=await stable([listingId,v.observed_at,v.evidence_kind]);
 const fields=['source_ref','observed_at','price_cents','list_price_cents','shipping_cents','available','coupon','expires_at','rating','review_count','seller_rating','facts','caveats','evidence_kind','benefit_grade','benefit_evidence','feature_grade','feature_evidence','category_original','category_source','classification_evidence','category_segment'];
 // One atomic transaction, with immutable samples and no silent overwrite.
 const sql='INSERT INTO price_observations(id,listing_id,'+fields.join(',')+') VALUES('+Array(fields.length+2).fill('?').join(',')+')';
 await db.batch([db.prepare('INSERT OR IGNORE INTO listings(id,provider,external_id,variant,title,category,merchant,condition) VALUES(?,?,?,?,?,?,?,?)').bind(listingId,v.provider,v.external_id,v.variant,v.title,v.category,v.merchant,v.condition),db.prepare(sql).bind(observationId,listingId,...fields.map(k=>v[k])),...(gtin?[db.prepare('INSERT OR IGNORE INTO equivalence_keys(listing_id,equivalence_key,evidence,verified_at,reviewer) VALUES(?,?,?,?,?)').bind(listingId,gtin,'GTIN informado na origem: '+v.source_ref,now.toISOString(),actor)]:[]),db.prepare('INSERT INTO audit_log(id,actor,action,entity) VALUES(?,?,?,?)').bind(crypto.randomUUID(),actor,'catalog.observe',observationId)]);
 return observationId;
}
export async function radar(db,now=new Date(),observationId=null){
 const rows=await all(db,"SELECT l.*,o.*,l.id listing_id FROM listings l JOIN price_observations o ON o.listing_id=l.id WHERE (o.evidence_kind='simulation' OR EXISTS(SELECT 1 FROM provider_policies pp WHERE pp.provider=l.provider AND pp.catalog=1 AND pp.history_allowed=1 AND pp.retention_days>0 AND datetime(o.observed_at)>datetime('now','-'||pp.retention_days||' days'))) AND o.id=(SELECT p.id FROM price_observations p WHERE p.listing_id=l.id AND p.evidence_kind=o.evidence_kind ORDER BY p.observed_at DESC LIMIT 1) AND (? IS NULL OR o.id=?) ORDER BY o.observed_at DESC LIMIT 50",observationId,observationId);
 const settings=await first(db,'SELECT * FROM settings WHERE id=1'),groups=await all(db,"SELECT * FROM communities WHERE status='active'");
 const result=[];
 for(const o of rows){
  const policy=o.evidence_kind==='simulation'?null:await first(db,'SELECT retention_days FROM provider_policies WHERE provider=?',o.provider);
  const historyDays=o.evidence_kind==='simulation'?90:Math.min(90,policy?.retention_days||0);
  const prev=await all(db,"SELECT listing_id,evidence_kind,available,shipping_cents,price_cents,observed_at FROM price_observations WHERE listing_id=? AND evidence_kind=? AND observed_at<? AND observed_at>=? ORDER BY observed_at DESC LIMIT 1000",o.listing_id,o.evidence_kind,o.observed_at,new Date(Math.max(Date.parse(o.observed_at)-historyDays*86400000,now.getTime()-historyDays*86400000)).toISOString());
  const comparison=o.evidence_kind==='simulation'?null:await comparisonFor(db,o,now);
  const verified=o.evidence_kind==='simulation'?null:await first(db,'SELECT * FROM offer_evidence WHERE observation_id=?',o.id);
  const external=await externalChecks(db,o,now);
  const promotion=o.evidence_kind==='simulation'?null:await first(db,'SELECT * FROM platform_promotions WHERE observation_id=?',o.id);
  const analysis=analyze(o,prev,now,comparison,verified,external,promotion);result.push({o,analysis,external,researchQueries:researchQueries(o),draft:draftText(o,analysis),groups:matchCommunities(o,analysis,groups,settings,now)});
 }
 return result.sort((a,b)=>Number(b.analysis.eligible)-Number(a.analysis.eligible)||b.analysis.score-a.analysis.score||(b.analysis.economics?.best?.saving_cents??0)-(a.analysis.economics?.best?.saving_cents??0));
}
