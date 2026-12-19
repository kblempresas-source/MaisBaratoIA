import {providerKeys,integer,textField,publicEligible,inWindow} from './domain.js';
import {catalogSignal,evaluateEconomics,economyLine} from './offer-economics.js';
const optional=(v,max,name)=>textField(v??'',0,max,name);
const number=(v,min,max,label)=>v==null||v===''?null:(/^\d+(?:\.\d+)?$/.test(v)&&Number(v)>=min&&Number(v)<=max?Number(v):(()=>{throw Error(label+' inválido')})());
const iso=(v,label)=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(v)||!Number.isFinite(Date.parse(v)))throw Error(label+' inválido');const n=new Date(v).toISOString();if(n.slice(0,19)!==v.slice(0,19))throw Error(label+' inválido');return n;};
// All public price comparisons are product-only. Freight depends on the recipient's CEP.
export const productPrice=o=>Number.isSafeInteger(o.price_cents)&&o.price_cents>0?o.price_cents:null;
export const total=productPrice;
export const shippingNotice='Frete calculado pela loja conforme seu CEP.';
export const affiliateNotice='Publicidade · Link de afiliado.';
export function observationInput(f,{now=new Date(),simulation=false}={}){
 const g=k=>f.get(k),provider=g('provider'),condition=g('condition');
 if(provider==='hotmart')throw Error('Integração digital Hotmart desativada: captura física não aplicável');
 if(!providerKeys.includes(provider)||!['new','used','refurbished'].includes(condition))throw Error('Provedor ou condição inválido');
 if(g('evidence_kind')!==(simulation?'simulation':'manual_authorized'))throw Error('Origem inválida');
 const observed_at=iso(g('observed_at'),'Data de coleta');if(Date.parse(observed_at)>now.getTime()+60000)throw Error('Data de coleta inválida');
 const expires_at=g('expires_at')?iso(g('expires_at'),'Validade'):null;if(expires_at&&expires_at<=observed_at)throw Error('Validade inválida');
 const grade=(k,max)=>g(k)?integer(g(k),0,max,k):null;
 const benefit_grade=grade('benefit_grade',25),feature_grade=grade('feature_grade',10);
 const benefit_evidence=optional(g('benefit_evidence'),400,'Evidência'),feature_evidence=optional(g('feature_evidence'),400,'Evidência');
 if((benefit_grade!==null&&!benefit_evidence)||(feature_grade!==null&&!feature_evidence))throw Error('Evidência inválida');
 const rating=number(g('rating'),0,5,'Avaliação'),review_count=g('review_count')?integer(g('review_count'),0,100000000,'Avaliações'):null;
 if(rating!==null&&(review_count===null||review_count===0))throw Error('Quantidade de avaliações inválida');
 return {provider,external_id:textField(g('external_id'),1,120,'Código'),variant:textField(g('variant'),1,120,'Variante'),title:textField(g('title'),2,180,'Título'),category:textField(g('category'),2,100,'Categoria'),merchant:textField(g('merchant'),1,120,'Loja'),condition,source_ref:textField(g('source_ref'),3,300,'Referência'),observed_at,price_cents:integer(g('price_cents'),1,100000000,'Preço'),list_price_cents:g('list_price_cents')?integer(g('list_price_cents'),1,100000000,'Preço de referência do catálogo'):null,shipping_cents:g('shipping_cents')?integer(g('shipping_cents'),0,10000000,'Frete'):null,available:+(g('available')==='on'),coupon:optional(g('coupon'),80,'Cupom'),expires_at,rating,review_count,seller_rating:number(g('seller_rating'),0,5,'Loja'),facts:optional(g('facts'),800,'Características'),caveats:optional(g('caveats'),800,'Ressalvas'),benefit_grade,benefit_evidence,feature_grade,feature_evidence,evidence_kind:simulation?'simulation':'manual_authorized'};
}
export function analyze(current,prior,now=new Date(),comparison=null,verified=null,external=[],promotion=null){
 const at=Date.parse(current.observed_at),end=now.getTime(),cost=total(current);
 const usable=prior.filter(p=>p.listing_id===current.listing_id&&p.evidence_kind===current.evidence_kind&&p.available===1&&total(p)!==null&&Date.parse(p.observed_at)<at&&Date.parse(p.observed_at)>=at-90*86400000);
 // Collapse repeated same-day samples to the day's minimum, preventing artificial sample inflation.
 const days=new Map();for(const p of usable){const day=p.observed_at.slice(0,10),t=total(p);days.set(day,Math.min(days.get(day)??t,t));}
 const samples=[...days.values()].sort((a,b)=>a-b);
 const span=days.size?Math.max(...[...days.keys()].map(Date.parse))-Math.min(...[...days.keys()].map(Date.parse)):0;
 const mature=samples.length>=3&&span>=7*86400000&&cost!==null;
 const median=mature?(samples[Math.floor((samples.length-1)/2)]+samples[Math.ceil((samples.length-1)/2)])/2:null;
 const saving=median!==null?Math.max(0,(median-cost)/median):0;
 const history=mature?{days:samples.length,median_cents:median,minimum_cents:samples[0],saving_pct:Math.floor(saving*1000)/10,positive:cost<median,historical_low:cost<samples[0]}:null;
 const parts={price:mature?Math.min(25,Math.round(saving*100)):0,benefit:current.benefit_grade??0,reviews:current.rating!=null&&current.review_count>0?Math.round(20*current.rating/5*Math.min(1,Math.log10(current.review_count+1)/2)):0,seller:current.seller_rating!=null?Math.round(15*current.seller_rating/5):0,features:current.feature_grade??0,conditions:current.available===1&&cost!==null&&(!current.expires_at||Date.parse(current.expires_at)>end)?5:0};
 const confidence=(mature?25:0)+(current.benefit_grade!=null?25:0)+(current.rating!=null&&current.review_count>0?20:0)+(current.seller_rating!=null?15:0)+(current.feature_grade!=null?10:0)+(cost!==null?5:0);
 const rawScore=Object.values(parts).reduce((a,b)=>a+b,0);
 const simulation=current.evidence_kind==='simulation';
 const economics=evaluateEconomics(current,history,comparison,verified,now,external,promotion);
 const score=simulation?rawScore:economics.best?Math.min(economics.best.kind==='platform_promotion'?85:100,75+Math.min(20,Math.floor(economics.best.saving_pct/2))+Math.min(5,Math.floor(economics.best.saving_cents/2000))):0;
 const fresh=at<=end&&end-at<=6*3600000&&(!current.expires_at||Date.parse(current.expires_at)>end);
 return {score,rawScore,confidence,adjusted:false,parts,history,fresh,available:current.available===1,simulation,economics,catalogSignal:catalogSignal(current),eligible:fresh&&current.available===1&&cost!==null&&(simulation?confidence>=60:Boolean(economics.best))};
}
const list=s=>(s||'').split(',').map(v=>v.trim().toLocaleLowerCase('pt-BR')).filter(Boolean);
export function matchCommunities(o,analysis,groups,global,now=new Date()){
 if(!analysis.eligible||!inWindow(global,now))return [];
 return groups.filter(g=>{
  if(!publicEligible(g)||analysis.score<g.min_score)return false;
  if(!analysis.simulation&&analysis.economics.best?.kind==='platform_promotion'&&(g.requires_history||g.requires_coupon||['premium','ofertas-imperdiveis'].includes(g.slug)))return false;
  if(g.requires_history&&!analysis.history?.positive||g.requires_coupon&&(!o.coupon||(!analysis.simulation&&analysis.economics.best?.kind!=='coupon'))||g.requires_expiry&&!o.expires_at)return false;
  const cost=total(o);if(g.min_price_cents!=null&&cost<g.min_price_cents||g.max_price_cents!=null&&cost>g.max_price_cents)return false;
  const cat=o.category.toLocaleLowerCase('pt-BR'),include=list(g.category_include),exclude=list(g.category_exclude),providers=list(g.provider_filter);
  const original=list(String(o.category_original||'').replaceAll(' > ',','));const cats=[cat,...original];
  if(include.length&&!cats.some(c=>include.includes(c))||cats.some(c=>exclude.includes(c))||providers.length&&!providers.includes(o.provider))return false;
  // Only an internally classified, matching segment can use the default when no custom taxonomy exists.
  if(g.kind==='segment'&&!include.length&&!(['title_rule','store_category','ai'].includes(o.category_source)&&o.category_segment===g.slug))return false;
  const rule={enabled:1,days_mask:g.days_mask??global.days_mask,start_minute:g.start_minute??global.start_minute,end_minute:g.end_minute??global.end_minute};
  return inWindow(rule,now);
 }).map(g=>g.slug);
}
export function draftText(o,a){
 const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const lines=[o.title,'Preço do produto: '+money(o.price_cents),shippingNotice];
 if(o.facts)lines.push(o.facts);if(o.caveats)lines.push('Atenção: '+o.caveats);
 if(!a.simulation&&economyLine(a))lines.push(economyLine(a));
 if(a.history?.positive&&(a.simulation||!a.economics?.best||a.economics.best.kind!=='history'))lines.push('O preço do produto está '+a.history.saving_pct.toFixed(1).replace('.',',')+'% abaixo da mediana observada em '+a.history.days+' dias.');
 if(o.coupon&&(a.simulation||a.economics?.best?.kind==='coupon'))lines.push('Cupom informado: '+o.coupon+' (confirme as condições).');
 if(a.simulation===false&&!a.economics?.best)lines.push('Sem economia comprovada — não publicar.');
 lines.push('Preço, estoque e condições podem mudar.',affiliateNotice,'Rascunho interno — link comissionado e revisão pendentes.');
 return lines.join('\n');
}
