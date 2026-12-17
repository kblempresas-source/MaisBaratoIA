import {total} from './intelligence.js';
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const labels={shopee:'Shopee','mercado-livre':'Mercado Livre',amazon:'Amazon',magalu:'Magalu',lomadee:'Lomadee'};
const compact=s=>String(s??'').replace(/[\r\n\t*]/g,' ').trim().slice(0,70);
const shop=o=>o.provider==='lomadee'?compact(o.merchant)+' (Lomadee)':labels[o.provider]||compact(o.provider);
export const comparisonHeading='Comparação de preços (mesmo produto):';
// A valid checksum is evidence of format, not proof that an advertiser provided a truthful code.
export function gtinKey(value){
 const raw=String(value??'').trim();if(!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(raw)||/^([0-9])\1+$/.test(raw))return null;
 const digits=raw.split('').map(Number),check=digits.pop();let sum=0;
 for(let i=digits.length-1;i>=0;i--)sum+=digits[i]*((digits.length-1-i)%2===0?3:1);
 return (10-sum%10)%10===check?'gtin:'+raw.padStart(14,'0'):null;
}
export async function comparisonFor(db,o,now=new Date()){
 const identity=await first(db,'SELECT equivalence_key FROM equivalence_keys WHERE listing_id=?',o.listing_id);
 if(!identity||total(o)===null)return {key:null,lines:[],offers:[]};
 const at=now.toISOString(),since=new Date(now.getTime()-6*3600000).toISOString();
 const rows=await all(db,`SELECT l.provider,l.merchant,l.condition,l.id listing_id,p.id,p.price_cents,p.shipping_cents,p.coupon,p.expires_at,p.observed_at,p.evidence_kind
 FROM equivalence_keys e JOIN listings l ON l.id=e.listing_id JOIN price_observations p ON p.listing_id=l.id
 WHERE e.equivalence_key=? AND l.condition=? AND p.evidence_kind=? AND p.available=1 AND p.shipping_cents IS NOT NULL
 AND p.observed_at>=? AND p.observed_at<=? AND (p.expires_at IS NULL OR p.expires_at>?)
 AND p.id=(SELECT n.id FROM price_observations n WHERE n.listing_id=l.id AND n.evidence_kind=p.evidence_kind ORDER BY n.observed_at DESC LIMIT 1)
 AND (p.evidence_kind='simulation' OR EXISTS(SELECT 1 FROM provider_policies q WHERE q.provider=l.provider AND q.catalog=1 AND q.history_allowed=1 AND q.retention_days>0 AND q.channel_allowed=1 AND q.verified_at IS NOT NULL AND length(q.evidence)>0 AND datetime(p.observed_at)>datetime(?,'-'||q.retention_days||' days')))
 ORDER BY p.price_cents+p.shipping_cents,p.id LIMIT 100`,identity.equivalence_key,o.condition,o.evidence_kind,since,at,at,at);
 const chosen=rows.find(x=>x.id===o.id);const key=JSON.stringify([identity.equivalence_key,o.condition,o.evidence_kind]);
 if(!chosen)return {key,lines:[],offers:[]};
 const distinct=new Map([[shop(chosen),chosen]]);
 for(const x of rows){if(!distinct.has(shop(x)))distinct.set(shop(x),x);}
 const alternatives=[...distinct.values()].filter(x=>x.id!==chosen.id).sort((a,b)=>total(a)-total(b)||a.id.localeCompare(b.id)).slice(0,4);
 if(!alternatives.length)return {key,lines:[],offers:[]};
 const offers=[chosen,...alternatives].sort((a,b)=>total(a)-total(b)||a.id.localeCompare(b.id));
 const lines=[comparisonHeading,...offers.map(x=>'- '+shop(x)+': '+money(total(x))+' (produto '+money(x.price_cents)+' + frete '+money(x.shipping_cents)+')'+(x.id===chosen.id?' — selecionada':'')+(x.coupon?' · Cupom informado; conferir condições.':'')),'Valores observados, com frete informado; condições, CEP e disponibilidade podem variar.'];
 return {key,lines,offers};
}
export function appendComparison(draft,comparison){
 return comparison.lines.length?draft+'\n\n'+comparison.lines.join('\n'):draft;
}
export function comparisonCurrent(content,comparison){
 return comparison.lines.length?content.includes(comparison.lines.join('\n')):!content.includes(comparisonHeading);
}
