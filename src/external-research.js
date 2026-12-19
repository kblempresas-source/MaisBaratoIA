import {integer,textField} from './domain.js';
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
const sellerKey=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const url=v=>{let u;try{u=new URL(textField(v,10,275,'Fonte'))}catch{throw Error('Fonte inválida')};if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||u.pathname==='/')throw Error('Fonte inválida');return u.href;};
export function researchQueries(o){
 const term=[o.title,o.category_original&&o.category_original.length<50?o.category_original:''].filter(Boolean).join(' ').slice(0,220);
 // The operator or an approved search integration executes these queries; the Worker does not scrape.
 return [{label:'Comparar preços',query:term+' preço comprar'},{label:'Histórico de preço',query:term+' histórico preço'},{label:'Cupons e condições',query:term+' cupom condições'}];
}
export async function externalChecks(db,o,now=new Date()){
 if(o.evidence_kind==='simulation')return [];
 return all(db,"SELECT seller_name,source_url,price_cents,checked_at,valid_until,conditions FROM external_price_checks WHERE observation_id=? AND checked_at<=? AND valid_until>? ORDER BY price_cents,seller_key",o.id,now.toISOString(),now.toISOString());
}
export async function saveExternalCheck(db,f,actor,now=new Date()){
 if(f.get('attested')!=='on')throw Error('Confirme identidade, estoque, preço e condições equivalentes');
 const oid=textField(f.get('observation'),1,80,'Observação'),o=await first(db,'SELECT o.*,l.provider,l.merchant FROM price_observations o JOIN listings l ON l.id=o.listing_id WHERE o.id=?',oid);
 if(!o||o.evidence_kind!=='manual_authorized'||o.available!==1||Date.parse(o.observed_at)>now.getTime()||Date.parse(o.observed_at)+6*3600000<=now.getTime()||o.expires_at&&Date.parse(o.expires_at)<=now.getTime())throw Error('Observação inválida ou expirada');
 const p=await first(db,'SELECT * FROM provider_policies WHERE provider=?',o.provider);
 if(!p?.catalog||!p.history_allowed||!p.retention_days||!p.verified_at||!p.evidence)throw Error('Confirme permissão de catálogo e retenção');
 const seller=textField(f.get('seller'),2,120,'Vendedor independente'),key=sellerKey(seller);
 if(!key||key===sellerKey(o.merchant))throw Error('Confirme vendedor independente');
 const price=integer(f.get('price_cents'),1,100000000,'Preço do equivalente'),source=url(f.get('source_url'));
 const conditions=textField(f.get('conditions'),10,300,'Condições'),evidence=textField(f.get('evidence'),20,500,'Comprovante');
 const at=now.toISOString(),until=new Date(Math.min(Date.parse(o.observed_at)+6*3600000,Date.parse(o.observed_at)+p.retention_days*86400000,o.expires_at?Date.parse(o.expires_at):Infinity)).toISOString();
 if(until<=at)throw Error('Observação expirada');
 await db.batch([db.prepare(`INSERT INTO external_price_checks(observation_id,seller_key,seller_name,source_url,price_cents,checked_at,valid_until,conditions,evidence,reviewer) VALUES(?,?,?,?,?,?,?,?,?,?)
 ON CONFLICT(observation_id,seller_key) DO UPDATE SET seller_name=excluded.seller_name,source_url=excluded.source_url,price_cents=excluded.price_cents,checked_at=excluded.checked_at,valid_until=excluded.valid_until,conditions=excluded.conditions,evidence=excluded.evidence,reviewer=excluded.reviewer`).bind(oid,key,seller,source,price,at,until,conditions,evidence,actor),db.prepare("INSERT INTO audit_log(id,actor,action,entity) VALUES(?,?,'offer.external.check',?)").bind(crypto.randomUUID(),actor,oid)]);
}
