import {classifyLomadee} from './lomadee-product.js';
import {makeAd} from './auto-hunt.js';
// AliExpress Portals (Open Platform affiliate API). Titular 18/12/2026: second supplier while Shopee has no API.
// Official signed calls only: live price in BRL shipped to Brazil plus the affiliate link tied to our own tracking ID.
export const API='https://api-sg.aliexpress.com/sync';
// AliExpress "original price" is the store's own reference: demand a real, not cosmetic, discount.
export const ALI_MIN_PCT=0.20,ALI_MIN_CENTS=1000,ALI_MAX_PCT=0.85;
// Rotating Portuguese searches, one family of groups each, so every segment gets a turn during the day.
export const searches=['utilidades cozinha','organizador casa','ferramentas','acessorios carro','pet cachorro gato','fitness academia','brinquedo infantil','gamer mouse teclado','fone bluetooth','maquiagem beleza','relogio masculino','bolsa feminina'];
// Titular 18/12/2026 (regra obrigatória): só produtos enviados do Brasil (armazém local, selo "Do Brasil"),
// nunca importação. Fail closed: sem um sinal explícito de origem Brasil na resposta da API, o produto é descartado.
const brazil=v=>typeof v==='string'&&/^(?:br|bra|brazil|brasil)$/i.test(v.trim());
export const shipFromFields=['ship_from_country','ship_from','ship_from_country_code','warehouse_country','send_goods_country_code','product_ship_from'];
export function shipsFromBrazil(x){return shipFromFields.some(k=>brazil(x?.[k]));}
const linkHosts=['s.click.aliexpress.com','a.aliexpress.com','click.aliexpress.com'];
const productHosts=['www.aliexpress.com','aliexpress.com','pt.aliexpress.com','www.aliexpress.us','m.aliexpress.com'];
const safeText=(v,max)=>typeof v==='string'&&v.trim().length>=3&&v.length<=max&&!/[\r\n]|https?:\/\/|www\./i.test(v)?v.trim().replace(/\s+/g,' '):null;
export const aliCents=v=>{const s=String(v??'').trim();if(!/^\d{1,7}(?:\.\d{1,2})?$/.test(s))return null;const n=Math.round(Number(s)*100);return n>0?n:null;};
export function aliexpressConfig(env){
 const key=env.ALIEXPRESS_APP_KEY,secret=env.ALIEXPRESS_APP_SECRET,tracking=env.ALIEXPRESS_TRACKING_ID;
 if(env.ALIEXPRESS_ENABLED==='false'||typeof key!=='string'||!/^\d{4,20}$/.test(key)||typeof secret!=='string'||secret.length<8||secret.length>200||typeof tracking!=='string'||!/^[A-Za-z0-9_-]{1,60}$/.test(tracking))return null;
 return {key,secret,tracking};
}
export async function signParams(params,secret){
 const base=Object.keys(params).filter(k=>params[k]!=null).sort().map(k=>k+params[k]).join('');
 const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return [...new Uint8Array(await crypto.subtle.sign('HMAC',k,new TextEncoder().encode(base)))].map(n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
}
async function call(fetcher,cfg,method,params,now){
 const p={...params,method,app_key:cfg.key,sign_method:'sha256',timestamp:String(now.getTime()),format:'json',v:'2.0'};
 p.sign=await signParams(p,cfg.secret);
 // Same transport as the gateway's reference clients: signed parameters in the query string, POST.
 const r=await fetcher(API+'?'+new URLSearchParams(p).toString(),{method:'POST',redirect:'manual',headers:{accept:'application/json'},signal:AbortSignal.timeout(15000)});
 if(!r.ok){await r.body?.cancel();throw Error('HTTP '+r.status);}
 const reader=r.body?.getReader();if(!reader)throw Error('Resposta vazia');let n=0;const parts=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>1000000){await reader.cancel();throw Error('Resposta excede limite');}parts.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(n);let i=0;for(const x of parts){bytes.set(x,i);i+=x.length;}
 const body=JSON.parse(new TextDecoder().decode(bytes));
 if(body?.error_response)throw Error('aliexpress_'+String(body.error_response.code||'error').replace(/[^a-zA-Z0-9_.-]/g,'').slice(0,40));
 return body;
}
export function affiliateLink(raw){
 try{const u=new URL(raw);return u.protocol==='https:'&&linkHosts.includes(u.hostname)&&!u.username&&!u.password&&!u.port&&raw.length<=600?u.href:null;}catch{return null;}
}
export function productUrl(raw,id){
 try{const u=new URL(raw);if(u.protocol!=='https:'||!productHosts.includes(u.hostname)||u.username||u.password||u.port)return null;
  const m=u.pathname.match(/\/item\/(\d{6,20})\.html$/);return m&&m[1]===String(id)?'https://www.aliexpress.com/item/'+m[1]+'.html':null;}catch{return null;}
}
const resultOf=body=>{const root=body?.aliexpress_affiliate_hotproduct_query_response??body?.aliexpress_affiliate_product_query_response??body;const r=root?.resp_result;
 if(!r||(r.resp_code!=null&&Number(r.resp_code)!==200))return {products:[]};const list=r.result?.products?.product??r.result?.products;return {products:Array.isArray(list)?list:[]};};
