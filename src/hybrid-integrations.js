import {providerKeys,textField,integer} from './domain.js';
import {lomadeeOrganizations,lomadeePriceUnits} from './lomadee-scope.js';
import {classifyLomadee} from './lomadee-product.js';
const methods=Object.freeze({
 lomadee:{primary:'API oficial',alternative:'Portal autorizado / importação'},
 shopee:{primary:'Portal assistido (API pendente)',alternative:'API oficial quando liberada'},
 'mercado-livre':{primary:'Portal assistido',alternative:'Feed ou exportação autorizada'},
 amazon:{primary:'Portal / SiteStripe quando permitido',alternative:'API ou exportação autorizada'},
 magalu:{primary:'Portal assistido',alternative:'Exportação autorizada'}
});
export const integrationMethods=()=>providerKeys.map(id=>({id,...methods[id]}));
export function assistedOffer(f,now=new Date()){
 const provider=f.get('provider');
 if(!providerKeys.includes(provider)||f.get('attested')!=='on'||f.get('available')!=='on')throw Error('Confirme origem autorizada e disponibilidade');
 const source=textField(f.get('source_url'),10,275,'Fonte');
 let u;try{u=new URL(source)}catch{throw Error('Fonte inválida')}
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||u.pathname==='/')throw Error('Fonte inválida: informe URL HTTPS pública sem parâmetros');
 // This URL is an evidence reference, never fetched by the Worker.
 const raw=String(f.get('price_brl')||'').trim();
 if(!/^\d{1,7}(?:[,.]\d{1,2})?$/.test(raw))throw Error('Preço inválido: informe reais, sem separador de milhar');
 const [whole,decimal='']=raw.replace(',','.').split('.');
 const price_cents=Number(whole)*100+Number(decimal.padEnd(2,'0'));
 if(!Number.isSafeInteger(price_cents)||price_cents<1||price_cents>100000000)throw Error('Preço inválido');
 const condition=f.get('condition');if(!['new','used','refurbished'].includes(condition))throw Error('Condição inválida');
 const title=textField(f.get('title'),2,180,'Título'),original=textField(f.get('category')||'',0,100,'Categoria');
 const derived=classifyLomadee(title,original?[original]:[]);
 const internal=derived?.category_source==='title_rule'&&(!original||original.toLocaleLowerCase('pt-BR')===derived.category.toLocaleLowerCase('pt-BR'))?derived:null;
 const category=internal?.category||textField(original,2,100,'Categoria');
 const benefit_grade=f.get('benefit_grade')?integer(f.get('benefit_grade'),0,25,'Custo-benefício'):null;
 const benefit_evidence=textField(f.get('benefit_evidence')||'',benefit_grade===null?0:10,400,'Evidência de custo-benefício');
 return {provider,benefit_grade,benefit_evidence,...(internal?{category_original:original,category_source:'title_rule',classification_evidence:internal.classification_evidence,category_segment:internal.segment}:{}),external_id:textField(f.get('external_id'),1,120,'Código'),variant:textField(f.get('variant'),1,120,'Variante'),title,category,merchant:textField(f.get('merchant'),1,120,'Loja'),condition,source_ref:'portal_assistido: '+u.href,observed_at:now.toISOString(),price_cents,available:true,facts:textField(f.get('facts')||'',0,800,'Características'),caveats:textField(f.get('caveats')||'',0,800,'Ressalvas')};
}
export async function hybridData(env){
 const rows=(await env.DB.prepare('SELECT name,organization_id,channel_matched,sample_unit,sample_evidence,matched_at FROM lomadee_brands ORDER BY name').bind().all()).results;
 let approved=new Set(),units=new Map();try{approved=lomadeeOrganizations(env);units=lomadeePriceUnits(env)}catch{/* show unconfigured, fail closed in existing commercial gates */}
 return {methods:integrationMethods(),brands:rows.map(r=>({name:r.name,channelMatched:r.channel_matched===1,sampleUnit:r.sample_unit,sampleEvidence:r.sample_evidence,scopeApproved:!!r.organization_id&&approved.has(r.organization_id),unitConfigured:!!r.organization_id&&units.has(r.organization_id)}))};
}
