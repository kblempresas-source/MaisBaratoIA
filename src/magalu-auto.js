import {magaluCode,magaluLinkForObservation} from './magalu.js';
import {resolvedMagalu,magaluCommercialPrice} from './magalu-batch.js';
import {classifyLomadee} from './lomadee-product.js';
import {makeAd} from './auto-hunt.js';
// Owner decision 18/12/2026: Magalu ads need at least 15% and R$10 off the store's announced reference.
export const MAGALU_MIN_PCT=0.15;
const root='https://ia.magalu.com.br',store='in_1589922';
const safeText=(v,max)=>typeof v==='string'&&v.trim().length>=2&&v.length<=max&&!/[\r\n]|https?:\/\/|www\./i.test(v)?v.trim():null;
const id=v=>typeof v==='string'&&/^[a-z0-9_-]{1,100}$/i.test(v);
const cents=v=>Number.isSafeInteger(v)&&v>0&&v<=100000000;
async function json(fetcher,url,body){
 const r=await fetcher(url,{method:body?'POST':'GET',redirect:'manual',headers:{accept:'application/json',...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)});
 if(!r.ok){await r.body?.cancel();throw Error('HTTP '+r.status);}
 const reader=r.body?.getReader();if(!reader)throw Error('Resposta vazia');let n=0;const parts=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>512000){await reader.cancel();throw Error('Resposta excede limite');}parts.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(n);let i=0;for(const p of parts){bytes.set(p,i);i+=p.length;}
 return JSON.parse(new TextDecoder().decode(bytes));
}
// This is our integration contract, not a claim that Magalu publishes this feed.
// Only configure a provider-approved feed whose use and retention are authorized.
export function magaluFeedUrl(env){
 if(env.MAGALU_AUTO_ENABLED!=='true'||env.MAGALU_FEED_AUTHORIZED!=='true'||!env.MAGALU_OFFER_FEED_URL)return null;
 try{const u=new URL(env.MAGALU_OFFER_FEED_URL);if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||u.search||u.pathname==='/'||!u.hostname.includes('.')||/^\d|localhost|\.local$|\.internal$/.test(u.hostname))return null;return u.href;}catch{return null;}
}
export const researchUrl='https://raw.githubusercontent.com/kblempresas-source/MaisBaratoIA/feat/bloco-a-fundacao/data/magalu-research.json';
export function normalizeMagaluResearch(body,now=new Date()){
 if(!Array.isArray(body?.items)||body.items.length>10)throw Error('Pesquisa inválida');
 const rows=[],seen=new Set();
 for(const x of body.items){const code=magaluCode(x?.source_url),checked=Date.parse(x?.checked_at),reference=x?.reference_cents;
  const seller=safeText(x?.seller_name,100);let u;try{u=new URL(x.source_url);}catch{continue;}
  if(u.hostname!=='www.magazineluiza.com.br'||u.hash||[...u.searchParams.keys()].some(k=>k!=='seller_id')||u.searchParams.get('seller_id')!==x.seller_id||!code||code!==String(x.code||'').toLowerCase()||seen.has(code)||!id(x.seller_id)||!seller||x.purchase_button_seen!==true||x.page_indexed_today!==true||x.coupon_required!==false||x.condition!=='new'||x.payment_terms!=='Pix'||!cents(x.price_cents)||!cents(reference)||reference-x.price_cents<1000||(reference-x.price_cents)/reference<MAGALU_MIN_PCT||!Number.isFinite(checked)||checked>now.getTime()||checked<now.getTime()-45*60000)continue;
  seen.add(code);rows.push({code,price:x.price_cents,reference,sellerId:x.seller_id,seller,terms:'Pagamento no Pix',expiry:new Date(checked+45*60000).toISOString(),research:true});
 }return rows;
}
export function normalizeMagaluFeed(body,now=new Date()){
 if(!Array.isArray(body?.items)||body.items.length>100)throw Error('Formato de feed inválido');
 const seen=new Set(),rows=[];
 for(const x of body.items){
  const code=magaluCode(x?.source_url),checked=Date.parse(x?.checked_at),expires=Date.parse(x?.expires_at);
  const terms=safeText(x?.payment_terms,200),seller=safeText(x?.seller_name,100);
  if(!code||code!==String(x.code||'').toLowerCase()||seen.has(code)||!id(x.seller_id)||!seller||!terms||x.available!==true||x.condition!=='new'||x.affiliate_eligible!==true||x.coupon_required!==false||!cents(x.price_cents)||!Number.isFinite(checked)||checked>now.getTime()||checked<now.getTime()-30*60000||!Number.isFinite(expires)||expires<=now.getTime())continue;
  if(/\bcupom\b/i.test(terms))continue;
  seen.add(code);rows.push({code,price:x.price_cents,sellerId:x.seller_id,seller,terms,expiry:new Date(Math.min(expires,checked+30*60000,now.getTime()+2*3600000)).toISOString()});
 }
 return rows.filter(x=>Date.parse(x.expiry)>now.getTime());
}
// Magalu's own department code in the canonical product URL maps to our segment groups when the title alone is not specific.
const segments={ud:'casa-utilidades',ep:'casa-utilidades',ed:'casa-utilidades',au:'automotivo',es:'esporte-fitness',br:'mundo-infantil',pe:'mundo-pet',md:'moda-estilo'};
const cats={ud:'Casa',au:'Automotivo',es:'Esporte e Fitness',br:'Infantil',pe:'Pet',md:'Moda',te:'Eletrônicos',fs:'Ferramentas',ep:'Casa',ed:'Casa'};
export function magaluBatchAds(body,rows,account,groups,remaining,now=new Date(),limit=6){
 if(!Array.isArray(body?.links)||String(body.promoter_id)!==account.promoter||String(body.store_name||'').toLowerCase()!==account.name)throw Error('Resposta de loja divergente');
 const byCode=new Map(rows.map(x=>[x.code,x])),seen=new Set(),ads=[];const stats={received:body.links.length,priceMismatch:0,rejected:0,noGroup:0,quotaFull:0};
 for(const x of body.links){
  const code=String(x?.navigation_id||'').toLowerCase(),row=byCode.get(code);
  if(!row||seen.has(code)||body.links.filter(y=>String(y?.navigation_id||'').toLowerCase()===code).length!==1||x.status!=='success'||String(x.promoter_id)!==account.promoter||x.seller_id!==row.sellerId){stats.rejected++;continue;}
  seen.add(code);
  const price=magaluCommercialPrice(x),title=safeText(x.title,180),dest=x.canonical_product_url;
  const link=magaluLinkForObservation(x.affiliate_url,dest,code);
  if(!price||price.current!==row.price||(row.research&&price.reference!==row.reference)){stats.priceMismatch++;continue;}
  if(!link||magaluCode(dest)!==code||!title||Date.parse(row.expiry)<=now.getTime()||price.reference-price.current<1000||(price.reference-price.current)/price.reference<MAGALU_MIN_PCT){stats.rejected++;continue;}
  const u=new URL(dest),parts=u.pathname.split('/'),dept=parts[parts.indexOf('p')+2],cat=cats[dept];let cl=classifyLomadee(title,cat?[cat]:[]);
  // Magalu's official department beats a loose title keyword (e.g. a toy 'bolsa de construção' is not fashion).
  if(cl&&segments[dept]&&cl.segment!==segments[dept]&&!['colecionaveis','religioso'].includes(cl.segment))cl={...cl,segment:segments[dept],category:cats[dept]||cl.category,category_source:'store_category'};
  // Official department beats a single loose title word (18/12: Mega Bloks "Bolsa de Construção" in Brinquedos went to Moda).
  else if(cl&&cl.segment&&segments[dept]&&cl.segment!==segments[dept])cl={...cl,segment:segments[dept],category_source:'store_category'};
  if(!cl){stats.rejected++;continue;}
  const ad=makeAd({provider:'magalu',title,merchant:row.seller,url:dest,price:price.current,reference:price.reference,category:cl.category,category_source:cl.category_source,category_original:cl.category_original,category_segment:cl.segment,category_hint:cat||'',expiry:row.expiry,terms:'Vendido por '+row.seller+'. '+row.terms+'; preço confirmado na API Magalu. '+(row.research?'Opção de compra exibida na página pesquisada; estoque e entrega por CEP não confirmados.':'Disponibilidade conforme fonte autorizada, sujeita a alteração.'),link,basis:'catalog_reference'},groups,now);
  if(!ad){stats.noGroup++;continue;}
  if(row.research)ad.draft=ad.draft.replace('Referência informada no catálogo:','Referência anunciada na página da loja:');
  ad.groups=ad.groups.filter(g=>(remaining[g]??3)>0);if(!ad.groups.length){stats.quotaFull++;continue;}
  for(const g of ad.groups)remaining[g]=(remaining[g]??3)-1;
  ads.push({...ad,code});if(ads.length>=limit)break;
 }
 return {ads,stats};
}
export async function huntMagalu({env,groups,remaining={},now=new Date(),fetcher=fetch,isExcluded=async()=>false,reserve=async()=>true,limit=6}){
 const feed=magaluFeedUrl(env),research=env.MAGALU_RESEARCH_ENABLED==='true'||env.MAGALU_RESEARCH_ENABLED===true;
 if(!feed&&!research)return {ads:[],stats:{state:'source_missing'}};
 // Never spend a link request when no group can receive a new ad today.
 if(Object.keys(remaining).length&&!Object.values(remaining).some(x=>x>0))return {ads:[],stats:{state:"quota_full"}};
 const input=feed?normalizeMagaluFeed(await json(fetcher,feed),now):normalizeMagaluResearch(await json(fetcher,researchUrl+'?slot='+Math.floor(now.getTime()/300000)),now);
 const selected=[];
 for(const row of input){if(await isExcluded(row.code)||!await reserve(row.code))continue;selected.push(row);if(selected.length>=10)break;}
 if(!selected.length)return {ads:[],stats:{state:'no_current_candidates',input:input.length}};
 const account=resolvedMagalu(await json(fetcher,root+'/api/v1/links/resolve-store?store_name='+store));
 const body=await json(fetcher,root+'/api/v1/links/bulk',{store_name:account.name,navigation_ids:selected.map(x=>x.code),utm_campaign:'maisbarato_'+crypto.randomUUID().replaceAll('-',''),utm_source:'whatsapp'});
 return magaluBatchAds(body,selected,account,groups,remaining,now,limit);
}
