import {integer,textField} from './domain.js';
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const validCents=n=>Number.isSafeInteger(n)&&n>0;
const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
// Provisional editorial floor: at least 5% and R$2, not a claim of market-wide lowest price.
export const minimumSaving={pct:5,cents:200};
function saving(kind,reference,current,detail=''){
 if(!validCents(reference)||!validCents(current)||reference<=current)return null;
 const cents=reference-current,pct=Math.floor(cents/reference*1000)/10;
 if(cents<minimumSaving.cents||pct<minimumSaving.pct)return null;
 return {kind,reference_cents:reference,saving_cents:cents,saving_pct:pct,detail};
}
export function catalogSignal(o){
 const reference=o.list_price_cents,price=o.price_cents;
 if(!validCents(reference)||!validCents(price)||reference<=price)return null;
 return {reference_cents:reference,saving_cents:reference-price,saving_pct:Math.floor((reference-price)/reference*1000)/10};
}
export function evaluateEconomics(o,history,comparison,verified,now=new Date(),external=[]){
 const price=o.price_cents;
 const candidates=[];
 const alternatives=[...(comparison?.offers||[]).filter(x=>x.id!==o.id),...external.filter(x=>Date.parse(x.checked_at)<=now.getTime()&&Date.parse(x.valid_until)>now.getTime()).map(x=>({...x,external:true}))].filter(x=>validCents(x.price_cents));
 const verifiedCurrent=verified&&verified.observation_id===o.id&&verified.effective_cents===price&&Date.parse(verified.verified_at)<=now.getTime()&&Date.parse(verified.valid_until)>now.getTime();
 if(verifiedCurrent&&verified.kind==='comparison')alternatives.push({price_cents:verified.reference_cents,external:true});
 alternatives.sort((a,b)=>a.price_cents-b.price_cents);
 // An identified cheaper equivalent defeats a claimed best opportunity, even with other evidence.
 if(alternatives.some(x=>x.price_cents<price))return {best:null,reason:'cheaper_equivalent'};
 const compare=alternatives[0]&&saving('comparison',alternatives[0].price_cents,price,alternatives[0].external?'menor referência externa conferida':'segunda melhor opção comparável encontrada');
 if(compare)candidates.push(compare);
 if(history?.positive){const h=saving('history',Math.round(history.median_cents),price,history.days+' dias observados');if(h)candidates.push(h);}
 if(verifiedCurrent&&verified.kind!=='comparison'&&(verified.kind!=='coupon'||o.coupon)){
  const item=saving(verified.kind,verified.reference_cents,price,verified.conditions);if(item)candidates.push(item);
 }
 candidates.sort((a,b)=>b.saving_pct-a.saving_pct||b.saving_cents-a.saving_cents);
 return {best:candidates[0]||null,reason:candidates.length?'verified_saving':'no_verified_saving'};
}
export function economyLine(a){
 const s=a?.economics?.best;if(!s)return '';
 const pct=s.saving_pct.toFixed(1).replace('.',',').replace(/,0$/,'');
 const basis={comparison:'em relação à referência comparável verificada',history:'em relação à mediana do histórico observado',previous_price:'em relação ao preço anterior comprovado',coupon:'com o cupom verificado'}[s.kind];
 return 'Economia verificada: '+money(s.saving_cents)+' ('+pct+'%) '+basis+'. Referência: '+money(s.reference_cents)+'.'+(s.detail?' '+s.detail+'.':'');
}
export function economyCurrent(content,a){const line=economyLine(a);return Boolean(line&&content.includes(line));}
function publicURL(raw){
 const s=textField(raw,10,275,'URL de evidência');let u;try{u=new URL(s)}catch{throw Error('URL inválida')}
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||u.pathname==='/')throw Error('URL inválida: use referência pública sem parâmetros');
 return u;
}
const domain=h=>h.toLowerCase().replace(/^www\./,'');
export async function saveOfferEvidence(db,f,actor,now=new Date()){
 const oid=textField(f.get('observation'),1,80,'Observação'),kind=f.get('kind');
 if(!['comparison','previous_price','coupon'].includes(kind)||f.get('attested')!=='on')throw Error('Confirme evidência da economia');
 const o=await first(db,"SELECT o.*,l.provider FROM price_observations o JOIN listings l ON l.id=o.listing_id WHERE o.id=?",oid);
 if(!o||o.evidence_kind!=='manual_authorized'||o.available!==1||Date.parse(o.observed_at)>now.getTime()||Date.parse(o.observed_at)<now.getTime()-6*3600000||o.expires_at&&Date.parse(o.expires_at)<=now.getTime())throw Error('Observação inválida ou expirada');
 const p=await first(db,'SELECT * FROM provider_policies WHERE provider=?',o.provider);
 if(!p?.catalog||!p.history_allowed||!p.retention_days||!p.verified_at||!p.evidence)throw Error('Confirme permissão de catálogo e retenção');
 const ref=integer(f.get('reference_cents'),1,100000000,'Preço de referência'),effective=integer(f.get('effective_cents'),1,100000000,'Preço efetivo');
 if(effective!==o.price_cents||!saving(kind,ref,effective))throw Error('Confirme preço efetivo e economia mínima');
 const current=publicURL(f.get('current_url')),reference=publicURL(f.get('reference_url'));
 const when=Date.parse(f.get('reference_at')||'');
 if(!Number.isFinite(when)||when>now.getTime())throw Error('Data de referência inválida');
 if(kind==='comparison'&&(domain(current.hostname)===domain(reference.hostname)||when<now.getTime()-6*3600000))throw Error('Confirme outra loja e comparação recente');
 if(kind==='previous_price'&&(when>=Date.parse(o.observed_at)||when<now.getTime()-Math.min(30,p.retention_days)*86400000))throw Error('Confirme preço realmente praticado em data anterior');
 if(kind==='coupon'&&(!o.coupon||when<now.getTime()-6*3600000))throw Error('Confirme cupom e preço final testado recentemente');
 const conditions=textField(f.get('conditions'),5,300,'Condições'),evidence=textField(f.get('evidence'),20,500,'Comprovante');
 const until=new Date(Math.min(now.getTime()+6*3600000,Date.parse(o.observed_at)+6*3600000,o.expires_at?Date.parse(o.expires_at):Infinity)).toISOString();
 const r=await db.batch([db.prepare(`INSERT INTO offer_evidence(observation_id,kind,reference_cents,effective_cents,reference_url,current_url,reference_at,verified_at,valid_until,conditions,evidence,reviewer)
 VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(observation_id) DO UPDATE SET kind=excluded.kind,reference_cents=excluded.reference_cents,effective_cents=excluded.effective_cents,reference_url=excluded.reference_url,current_url=excluded.current_url,reference_at=excluded.reference_at,verified_at=excluded.verified_at,valid_until=excluded.valid_until,conditions=excluded.conditions,evidence=excluded.evidence,reviewer=excluded.reviewer`).bind(oid,kind,ref,effective,reference.href,current.href,new Date(when).toISOString(),now.toISOString(),until,conditions,evidence,actor),db.prepare("INSERT INTO audit_log(id,actor,action,entity) VALUES(?,?,'offer.evidence.verify',?)").bind(crypto.randomUUID(),actor,oid)]);
 return r[0].meta.changes===1;
}
