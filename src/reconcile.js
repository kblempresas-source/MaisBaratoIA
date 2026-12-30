import {integer,textField,inWindow} from './domain.js';
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
const code=v=>{if(typeof v!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(v))throw Error('Identificador inválido');return v;};
const states=['pending','approved','reversed','ignore'];
const units=['cents','brl'];
export function cents(raw,unit){
 if(typeof raw!=='string'||!/^\d+(?:\.\d{1,2})?$/.test(raw)||!units.includes(unit))throw Error('Unidade ou valor inválido');
 const [whole,fraction='']=raw.split('.');
 if(unit==='cents'&&fraction)throw Error('Valor em centavos inválido');
 const n=unit==='cents'?Number(whole):Number(whole)*100+Number(fraction.padEnd(2,'0'));
 if(!Number.isSafeInteger(n)||n<0||n>100000000)throw Error('Valor fora do limite');
 return n;
}
async function policy(db){
 const p=await first(db,"SELECT reports,verified_at,evidence FROM provider_policies WHERE provider='lomadee'");
 return Boolean(p?.reports&&p.verified_at&&p.evidence);
}
export async function saveStatusRule(db,f,actor,now=new Date()){
 const org=code(f.get('organization')),os=code(f.get('order_status')),cs=code(f.get('commission_status')),state=f.get('target_state'),unit=f.get('unit');
 const v=integer(f.get('version'),0,2147483647,'Versão'),evidence=textField(f.get('evidence'),5,500,'Evidência');
 if(!states.includes(state)||!units.includes(unit))throw Error('Estado ou unidade inválida');
 if(f.get('attested')!=='on'||!await policy(db))throw Error('Confirme documentação e permissão de relatórios');
 const at=now.toISOString();
 const stmt=v===0?db.prepare("INSERT OR IGNORE INTO lomadee_status_rules(organization_id,order_status,commission_status,target_state,unit,evidence,reviewer,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind(org,os,cs,state,unit,evidence,actor,at):db.prepare("UPDATE lomadee_status_rules SET target_state=?,unit=?,evidence=?,reviewer=?,updated_at=?,version=version+1 WHERE organization_id=? AND order_status=? AND commission_status=? AND version=?").bind(state,unit,evidence,actor,at,org,os,cs,v);
 const r=await db.batch([stmt,db.prepare("INSERT INTO audit_log(id,actor,action,entity) SELECT ?,?,'lomadee.rule',? WHERE changes()=1").bind(crypto.randomUUID(),actor,[org,os,cs].join(':'))]);
 return r[0].meta.changes===1;
}
export async function statusRules(db){return all(db,'SELECT * FROM lomadee_status_rules ORDER BY organization_id,order_status,commission_status LIMIT 100');}
export async function reconcileLomadee(env,keys,actor,now=new Date()){
 const db=env.DB;
 if(env.APP_ENV!=='production'||env.COMMERCIAL_ENABLED!=='true'||env.LOMADEE_RECONCILE_ENABLED!=='true'||!await policy(db))throw Error('Conciliação desativada');
 if(!inWindow(await first(db,'SELECT * FROM settings WHERE id=1'),now))throw Error('Fora da janela operacional');
 if(!Array.isArray(keys)||keys.length<1||keys.length>30||keys.some(k=>typeof k!=='string'||!/^[-a-zA-Z0-9_]{1,100}:[-a-zA-Z0-9_]{1,100}$/.test(k)))throw Error('Lote inválido');
 const result={imported:0,duplicates:0,skipped:0,conflicts:0};
 for(const ref of new Set(keys)){
  const s=await first(db,'SELECT * FROM lomadee_order_snapshots WHERE order_key=?',ref);
  const r=s?await first(db,'SELECT * FROM lomadee_status_rules WHERE organization_id=? AND order_status=? AND commission_status=?',s.organization_id,s.order_status,s.commission_status):null;
  if(!s||!r||r.target_state==='ignore'||s.unit!==r.unit||ref.length>120){result.skipped++;continue;}
  let amount,order;try{amount=cents(s.commission_raw,r.unit);order=cents(s.value_raw,r.unit);}catch{result.conflicts++;continue;}
  const state=r.target_state;
  const existing=await first(db,"SELECT amount_cents,order_cents FROM commission_events WHERE provider='lomadee' AND reference=? AND state=?",ref,state);
  if(existing){if(existing.amount_cents===amount&&existing.order_cents===order)result.duplicates++;else result.conflicts++;continue;}
  // The observation date of the provider status is not a payment/settlement date.
  const day=s.fetched_at.slice(0,10),id=crypto.randomUUID(),source='lomadee:snapshot:'+s.fetched_at;
  const stmt=db.prepare(`INSERT OR IGNORE INTO commission_events(id,provider,reference,occurred_at,state,amount_cents,order_cents,source_ref)
  SELECT ?,'lomadee',?,?,?,?,?,? WHERE
  EXISTS(SELECT 1 FROM provider_policies WHERE provider='lomadee' AND reports=1 AND verified_at IS NOT NULL AND evidence<>'')
  AND EXISTS(SELECT 1 FROM lomadee_status_rules WHERE organization_id=? AND order_status=? AND commission_status=? AND version=? AND target_state=? AND unit=?)
  AND EXISTS(SELECT 1 FROM lomadee_order_snapshots WHERE order_key=? AND fetched_at=? AND order_status=? AND commission_status=? AND unit=? AND value_raw=? AND commission_raw=?)
  AND NOT EXISTS(SELECT 1 FROM commission_events WHERE provider='lomadee' AND reference=? AND state='reversed')
  AND (?<>'pending' OR NOT EXISTS(SELECT 1 FROM commission_events WHERE provider='lomadee' AND reference=? AND state='approved'))
  AND (?<>'reversed' OR EXISTS(SELECT 1 FROM commission_events WHERE provider='lomadee' AND reference=? AND state='approved' AND amount_cents=? AND occurred_at<=?))`).bind(id,ref,day,state,amount,order,source,r.organization_id,r.order_status,r.commission_status,r.version,state,r.unit,ref,s.fetched_at,s.order_status,s.commission_status,s.unit,s.value_raw,s.commission_raw,ref,state,ref,state,ref,amount,day);
  const out=await db.batch([stmt,db.prepare("INSERT INTO audit_log(id,actor,action,entity) SELECT ?,?,'lomadee.reconcile',? WHERE changes()=1").bind(crypto.randomUUID(),actor,id)]);
  if(out[0].meta.changes===1)result.imported++;else result.conflicts++;
 }
 return result;
}
