import {magaluLinkForObservation} from './magalu.js';
import {providerKeys,textField,integer,inWindow} from './domain.js';
import {lomadeeOrganizations,requireLomadeeOrganization,directBrand,lomadeePriceUnits,lomadeePriceCents} from './lomadee-scope.js';
import {observationInput} from './intelligence.js';
import {catalogSignal} from './offer-economics.js';
import {storeObservation} from './catalog.js';
import {gtinKey} from './offer-comparison.js';
import {lomadeePhysical,classifyLomadee} from './lomadee-product.js';
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
const run=(db,s,...p)=>db.prepare(s).bind(...p).run();
const known=Object.freeze({
 shopee:{mode:'authorized_import',docs:'https://affiliate.shopee.com.br/open_api',note:'Garimpo automático pela API oficial de afiliados (productOfferV2 e generateShortLink) pronto e desligado até cadastrar SHOPEE_APP_ID e SHOPEE_APP_SECRET.'},
 'mercado-livre':{mode:'authorized_import',docs:'https://developers.mercadolivre.com.br/crie-uma-aplicacao-no-mercado-livre',note:'API de afiliados indisponível segundo documentação pública; usar dados e links obtidos pelos meios permitidos.'},
 amazon:{mode:'authorized_import',docs:'https://associados.amazon.com.br/help/operating/policies',note:'Rastreamento de preços exige aprovação específica; não persistir catálogo, usar IA ou publicar sem autorização adequada.'},
 magalu:{mode:'authorized_import',docs:'https://ia.magalu.com.br/static/link.html',note:'API oficial de links testada; entrada de seleções promocionais autorizadas. Não é API de descoberta de catálogo.'},
 hotmart:{mode:'planned_digital',docs:'https://developers.hotmart.com/',note:'Produtos digitais. Central assistida disponível; API e atribuição de afiliado ainda não validadas.'},
 lomadee:{mode:'catalog_api',docs:'https://docs.lomadee.com.br/api-reference/affiliate/products/all',note:'Endpoint oficial de catálogo; requer products:read, condições de retenção e aprovação comercial.'},
 aliexpress:{mode:'catalog_api',docs:'https://openservice.aliexpress.com/doc/api.htm',note:'API oficial de afiliados: preço em BRL com envio ao Brasil e link com Tracking ID próprio.'}
});
export const providerCapabilities=()=>providerKeys.map(id=>({id,...known[id]}));
export async function requireHistoryPolicy(db,provider){
 const p=await first(db,"SELECT * FROM provider_policies WHERE provider=?",provider);
 if(!p?.catalog||!p?.history_allowed||!p?.retention_days||!p?.verified_at||!p?.evidence)throw Error('Confirme permissão de catálogo e histórico');
 return p;
}
const string=v=>typeof v==='string'?v:'';
function normalizedForm(item,provider,simulation,now){
 if(!item||typeof item!=='object'||Array.isArray(item))throw Error('Registro inválido');
 if(item.provider!==provider)throw Error('Provedor inválido');
 const form=new URLSearchParams();
 for(const k of ['external_id','variant','title','category','merchant','condition','source_ref','observed_at','price_cents','list_price_cents','shipping_cents','coupon','expires_at','rating','review_count','seller_rating','facts','caveats','benefit_grade','benefit_evidence','feature_grade','feature_evidence','gtin','category_original','category_source','classification_evidence','category_segment']){
  const v=item[k];if(v!==undefined&&v!==null){if(typeof v!=='string'&&typeof v!=='number')throw Error('Campo inválido');form.set(k,String(v));}
 }
 form.set('provider',provider);form.set('evidence_kind',simulation?'simulation':'manual_authorized');if(item.available===true||item.available===1)form.set('available','on');if(![true,false,1,0].includes(item.available))throw Error('Estoque inválido');
 observationInput(form,{simulation,now});if(form.has('gtin')&&!gtinKey(form.get('gtin')))throw Error('GTIN inválido');return form;
}
export async function importBatch(db,provider,items,{actor,simulation,now=new Date(),env={}}){
 if(!providerKeys.includes(provider)||!Array.isArray(items)||items.length<1||items.length>20)throw Error('Lote inválido (1 a 20 registros)');
 if(!simulation){await requireHistoryPolicy(db,provider);if(provider==='lomadee')for(const item of items){requireLomadeeOrganization(env,item?.external_id,item?.merchant);if(!lomadeePhysical(item?.title,item?.category))throw Error('Produto Lomadee inválido: serviço, desconto genérico ou categoria não confirmada');}}
 // Validate every item before the first write. Individual observations remain immutable; duplicates are counted.
 const forms=items.map(item=>normalizedForm(item,provider,simulation,now));
 let imported=0,duplicates=0;
 for(const form of forms){try{await storeObservation(db,form,{actor,simulation,now});imported++;}catch(e){if(/UNIQUE constraint failed/i.test(String(e)))duplicates++;else throw e;}}
 return {imported,duplicates};
}
async function readJson(response){
 if(!response.ok)throw Error('provider_http_'+response.status);
 const reader=response.body?.getReader();if(!reader)throw Error('provider_empty');const chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>512000){await reader.cancel();throw Error('provider_response_limit');}chunks.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}return JSON.parse(new TextDecoder().decode(bytes));
}
export function normalizeLomadee(body,now=new Date(),units=null){
 if(!Array.isArray(body?.data))throw Error('provider_schema');
 const result=[];
 for(const p of body.data.slice(0,50)){
  if(p.available!==true||typeof p.name!=='string'||typeof p.organizationId!=='string'||!p.id)continue;
  for(const o of (Array.isArray(p.options)?p.options.slice(0,200):[])){
   if(o.available!==true||!o.id||typeof o.seller!=='string'||!o.seller||!Array.isArray(o.pricing)||o.pricing.length!==1)continue;
   // Commercial calls supply explicit units; null is only the legacy documented-cent diagnostic mode.
   const price=lomadeePriceCents(o.pricing[0]?.price,units===null?'cents':units.get(p.organizationId));if(price===null)continue;
   const listPrice=lomadeePriceCents(o.pricing[0]?.listPrice,units===null?'cents':units.get(p.organizationId));
   const cats=Array.isArray(o.categories)?o.categories:[];const classification=classifyLomadee(p.name,cats);if(!classification)continue;const {category,segment,category_original,category_source,classification_evidence}=classification;
   const gtin=gtinKey(o.ean)?String(o.ean).trim():undefined;
   let public_url=null;try{const u=new URL(p.url);if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.pathname!=='/'&&['www.brinox.com.br','brinox.com.br','www.toymania.com.br','toymania.com.br','www.candide.com.br','candide.com.br','www.funko.com.br','funko.com.br'].includes(u.hostname))public_url=u.origin+u.pathname;}catch{}

   // No inferred free shipping, ratings, seller trust, condition, or promotional discount.
   result.push({provider:'lomadee',external_id:(p.organizationId+':'+p.id).slice(0,120),variant:String(o.id).slice(0,120),gtin,public_url,title:p.name.slice(0,180),category:category.slice(0,100),category_original,category_source,classification_evidence,category_segment:segment,merchant:o.seller.slice(0,120),condition:'new',source_ref:('lomadee:catalog:'+p.organizationId+':'+p.id+':'+o.id).slice(0,300),observed_at:now.toISOString(),price_cents:price,list_price_cents:listPrice,shipping_cents:null,available:true,caveats:'Condição do produto a confirmar antes de publicar.'});
  }
 }
 // Prioritize research signals, never treat them as verified discounts. Bound D1 imports.
 return result.sort((a,b)=>(catalogSignal(b)?.saving_pct??0)-(catalogSignal(a)?.saving_pct??0)||(catalogSignal(b)?.saving_cents??0)-(catalogSignal(a)?.saving_cents??0)).slice(0,20);
}
export async function searchLomadee(apiKey,query,fetcher=fetch,now=new Date(),organizations=null,units=null){
 if(typeof apiKey!=='string'||!apiKey||apiKey.length>512)throw Error('provider_credentials_missing');
 query=textField(query,2,100,'Busca');
 const url=new URL('https://api.lomadee.com.br/affiliate/products');url.searchParams.set('search',query);url.searchParams.set('limit','50');url.searchParams.set('isAvailable','true');if(organizations?.size)url.searchParams.set('organizationIds',[...organizations].join(','));
 const res=await fetcher(url.toString(),{headers:{'x-api-key':apiKey,accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(12000)});
 return normalizeLomadee(await readJson(res),now,units);
}
export async function runLomadee(db,env,query,actor,now=new Date(),fetcher=fetch){
 // No real API call without an explicit activation, documented permission and operating window.
 if(env.APP_ENV!=='production'||env.LOMADEE_ENABLED!=='true'||env.LOMADEE_NEW_ONLY!=='true'||!env.LOMADEE_API_KEY)throw Error('Integração desativada');
 await requireHistoryPolicy(db,'lomadee');
 const approved=lomadeeOrganizations(env),units=lomadeePriceUnits(env);const organizations=new Set([...approved].filter(id=>units.has(id)));if(!organizations.size)throw Error('Confirme organizações complementares e unidades monetárias autorizadas');
 if(!inWindow(await first(db,'SELECT * FROM settings WHERE id=1'),now))throw Error('Fora da janela operacional');
 query=textField(query,2,100,'Busca');const id=crypto.randomUUID(),at=now.toISOString();
 const r=await run(db,"INSERT INTO provider_runs(id,provider,query,started_at,status) SELECT ?,'lomadee',?,?,'running' WHERE NOT EXISTS(SELECT 1 FROM provider_runs WHERE provider='lomadee' AND started_at>?)",id,query,at,new Date(now.getTime()-15*60000).toISOString());
 if(r.meta.changes!==1)throw Error('Limite de coleta: aguarde 15 minutos');
 try{const found=await searchLomadee(env.LOMADEE_API_KEY,query,fetcher,now,organizations,units);const items=found.filter(item=>organizations.has(item.external_id.split(':')[0])&&!directBrand(item.merchant));
  const result=items.length?await importBatch(db,'lomadee',items,{actor,simulation:false,now,env}):{imported:0,duplicates:0};
  await run(db,"UPDATE provider_runs SET finished_at=?,status='done',imported=?,skipped=? WHERE id=?",new Date().toISOString(),result.imported,result.duplicates,id);return result;
 }catch(e){await run(db,"UPDATE provider_runs SET status='failed',finished_at=?,error_code=? WHERE id=?",new Date().toISOString(),/^provider_http_\d{3}$/.test(e.message)?e.message:'provider_failure',id);throw Error('Falha de coleta; consulte o estado da integração');}
}
export function verifiedHostUrl(raw,hosts){
 if(typeof raw!=='string'||raw.length>1200)return null;
 try{const u=new URL(raw);const allowed=hosts.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);if(u.protocol!=='https:'||u.username||u.password||u.port||!allowed.includes(u.hostname.toLowerCase()))return null;return u.href;}catch{return null;}
}
export async function saveAffiliateLink(db,oid,url,source,actor,now=new Date(),env={},destination=null){
 const o=await first(db,"SELECT l.provider,l.external_id,l.merchant,o.evidence_kind FROM price_observations o JOIN listings l ON l.id=o.listing_id WHERE o.id=?",oid);
 if(!o||o.evidence_kind!=='manual_authorized')throw Error('Observação inválida');
 if(o.provider==='magalu'&&!magaluLinkForObservation(url,destination,o.external_id))throw Error('Confirme link da loja ou OneLink e destino do produto');
 if(o.provider==='lomadee')requireLomadeeOrganization(env,o.external_id,o.merchant);
 const p=await first(db,'SELECT * FROM provider_policies WHERE provider=?',o.provider);
 const href=verifiedHostUrl(url,p?.affiliate_hosts??'');
 if(!p?.links||!p?.channel_allowed||!p?.verified_at||!href)throw Error('Confirme permissões e domínio do link');
 source=textField(source,3,300,'Origem');
 await db.batch([db.prepare("INSERT INTO affiliate_links(observation_id,url,verified_at,source_ref,reviewer) VALUES(?,?,?,?,?) ON CONFLICT(observation_id) DO UPDATE SET url=excluded.url,verified_at=excluded.verified_at,source_ref=excluded.source_ref,reviewer=excluded.reviewer").bind(oid,href,now.toISOString(),source,actor),db.prepare('INSERT INTO audit_log(id,actor,action,entity) VALUES(?,?,?,?)').bind(crypto.randomUUID(),actor,'affiliate.link.verify',oid)]);
}
export async function verifyEquivalence(db,listingId,key,evidence,actor,now=new Date()){
 key=textField(key,3,120,'Identidade equivalente');if(!/^[a-zA-Z0-9:_-]+$/.test(key))throw Error('Identidade inválida');
 evidence=textField(evidence,5,500,'Evidência');
 await run(db,"INSERT INTO equivalence_keys(listing_id,equivalence_key,evidence,verified_at,reviewer) VALUES(?,?,?,?,?) ON CONFLICT(listing_id) DO UPDATE SET equivalence_key=excluded.equivalence_key,evidence=excluded.evidence,verified_at=excluded.verified_at,reviewer=excluded.reviewer",listingId,key,evidence,now.toISOString(),actor);
}
export async function compareEquivalent(db,now=new Date()){
 const rows=await all(db,`SELECT e.equivalence_key,l.id,l.title,l.provider,l.variant,l.condition,o.price_cents total,o.observed_at,o.evidence_kind
 FROM equivalence_keys e JOIN listings l ON l.id=e.listing_id JOIN price_observations o ON o.listing_id=l.id
 WHERE (o.evidence_kind='simulation' OR EXISTS(SELECT 1 FROM provider_policies pp WHERE pp.provider=l.provider AND pp.catalog=1 AND pp.history_allowed=1 AND pp.retention_days>0 AND datetime(o.observed_at)>datetime('now','-'||pp.retention_days||' days'))) AND o.available=1 AND o.price_cents>0 AND o.observed_at>=? AND o.observed_at<=? AND (o.expires_at IS NULL OR o.expires_at>?)
 AND o.id=(SELECT p.id FROM price_observations p WHERE p.listing_id=l.id AND p.evidence_kind=o.evidence_kind ORDER BY p.observed_at DESC LIMIT 1)
 ORDER BY e.equivalence_key,total LIMIT 200`,new Date(now.getTime()-6*3600000).toISOString(),now.toISOString(),now.toISOString());
 const groups=new Map();for(const r of rows){const key=JSON.stringify([r.equivalence_key,r.condition,r.evidence_kind]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}
 return [...groups.values()].filter(xs=>new Set(xs.map(x=>x.provider)).size>=2);
}
