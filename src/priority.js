import {radar} from './catalog.js';
import {integer,textField} from './domain.js';
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
export function grossCommission(terms){
 if(!terms)return null;
 const raw=Math.floor(terms.base_cents*terms.rate_bps/10000);
 return terms.cap_cents==null?raw:Math.min(raw,terms.cap_cents);
}
export async function saveCommissionTerms(db,f,actor,now=new Date()){
 const oid=textField(f.get('observation'),1,80,'Observação'),version=integer(f.get('version'),0,2147483647,'Versão');
 const base=integer(f.get('base_cents'),1,100000000,'Base'),rate=integer(f.get('rate_bps'),0,10000,'Taxa');
 const cap=f.get('cap_cents')?integer(f.get('cap_cents'),0,100000000,'Teto'):null;
 const expiry=f.get('expires_at'),evidence=textField(f.get('evidence'),5,500,'Evidência');
 if(!expiry||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(expiry)||!Number.isFinite(Date.parse(expiry))||new Date(expiry).toISOString().slice(0,19)!==expiry.slice(0,19)||Date.parse(expiry)<=now.getTime())throw Error('Validade inválida');
 if(f.get('attested')!=='on')throw Error('Confirme as condições de comissão');
 const row=(await radar(db,now,oid)).find(x=>x.o.id===oid);
 if(!row||!row.analysis.fresh||base>row.o.price_cents)throw Error('Observação ou base inválida');
 if(!row.analysis.simulation){const p=await first(db,'SELECT links,reports,verified_at,evidence FROM provider_policies WHERE provider=?',row.o.provider);if(!p?.links||!p?.reports||!p.verified_at||!p.evidence)throw Error('Confirme permissões de links e relatórios');}
 const at=now.toISOString(),until=new Date(expiry).toISOString();
 const stmt=version===0?db.prepare('INSERT OR IGNORE INTO offer_commission_terms(observation_id,base_cents,rate_bps,cap_cents,expires_at,evidence,reviewer,updated_at) VALUES(?,?,?,?,?,?,?,?)').bind(oid,base,rate,cap,until,evidence,actor,at):db.prepare('UPDATE offer_commission_terms SET base_cents=?,rate_bps=?,cap_cents=?,expires_at=?,evidence=?,reviewer=?,updated_at=?,version=version+1 WHERE observation_id=? AND version=?').bind(base,rate,cap,until,evidence,actor,at,oid,version);
 const r=await db.batch([stmt,db.prepare('INSERT INTO audit_log(id,actor,action,entity) SELECT ?,?,?,? WHERE changes()=1').bind(crypto.randomUUID(),actor,'commission.terms',oid)]);return r[0].meta.changes===1;
}
export async function commercialRanking(db,now=new Date()){
 const [rows,terms,demands,policies]=await Promise.all([radar(db,now),all(db,'SELECT * FROM offer_commission_terms'),all(db,"SELECT title,category,max_cents FROM demand_requests WHERE state='open' LIMIT 100"),all(db,'SELECT provider,links,reports,verified_at,evidence FROM provider_policies')]);
 const key=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const map=new Map(terms.map(t=>[t.observation_id,t])),pol=new Map(policies.map(p=>[p.provider,p]));
 const enriched=rows.map(row=>{
  const term=map.get(row.o.id),policy=pol.get(row.o.provider),allowed=row.analysis.simulation||Boolean(policy?.links&&policy?.reports&&policy?.verified_at&&policy?.evidence);
  const valid=term&&allowed&&row.analysis.fresh&&Date.parse(term.expires_at)>now.getTime();
  const gross=valid?grossCommission(term):null;
  const total=row.o.price_cents;
  const matches=demands.filter(d=>key(d.category)===key(row.o.category)&&key(row.o.title).includes(key(d.title))&&(d.max_cents==null||(total!=null&&total<=d.max_cents))).length;
  return {...row,commercial:{gross_cents:gross,terms:term??null,demand_matches:matches,ready:row.analysis.eligible&&row.groups.length>0}};
 });
 // Commercial estimates never change the editorial quality score or override group eligibility.
 return enriched.sort((a,b)=>Number(b.commercial.ready)-Number(a.commercial.ready)||Number(a.analysis.economics?.best?.kind==='platform_promotion')-Number(b.analysis.economics?.best?.kind==='platform_promotion')||(b.analysis.economics?.best?.saving_pct??0)-(a.analysis.economics?.best?.saving_pct??0)||(b.analysis.economics?.best?.saving_cents??0)-(a.analysis.economics?.best?.saving_cents??0)||b.analysis.score-a.analysis.score||b.analysis.confidence-a.analysis.confidence||b.commercial.demand_matches-a.commercial.demand_matches||(b.commercial.gross_cents??-1)-(a.commercial.gross_cents??-1)||a.o.id.localeCompare(b.o.id));
}
