import {magaluCode,magaluLinkForObservation} from './magalu.js';
import {radar} from './catalog.js';
import {saveAffiliateLink,verifiedHostUrl} from './providers.js';
import {inWindow,textField} from './domain.js';
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
const run=(db,s,...p)=>db.prepare(s).bind(...p).run();
const store='in_1589922',root='https://ia.magalu.com.br';
export const batchLimit=10;
// Official campaign code lists only; no scraping, private endpoints or inferred product URLs.
export function parseMagaluCodes(raw){
 if(typeof raw!=='string'||raw.length>8000)throw Error('Lista inválida');
 const tokens=raw.trim().split(/[\s,;]+/).filter(Boolean);
 if(!tokens.length||tokens.length>100)throw Error('Limite de 100 códigos por lista');
 const codes=tokens.map(x=>/^[a-z0-9]{5,40}$/i.test(x)?x.toLowerCase():magaluCode(x));
 if(codes.some(x=>!x))throw Error('Código ou URL oficial inválida');
 return [...new Set(codes)];
}
async function request(path,body,fetcher){
 const r=await fetcher(root+path,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(15000),headers:{accept:'application/json',...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 if(!r.ok){await r.body?.cancel();throw Error('Falha Magalu HTTP '+r.status);}
 const reader=r.body?.getReader();if(!reader)throw Error('Resposta inválida');
 let n=0;const parts=[];try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>512000){await reader.cancel();throw Error('Limite de resposta');}parts.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(n);let i=0;for(const p of parts){bytes.set(p,i);i+=p.length;}
 return JSON.parse(new TextDecoder().decode(bytes));
}
export function resolvedMagalu(body){
 const name=String(body?.store_name||'').toLowerCase().trim(),input=String(body?.input_name||'').toLowerCase().trim(),promoter=String(body?.promoter_id||'');
 if(body?.status!=='success'||![store,'magazine'+store].includes(name)||(input&&![store,'magazine'+store].includes(input))||! /^[a-zA-Z0-9_-]{1,80}$/.test(promoter))throw Error('Loja inválida ou ambígua');
 return {name,promoter};
}
// Numeric BRL fields were confirmed against a real official promotion in run 50125146994.
export function magaluCommercialPrice(item){
 const cents=v=>typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=1000000&&Math.abs(v*100-Math.round(v*100))<0.000001?Math.round(v*100):null;
 const current=cents(item?.current_price),reference=cents(item?.original_price);
 if(!current||!reference||reference<current)return null;
 for(const k of ['price','price_to','product_price'])if(item[k]!=null&&cents(item[k])!==current)return null;
 if(item.price_from!=null&&cents(item.price_from)!==reference)return null;
 const pct=(reference-current)/reference*100;
 if(typeof item.discount_pct!=='number'||!Number.isFinite(item.discount_pct)||Math.abs(item.discount_pct-pct)>(Number.isInteger(item.discount_pct)?0.51:0.2))return null;
 return {current,reference};
}
export function normalizeMagaluBatch(body,codes,account,hosts){
 if(!Array.isArray(body?.links)||body.links.length!==codes.length||String(body?.promoter_id||'')!==account.promoter||! [store,'magazine'+store].includes(String(body.store_name||'').toLowerCase()))throw Error('Resposta ou promotor inválido');
 const out=new Map();
 for(const item of body.links){
  const code=String(item?.navigation_id||'').toLowerCase();
  if(!codes.includes(code)||out.has(code)||String(item.promoter_id||'')!==account.promoter)throw Error('Código ou promotor inválido');
  const dest=item.canonical_product_url,href=magaluLinkForObservation(item.affiliate_url,dest,code);
  if(!href||!verifiedHostUrl(href,hosts)||magaluCode(dest)!==code)throw Error('Destino ou link inválido');
  // Commercial response fields are deliberately not persisted/interpreted before unit/stock validation.
  out.set(code,{href,dest});
 }
 return out;
}
async function gate(env,now){
 if(env.APP_ENV!=='production'||env.COMMERCIAL_ENABLED!=='true'||env.MAGALU_LINKS_ENABLED!=='true')throw Error('Integração desativada');
 const p=await first(env.DB,"SELECT * FROM provider_policies WHERE provider='magalu'");
 if(!p?.catalog||!p.history_allowed||!p.retention_days||!p.links||!p.channel_allowed||!p.verified_at||!p.evidence||!p.affiliate_hosts)throw Error('Confirme permissões Magalu');
 if(!inWindow(await first(env.DB,'SELECT * FROM settings WHERE id=1'),now))throw Error('Fora da janela operacional');
 return p;
}
export async function generateMagaluBatch(env,ids,actor,now=new Date(),fetcher=fetch){
 const db=env.DB,p=await gate(env,now);
 if(!Array.isArray(ids)||ids.length<1||ids.length>batchLimit||new Set(ids).size!==ids.length)throw Error('Limite de 10 observações únicas por lote');
 const rows=[],existing=[];
 for(const id of ids){
  textField(id,1,80,'Observação');
  const r=(await radar(db,now,id))[0];
  if(!r||r.o.provider!=='magalu'||r.o.condition!=='new'||r.analysis.simulation||!r.analysis.eligible||! /^[a-z0-9]{5,40}$/i.test(r.o.external_id))throw Error('Confirme oportunidade Magalu elegível e atual');
  const saved=await first(db,'SELECT observation_id,state FROM magalu_link_candidates WHERE observation_id=?',id);
  if(saved){existing.push(saved);continue;}
  if(await first(db,'SELECT observation_id FROM affiliate_links WHERE observation_id=?',id)){existing.push({observation_id:id,state:'linked'});continue;}
  rows.push({id,code:r.o.external_id.toLowerCase(),price:r.o.price_cents});
 }
 if(!rows.length)return {created:0,existing:existing.length};
 if(new Set(rows.map(r=>r.code)).size!==rows.length)throw Error('Código repetido no lote');
 if(await first(db,'SELECT id FROM magalu_batch_runs WHERE started_at>? LIMIT 1',new Date(now.getTime()-60000).toISOString()))throw Error('Limite de consultas Magalu');
 const account=resolvedMagalu(await request('/api/v1/links/resolve-store?store_name='+encodeURIComponent(store),null,fetcher));
 const batch=crypto.randomUUID(),at=now.toISOString();
 // Reserve once before POST, in a single D1 batch. A duplicate reservation aborts all writes.
 const lock=await db.batch([db.prepare("INSERT INTO magalu_batch_runs(id,started_at,state,count) SELECT ?,?,'running',? WHERE NOT EXISTS(SELECT 1 FROM magalu_batch_runs WHERE started_at>?)").bind(batch,at,rows.length,new Date(now.getTime()-60000).toISOString()),...rows.map(r=>db.prepare("INSERT INTO magalu_link_candidates(observation_id,batch_id,code,state,created_at,updated_at) SELECT ?,?,?,'requested',?,? WHERE EXISTS(SELECT 1 FROM magalu_batch_runs WHERE id=?)").bind(r.id,batch,r.code,at,at,batch))]);
 if(lock[0].meta.changes!==1||lock.slice(1).some(x=>x.meta.changes!==1))throw Error('Limite de consultas Magalu');
 try{
  const codes=rows.map(r=>r.code);
  const body=await request('/api/v1/links/bulk',{store_name:account.name,navigation_ids:codes,utm_campaign:'maisbarato_'+batch.replaceAll('-',''),utm_source:'whatsapp'},fetcher);
  const result=normalizeMagaluBatch(body,codes,account,p.affiliate_hosts);
  for(const row of rows){const item=body.links.find(x=>String(x.navigation_id).toLowerCase()===row.code),price=magaluCommercialPrice(item);if(!price||price.current!==row.price)throw Error('Preço Magalu divergente; reconferir antes de publicar');}
  await db.batch([...rows.map(r=>{const x=result.get(r.code);return db.prepare("UPDATE magalu_link_candidates SET state='candidate',url=?,destination=?,updated_at=? WHERE observation_id=? AND batch_id=? AND state='requested'").bind(x.href,x.dest,at,r.id,batch);}),db.prepare("UPDATE magalu_batch_runs SET state='done' WHERE id=?").bind(batch),db.prepare("INSERT INTO audit_log(id,actor,action,entity) VALUES(?,?,'magalu.batch.candidate',?)").bind(crypto.randomUUID(),actor,batch)]);
  return {created:rows.length,existing:existing.length};
 }catch{
  await db.batch([db.prepare("UPDATE magalu_link_candidates SET state='uncertain',updated_at=? WHERE batch_id=? AND state='requested'").bind(at,batch),db.prepare("UPDATE magalu_batch_runs SET state='uncertain' WHERE id=?").bind(batch)]);
  throw Error('Falha Magalu: lote incerto; não repetir automaticamente');
 }
}
export async function confirmMagaluCandidate(env,oid,actor,now=new Date()){
 await gate(env,now);
 const r=(await radar(env.DB,now,oid))[0],c=await first(env.DB,"SELECT * FROM magalu_link_candidates WHERE observation_id=? AND state='candidate'",oid);
 if(!r||r.o.provider!=='magalu'||!r.analysis.eligible||r.analysis.simulation||!c||c.code!==r.o.external_id.toLowerCase())throw Error('Confirme candidato válido e atual');
 await saveAffiliateLink(env.DB,oid,c.url,'API Magalu: lote '+c.batch_id,actor,now,env,c.destination);
}
export async function magaluCandidates(db){return all(db,"SELECT c.observation_id,c.state,c.url,c.destination,c.code FROM magalu_link_candidates c JOIN price_observations o ON o.id=c.observation_id WHERE o.evidence_kind='manual_authorized' ORDER BY c.created_at DESC LIMIT 100");}

export async function findMagaluCodes(db,raw,now=new Date()){
 const codes=parseMagaluCodes(raw),marks=codes.map(()=>'?').join(',');
 const rows=await all(db,`SELECT o.id,l.title,l.external_id FROM listings l JOIN price_observations o ON o.listing_id=l.id
 WHERE l.provider='magalu' AND lower(l.external_id) IN (${marks}) AND o.evidence_kind='manual_authorized' AND o.available=1
 AND o.observed_at>=? AND o.observed_at<=? AND (o.expires_at IS NULL OR o.expires_at>?)
 AND o.id=(SELECT p.id FROM price_observations p WHERE p.listing_id=l.id AND p.evidence_kind=o.evidence_kind ORDER BY p.observed_at DESC LIMIT 1) LIMIT 100`,...codes,new Date(now.getTime()-6*3600000).toISOString(),now.toISOString(),now.toISOString());
 return codes.map(code=>{const matches=rows.filter(r=>r.external_id.toLowerCase()===code);return {code,status:matches.length===1?'observed':matches.length?'ambiguous':'missing',id:matches.length===1?matches[0].id:null,title:matches.length===1?matches[0].title:null};});
}
