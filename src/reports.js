import {commercialAction} from './commercial.js';
import {providerKeys,integer,textField} from './domain.js';
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
export async function importCommissionReport(db,provider,items,source,actor,env){
 if(!providerKeys.includes(provider)||!Array.isArray(items)||items.length<1||items.length>30)throw Error('Lote inválido (1 a 30 registros)');
 if(env==='production'){const p=await first(db,'SELECT reports,verified_at,evidence FROM provider_policies WHERE provider=?',provider);if(!p?.reports||!p.verified_at||!p.evidence)throw Error('Confirme permissão de relatórios');}
 source=textField(source,3,300,'Origem');
 const forms=items.map(x=>{
  if(!x||typeof x!=='object'||Array.isArray(x)||!['pending','approved','received','reversed'].includes(x.state))throw Error('Registro inválido');
  const reference=textField(x.reference,1,120,'Referência'),day=x.date;
  if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)throw Error('Data inválida');
  const amount=integer(String(x.amount_cents),0,100000000,'Comissão'),order=x.order_cents==null?null:integer(String(x.order_cents),0,100000000,'Venda');
  return {reference,date:day,state:x.state,amount_cents:amount,order_cents:order};
 });
 const result={imported:0,duplicates:0,conflicts:0};
 // Row-level commits are deliberate. A rerun is idempotent for identical events; conflicts are never overwritten.
 for(const x of forms){
  const existing=await first(db,'SELECT occurred_at,amount_cents,order_cents FROM commission_events WHERE provider=? AND reference=? AND state=?',provider,x.reference,x.state);
  if(existing){if(existing.occurred_at===x.date&&existing.amount_cents===x.amount_cents&&existing.order_cents===x.order_cents)result.duplicates++;else result.conflicts++;continue;}
  const f=new URLSearchParams({provider,reference:x.reference,date:x.date,state:x.state,amount_cents:String(x.amount_cents),order_cents:x.order_cents===null?'':String(x.order_cents),source_ref:source,attested:'on'});
  if(await commercialAction(db,'commission',f,actor))result.imported++;else result.conflicts++;
 }
 return result;
}