// Pure selection: price shipped to BR in BRL, real discount, affiliate link from our tracking ID, internal classification.
export function aliexpressCandidates(body,now=new Date()){
 const out=[],seen=new Set();
 for(const x of resultOf(body).products.slice(0,50)){
  const id=String(x?.product_id??'');if(!/^\d{6,20}$/.test(id)||seen.has(id))continue;
  if((x.target_sale_price_currency&&x.target_sale_price_currency!=='BRL')||(x.target_original_price_currency&&x.target_original_price_currency!=='BRL'))continue;
  const price=aliCents(x.target_sale_price),reference=aliCents(x.target_original_price),title=safeText(x.product_title,180);
  const link=affiliateLink(x.promotion_link),url=productUrl(x.product_detail_url,id);
  if(!shipsFromBrazil(x))continue;
  if(!price||!reference||!title||!link||!url||reference-price<ALI_MIN_CENTS)continue;
  const pct=(reference-price)/reference;if(pct<ALI_MIN_PCT||pct>ALI_MAX_PCT)continue;
  // Minimal social proof: a product with sales and good ratings, never an empty listing.
  const volume=Number(x.lastest_volume??0),rate=parseFloat(String(x.evaluate_rate??'').replace('%',''));
  if(!(volume>=20)||!(rate>=90))continue;
  const cats=[x.first_level_category_name,x.second_level_category_name].filter(c=>typeof c==='string'&&c.trim());
  const cl=classifyLomadee(title,cats);if(!cl||!cl.segment)continue;
  seen.add(id);
  out.push({provider:'aliexpress',title,url,link,price,reference,merchant:'AliExpress',variant:id,code:id,category:cl.category,category_source:cl.category_source,category_segment:cl.segment,category_original:cl.category_original,basis:'catalog_reference'});
 }
 return out.sort((a,b)=>(1-b.price/b.reference)-(1-a.price/a.reference));
}
export async function huntAliexpress({env,groups,remaining={},now=new Date(),fetcher=fetch,isExcluded=async()=>false,limit=6,queries=2}){
 const cfg=aliexpressConfig(env);if(!cfg)return {ads:[],stats:{state:'disabled'}};
 if(Object.keys(remaining).length&&!Object.values(remaining).some(x=>x>0))return {ads:[],stats:{state:'quota_full'}};
 const slot=Math.floor(now.getTime()/7200000),stats={queries:0,examined:0,candidates:0,errors:0,quotaFull:0,links:0},ads=[],candidates=[],seen=new Set();
 for(let i=0;i<queries;i++){
  const keywords=searches[(slot*queries+i)%searches.length];
  try{
   const body=await call(fetcher,cfg,'aliexpress.affiliate.hotproduct.query',{keywords,page_no:'1',page_size:'50',sort:'LAST_VOLUME_DESC',target_currency:'BRL',target_language:'PT',ship_to_country:'BR',tracking_id:cfg.tracking,platform_product_type:'ALL'},now);
   stats.queries++;const found=aliexpressCandidates(body,now),list=resultOf(body).products;stats.examined+=list.length;
   stats.notFromBrazil=(stats.notFromBrazil||0)+list.filter(x=>!shipsFromBrazil(x)).length;
   // Field names only (no values) so production shows which origin field the API really returns.
   if(!stats.fields&&list[0]&&typeof list[0]==='object')stats.fields=Object.keys(list[0]).filter(k=>/^[a-z0-9_]{1,40}$/.test(k)).sort().slice(0,60);
   for(const c of found)if(!seen.has(c.code)){seen.add(c.code);candidates.push(c);}
  }catch(e){stats.errors++;stats.lastError=/^(HTTP \d{3}|aliexpress_[\w.-]+)$/.test(e?.message||'')?e.message:e?.name==='TimeoutError'?'timeout':'other';}
 }
 stats.candidates=candidates.length;
 for(const c of candidates){
  if(ads.length>=limit)break;
  if(await isExcluded(c.code))continue;
  const ad=makeAd({...c,expiry:new Date(now.getTime()+2*3600000).toISOString(),terms:'Preço em reais com envio ao Brasil informado pela API oficial do AliExpress; condições podem mudar.'},groups,now);
  if(!ad)continue;
  const destinations=ad.groups.filter(g=>(remaining[g]??3)>0);if(!destinations.length){stats.quotaFull++;continue;}
  for(const g of destinations)remaining[g]=(remaining[g]??3)-1;
  ads.push({...ad,groups:destinations});stats.links++;
 }
 return {ads,stats};
}
