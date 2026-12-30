import {classifyLomadee} from './lomadee-product.js';
import {makeAd} from './auto-hunt.js';
// Shopee Affiliate Open API (GraphQL, Brazil). Titular 18/12/2026: Shopee is the main volume supplier once the API key is released.
// Official calls only: productOfferV2 for live price/discount/sales, generateShortLink for our own tracked affiliate link.
export const API='https://open-api.affiliate.shopee.com.br/graphql';
// Shopee discount is the store's own "de/por": demand a real, not cosmetic, discount (same floor as AliExpress).
export const SHOPEE_MIN_PCT=20,SHOPEE_MIN_CENTS=1000,SHOPEE_MAX_PCT=85,SHOPEE_MIN_SALES=50,SHOPEE_MIN_RATING=4.5;
// Rotating Portuguese searches, one family of groups each, so every segment gets a turn during the day.
export const searches=['utilidades cozinha','organizador casa','ferramentas','acessorios carro','moto acessorios','pet cachorro gato','fitness academia','brinquedo infantil','roupa infantil','fone bluetooth','gamer mouse teclado','maquiagem','perfume','tenis masculino','vestido feminino','bolsa feminina','relogio'];
const linkHosts=['s.shopee.com.br','shope.ee','shopee.com.br'];
const productHosts=['shopee.com.br','www.shopee.com.br'];
const safeText=(v,max)=>typeof v==='string'&&v.trim().length>=3&&v.length<=max&&!/[\r\n]|https?:\/\/|www\./i.test(v)?v.trim().replace(/\s+/g,' '):null;
export const shopeeCents=v=>{const s=String(v??'').trim();if(!/^\d{1,7}(?:\.\d{1,5})?$/.test(s))return null;const n=Math.round(Number(s)*100);return n>0?n:null;};
const validId=v=>/^\d{1,20}$/.test(String(v??''));
export function shopeeConfig(env){
 const id=env.SHOPEE_APP_ID,secret=env.SHOPEE_APP_SECRET;
 if(env.SHOPEE_ENABLED==='false'||typeof id!=='string'||!/^\d{4,20}$/.test(id)||typeof secret!=='string'||secret.length<8||secret.length>200||/\s/.test(secret))return null;
 return {id,secret};
}
// Official scheme: SHA256 hex of AppId + Timestamp(seconds) + exact request body + Secret.
export async function shopeeSignature(id,timestamp,payload,secret){
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id+timestamp+payload+secret)))].map(n=>n.toString(16).padStart(2,'0')).join('');
}
async function call(fetcher,cfg,query,now){
 const payload=JSON.stringify({query}),ts=String(Math.floor(now.getTime()/1000));
 const sign=await shopeeSignature(cfg.id,ts,payload,cfg.secret);
 const r=await fetcher(API,{method:'POST',redirect:'manual',headers:{'content-type':'application/json',accept:'application/json',authorization:'SHA256 Credential='+cfg.id+', Timestamp='+ts+', Signature='+sign},body:payload,signal:AbortSignal.timeout(15000)});
 if(!r.ok){await r.body?.cancel();throw Error('HTTP '+r.status);}
 const reader=r.body?.getReader();if(!reader)throw Error('Resposta vazia');let n=0;const parts=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>1000000){await reader.cancel();throw Error('Resposta excede limite');}parts.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(n);let i=0;for(const x of parts){bytes.set(x,i);i+=x.length;}
 const body=JSON.parse(new TextDecoder().decode(bytes));
 // GraphQL errors come with HTTP 200: 10020 signature/credential, 10030 rate limit, 10035 no API access, 11001 params.
 if(Array.isArray(body?.errors)&&body.errors.length)throw Error('shopee_'+String(body.errors[0]?.extensions?.code??'error').replace(/[^a-zA-Z0-9_.-]/g,'').slice(0,40));
 return body;
}
const fields='itemId shopId productName priceMin priceMax priceDiscountRate sales ratingStar commissionRate productLink offerLink periodEndTime';
export const offerQuery=(keyword,page=1,limit=50)=>'{productOfferV2(keyword:'+JSON.stringify(keyword)+',sortType:2,page:'+Number(page)+',limit:'+Number(limit)+'){nodes{'+fields+'} pageInfo{page limit hasNextPage}}}';
export const shortLinkQuery=(url,subIds)=>'mutation{generateShortLink(input:{originUrl:'+JSON.stringify(url)+',subIds:'+JSON.stringify(subIds)+'}){shortLink}}';
export function affiliateLink(raw){
 try{const u=new URL(raw);return u.protocol==='https:'&&linkHosts.includes(u.hostname)&&!u.username&&!u.password&&!u.port&&raw.length<=600?u.href:null;}catch{return null;}
}
// Canonical product page: /product/<shop>/<item> or "...-i.<shop>.<item>", always our own canonical form.
export function productUrl(raw,shop,item){
 try{const u=new URL(raw);if(u.protocol!=='https:'||!productHosts.includes(u.hostname)||u.username||u.password||u.port)return null;
  const m=u.pathname.match(/^\/product\/(\d{1,20})\/(\d{1,20})\/?$/)||u.pathname.match(/-i\.(\d{1,20})\.(\d{1,20})\/?$/);
  return m&&m[1]===String(shop)&&m[2]===String(item)?'https://shopee.com.br/product/'+m[1]+'/'+m[2]:null;}catch{return null;}
}
const nodesOf=body=>{const list=body?.data?.productOfferV2?.nodes;return Array.isArray(list)?list:[];};
// Pure selection: single price in BRL, real discount, sales and rating, commission paid, internal classification.
export function shopeeCandidates(body,now=new Date()){
 const out=[],seen=new Set(),stats={variants:0};
 for(const x of nodesOf(body).slice(0,50)){
  const id=String(x?.itemId??''),shop=String(x?.shopId??'');if(!validId(id)||!validId(shop)||seen.has(id))continue;
  const price=shopeeCents(x.priceMin),max=shopeeCents(x.priceMax),rate=Number(x.priceDiscountRate),title=safeText(x.productName,180);
  // Variant price ranges ("a partir de") cannot be announced as one price.
  if(price&&max&&max!==price){stats.variants++;continue;}
  if(!price||!title||!Number.isInteger(rate)||rate<SHOPEE_MIN_PCT||rate>SHOPEE_MAX_PCT)continue;
  const reference=Math.round(price*100/(100-rate));if(reference-price<SHOPEE_MIN_CENTS)continue;
  const url=productUrl(x.productLink,shop,id);if(!url)continue;
  if(!(Number(x.sales)>=SHOPEE_MIN_SALES)||!(parseFloat(x.ratingStar)>=SHOPEE_MIN_RATING)||!(parseFloat(x.commissionRate)>0))continue;
  const end=Number(x.periodEndTime);if(end>0&&end*1000<=now.getTime()+30*60000)continue;
  const cl=classifyLomadee(title,[]);if(!cl||!cl.segment)continue;
  seen.add(id);
  out.push({provider:'shopee',title,url,offerLink:affiliateLink(x.offerLink),price,reference,merchant:'Shopee',variant:id,code:id,endsAt:end>0?end*1000:null,category:cl.category,category_source:cl.category_source,category_segment:cl.segment,category_original:cl.category_original,basis:'catalog_reference'});
 }
 out.stats=stats;
 return out.sort((a,b)=>(1-b.price/b.reference)-(1-a.price/a.reference));
}
export async function huntShopee({env,groups,remaining={},now=new Date(),fetcher=fetch,isExcluded=async()=>false,limit=6,queries=3}){
 const cfg=shopeeConfig(env);if(!cfg)return {ads:[],stats:{state:'disabled'}};
 if(Object.keys(remaining).length&&!Object.values(remaining).some(x=>x>0))return {ads:[],stats:{state:'quota_full'}};
 const slot=Math.floor(now.getTime()/7200000),stats={queries:0,examined:0,variants:0,candidates:0,errors:0,quotaFull:0,links:0,fallbackLinks:0},ads=[],candidates=[],seen=new Set();
 const fail=e=>{stats.errors++;stats.lastError=/^(HTTP \d{3}|shopee_[\w.-]+)$/.test(e?.message||'')?e.message:e?.name==='TimeoutError'?'timeout':'other';};
 for(let i=0;i<queries;i++){
  const keyword=searches[(slot*queries+i)%searches.length];
  try{
   const body=await call(fetcher,cfg,offerQuery(keyword),now);
   stats.queries++;const found=shopeeCandidates(body,now);stats.examined+=nodesOf(body).length;stats.variants+=found.stats.variants;
   for(const c of found)if(!seen.has(c.code)){seen.add(c.code);candidates.push(c);}
  }catch(e){fail(e);if(/^shopee_(10020|10030|10035)$/.test(e?.message||''))break;}
 }
 stats.candidates=candidates.length;
 for(const c of candidates){
  if(ads.length>=limit)break;
  if(await isExcluded(c.code))continue;
  const expiry=Math.min(now.getTime()+2*3600000,c.endsAt||Infinity);
  const draft=makeAd({...c,link:'https://s.shopee.com.br/pending',expiry:new Date(expiry).toISOString(),terms:'Preço e desconto informados pela API oficial de afiliados da Shopee; condições podem mudar.'},groups,now);
  if(!draft)continue;
  const destinations=draft.groups.filter(g=>(remaining[g]??3)>0);if(!destinations.length){stats.quotaFull++;continue;}
  // Our own tracked link; sub IDs feed the Shopee conversion report by segment.
  let link=null;
  try{link=affiliateLink((await call(fetcher,cfg,shortLinkQuery(c.url,['maisbaratoia',c.category_segment.replace(/[^a-z0-9]/g,'').slice(0,40)]),now))?.data?.generateShortLink?.shortLink);}catch(e){fail(e);}
  if(!link&&c.offerLink){link=c.offerLink;stats.fallbackLinks++;}
  if(!link)continue;
  for(const g of destinations)remaining[g]=(remaining[g]??3)-1;
  const {offerLink,endsAt,...rest}=draft;
  ads.push({...rest,link,draft:draft.draft.replace(/https:\/\/s\.shopee\.com\.br\/pending$/,link),groups:destinations});stats.links++;
 }
 return {ads,stats};
}
