import {magaluOffer,magaluCode} from './magalu.js';
import {requireHistoryPolicy} from './providers.js';
import {storeObservation,radar} from './catalog.js';
import {savePlatformPromotion,minimumSaving} from './offer-economics.js';
import {observationInput} from './intelligence.js';
import {textField} from './domain.js';

// Standardized input, not a claim about the native Magalu export schema.
// All amounts are explicitly BRL. A code list alone is not commercial evidence.
const brl=(v,label)=>{
 const raw=String(v??'').trim();
 if(!/^\d{1,7}(?:[,.]\d{1,2})?$/.test(raw))throw Error(label+' inválido: informe reais sem separador de milhar');
 const [a,b='']=raw.replace(',','.').split('.');
 const n=Number(a)*100+Number(b.padEnd(2,'0'));
 if(n<1||n>100000000)throw Error(label+' inválido');return n;
};
export function parseMagaluPromotions(raw,source,now=new Date()){
 if(typeof raw!=='string'||raw.length>24000)throw Error('Lista inválida');
 source=textField(source,10,200,'Referência da seleção oficial');
 const lines=raw.trim().split(/\r?\n/).filter(s=>s.trim());
 if(lines.length<1||lines.length>10)throw Error('Limite de 10 produtos por importação');
 const seen=new Set();
 return lines.map((line,i)=>{
  const fields=line.split('\t').map(s=>s.trim());
  if(fields.length!==9)throw Error('Linha '+(i+1)+' inválida: use 9 colunas separadas por TAB');
  const [url,title,variant,merchant,category,current,reference,label,conditions]=fields;
  const code=magaluCode(url);
  if(!code||seen.has(code))throw Error('Código inválido ou repetido na linha '+(i+1));
  seen.add(code);
  const price=brl(current,'Preço atual'),ref=brl(reference,'Referência anunciada');
  const saving=ref-price,pct=Math.floor(saving/ref*1000)/10;
  if(saving<minimumSaving.cents||pct<minimumSaving.pct)throw Error('Promoção abaixo do piso na linha '+(i+1));
  if(!/promo|oferta|desconto|liquida|sale|off/i.test(label))throw Error('Confirme promoção explícita na linha '+(i+1));
  const form=new URLSearchParams({source_url:url,external_id:code,title,variant,merchant,category,price_brl:current,condition:'new',available:'on',affiliate_eligible:'on',attested:'on',caveats:conditions});
  const item=magaluOffer(form,now);
  item.list_price_cents=ref;
  const observation=new URLSearchParams();
  for(const [k,v] of Object.entries(item))if(v!=null&&k!=='available')observation.set(k,String(v));
  observation.set('available','on');observation.set('evidence_kind','manual_authorized');
  observationInput(observation,{simulation:false,now});
  const evidence=textField('Seleção oficial conferida: '+source,20,500,'Evidência');
  const promo={reference_cents:String(ref),effective_cents:String(price),source_url:url,label:textField(label,5,100,'Promoção'),conditions:textField(conditions,5,300,'Condições'),evidence,attested:'on'};
  return {code,observation,promo,price,ref,pct,title:item.title};
 });
}
export async function importMagaluPromotions(env,f,actor,now=new Date()){
 if(env.APP_ENV!=='production'||env.COMMERCIAL_ENABLED!=='true'||env.MAGALU_CATALOG_ENABLED!=='true')throw Error('Integração desativada');
 if(f.get('attested')!=='on')throw Error('Confirme origem, preço, estoque, variante e promoção de todos os itens');
 const db=env.DB;await requireHistoryPolicy(db,'magalu');
 const rows=parseMagaluPromotions(f.get('rows'),f.get('source_ref'),now);
 const result=[];
 for(const row of rows){
  let id;
  try{id=await storeObservation(db,row.observation,{actor,simulation:false,now});}
  catch(e){if(/UNIQUE constraint failed/i.test(String(e))){result.push({code:row.code,state:'duplicate'});continue;}throw e;}
  try{
   await savePlatformPromotion(db,new URLSearchParams({...row.promo,observation:id}),actor,now);
   const r=(await radar(db,now,id))[0];
   result.push({code:row.code,state:r?.analysis.eligible?'eligible':'blocked',id});
  }catch{result.push({code:row.code,state:'needs_review',id});}
 }
 return result;
}
