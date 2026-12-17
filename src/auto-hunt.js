import {lomadeePriceCents,complementaryBrand,channelMatch} from './lomadee-scope.js';
import {classifyLomadee} from './lomadee-product.js';
import {minimumSaving} from './offer-economics.js';
import {analyze,matchCommunities,draftText} from './intelligence.js';
import {magaluCode,magaluLinkForObservation} from './magalu.js';
const API='https://api.lomadee.com.br', MAG='https://ia.magalu.com.br';
const hosts={Brinox:['www.brinox.com.br','brinox.com.br'],Candide:['www.candide.com.br','candide.com.br','www.funko.com.br','funko.com.br'],Toymania:['www.toymania.com.br','toymania.com.br']};
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const clean=x=>typeof x==='string'&&x.length<=180&&!/[\r\n]|https?:\/\//i.test(x)?x.trim():'';
const iso=t=>new Date(t).toISOString();
const amount=x=>{let s=String(x??'').trim().replace(/^R\$\s*/,'');if(/^\d{1,3}(?:\.\d{3})+,\d{2}$/.test(s))s=s.replaceAll('.','');if(!/^\d{1,7}(?:[,.]\d{1,2})?$/.test(s))return null;return Math.round(Number(s.replace(',','.'))*100);};
const good=(a,b)=>a>0&&b>a&&b-a>=minimumSaving.cents&&(b-a)/b*100>=minimumSaving.pct;
export function publicProduct(raw,allow){
 try{const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||!allow.includes(u.hostname)||u.pathname==='/'||u.pathname.length>350)return null;
 // Do not strip variant identifiers or seller selection; only recognized tracking.
 for(const k of [...u.searchParams.keys()])if(/^utm_/i.test(k)||['gclid','fbclid','mdasc'].includes(k))u.searchParams.delete(k);
 if(u.search)return null;return u.origin+u.pathname.replace(/\/$/,'');}catch{return null;}
}
function csvRows(raw){
 if(typeof raw!=='string'||raw.length>256000)throw Error('CSV inválido');
 const out=[];let row=[],field='',quoted=false;
 for(let i=0;i<raw.length;i++){const c=raw[i];if(c==='"'){if(quoted&&raw[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}
 else if(!quoted&&c===';'){row.push(field.trim());field='';}
 else if(!quoted&&(c==='\r'||c==='\n')){if(c==='\r'&&raw[i+1]==='\n')i++;row.push(field.trim());if(row.some(Boolean))out.push(row);row=[];field='';}
 else field+=c;
 }
 if(quoted)throw Error('CSV inválido');row.push(field.trim());if(row.some(Boolean))out.push(row);return out;
}
export function parseOfferCsv(raw,brand){
 const rows=csvRows(raw),header=rows.shift()?.map(norm);
 if(!header||header.slice(0,4).join('|')!=='oferta|link|de r|para r')throw Error('CSV não reconhecido');
 const out=[],seen=new Set(),allow=hosts[brand]||[];
 for(const r of rows.slice(0,30)){
  const name=clean(r[0]),url=publicProduct(r[1],allow),reference=amount(r[2]),price=amount(r[3]);
  if(!name||!url||!url.endsWith('/p')||seen.has(url)||((price!==null||reference!==null)&&!good(price,reference)))continue;
  seen.add(url);out.push({name,url,reference,price});
 }
 return out;
}
export function matchOffer(row,body,brand,org,unit){
 const allow=hosts[brand]||[];
 const matches=[];
 for(const p of body?.data||[]){
  if(p.organizationId!==org||p.available!==true||publicProduct(p.url,allow)!==row.url)continue;
  for(const o of p.options||[]){
   if(o.available!==true||!validId(String(o.id||''))||!o.seller||o.pricing?.length!==1)continue;
   if(Array.isArray(o.stocks)&&o.stocks.length&&o.stocks.every(x=>typeof x.value==='number'&&x.value<=0))continue;
   const price=lomadeePriceCents(o.pricing[0].price,unit),reference=row.reference??lomadeePriceCents(o.pricing[0].listPrice,unit);
   if(!good(price,reference)||(row.price!==null&&price!==row.price))continue;
   const title=clean(o.name)||clean(p.name);if(!title)continue;
   const c=classifyLomadee(title,Array.isArray(o.categories)?o.categories:[]);
   if(!c)continue;
   matches.push({title,url:row.url,price,reference,merchant:brand,variant:String(o.id),category:c.category,category_source:c.category_source,category_segment:c.segment,category_original:c.category_original,org,provider:'lomadee'});
  }
 }
 // Duplicate catalog records can be ignored only when variant and commercial identity coincide.
 const unique=new Map(matches.map(x=>[x.variant+'|'+x.title+'|'+x.price,x]));
 return unique.size===1?[...unique.values()][0]:null;
}
export function ownLomadeeLink(body,channel){
 if(!Array.isArray(body))return null;
 const m=body.filter(x=>(x?.availableChannel?.id===channel||(!x?.availableChannel?.id&&x?.id===channel))&&!String(x.message??'').trim()&&Array.isArray(x.shortUrls)&&x.shortUrls.length===1);
 if(m.length!==1)return null;
 try{const u=new URL(m[0].shortUrls[0]);return u.protocol==='https:'&&['lmdee.link','www.lmdee.link','links.lomadee.com','lomadee.link'].includes(u.hostname)&&!u.username&&!u.password&&!u.port&&!u.hash?u.href:null;}catch{return null;}
}
async function limited(res,max){
 if(!res.ok){await res.body?.cancel();throw Error('HTTP '+res.status);}
 const reader=res.body?.getReader();if(!reader)throw Error('Resposta vazia');const pieces=[];let n=0;try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>max){await reader.cancel();throw Error('Resposta acima do limite');}pieces.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(n);let offset=0;for(const p of pieces){bytes.set(p,offset);offset+=p.length;}const decoded=new TextDecoder().decode(bytes);return decoded.includes('\uFFFD')?new TextDecoder('windows-1252').decode(bytes):decoded;
}
async function json(fetcher,url,key,body){
 const r=await fetcher(url,{method:body?'POST':'GET',headers:{accept:'application/json',...(key?{'x-api-key':key}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(15000)});
 return JSON.parse(await limited(r,2000000));
}
function url(path,params={}){const u=new URL(path,API);for(const [k,v] of Object.entries(params))u.searchParams.set(k,String(v));return u.href;}
function live(c,org,now){return c?.organizationId===org&&c.type==='Offer'&&c.status==='onTime'&&validId(c.id)&&Date.parse(c.period?.startAt)<=now.getTime()&&Date.parse(c.period?.endAt)>now.getTime();}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export function makeAd(p,groups,now){
 const at=now.toISOString(),o={...p,id:'auto',listing_id:'auto',available:1,evidence_kind:'manual_authorized',observed_at:at,price_cents:p.price,expires_at:p.expiry,caveats:p.terms};
 const a=analyze(o,[],now,null,null,[],{observation_id:o.id,effective_cents:p.price,reference_cents:p.reference,verified_at:at,valid_until:p.expiry,conditions:p.terms});
 if(!a.eligible)return null;
 const matched=matchCommunities(o,a,groups.map(g=>({...g,days_mask:127,start_minute:0,end_minute:1439})),{enabled:1,days_mask:127,start_minute:0,end_minute:1439},now);
 if(!matched.length)return null;
 let draft=draftText(o,a).replace(/\nRascunho interno[^\n]*$/,'');
 if(p.basis==='catalog_reference'){
  draft=draft.split('\n').filter(x=>!x.startsWith('Promoção informada pela loja:')).join('\n');
  const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  draft=draft.replace('Publicidade · Link de afiliado.','Referência informada no catálogo: '+money(p.reference)+'. Não é histórico de preço verificado.\nPublicidade · Link de afiliado.');
 }
 return {...p,groups:matched,draft:draft+'\n'+p.link,checkedAt:at};
}
// Official campaign spreadsheet + official live catalog + official link generator.
// No scraping, raw catalog retention, LLM, manual copying or message transport.
export async function huntLomadee({key,brands,groups,limit=6,fetcher=fetch,pause=sleep,reserve=async()=>true,now=new Date()}){
 const ads=[],campaignAds=[],stats={campaigns:0,rows:0,matched:0,links:0,errors:0,blocked:0,campaignLinks:0,productsExamined:0,identityMatches:0};
 const channel=brands[0]?.channel_id;
 if(!key||!validId(channel)||brands.some(b=>b.channel_id!==channel))throw Error('Canal não confirmado');
 const ch=await json(fetcher,url('/affiliate/channels'),key);
 if(!ch.data?.some(x=>x.id===channel&&x.active===true))throw Error('Canal inativo');
 let requests=0;
 for(const b of brands.filter(x=>hosts[x.name]&&validId(x.organization_id)&&['brl','cents'].includes(x.sample_unit))){
  if(ads.length>=limit||requests>=8)break;
  const org=b.organization_id;
  try{
   const brand=(await json(fetcher,url('/affiliate/brands/'+org),key)).data;
   if(!complementaryBrand(brand)||brand.id!==org||!channelMatch(brand,channel).some(x=>Array.isArray(x.shortUrls)&&x.shortUrls.length&&!String(x.message??'').trim())){stats.blocked++;continue;}
   const list=await json(fetcher,url('/affiliate/campaigns',{organizationId:org,status:'onTime',types:'Offer',limit:10}),key);
   for(const c of (list.data||[]).filter(x=>live(x,org,now))){
    if(ads.length>=limit||requests>=8)break;
    const detail=(await json(fetcher,url('/affiliate/campaigns/'+c.id),key)).data;
    if(detail.id!==c.id||detail.organizationId!==org||detail.status!=='onTime'||!live({...detail,period:detail.period??c.period},org,now))continue;
    if(detail.offerType==='Url'&&c.offerType==='Url'){
      const link=ownLomadeeLink(detail.channels,channel),dest=publicProduct(detail.url,hosts[b.name]);
      const title=clean(detail.name);const expiry=iso(Math.min(Date.parse(c.period.endAt),Date.parse(detail.period?.endAt??c.period.endAt),now.getTime()+2*3600000));
      if(link&&dest&&title&&/\b(?:off|desconto|oferta|promoção)\b/i.test(title)){
       const groupSlug=b.name==='Candide'||b.name==='Toymania'?'mundo-infantil':b.name==='Brinox'?'casa-utilidades':null;
       const g=groups.find(g=>g.slug===groupSlug&&g.status==='active'&&g.invite_verified===1&&g.admins_confirmed===1&&(!g.provider_filter||g.provider_filter.split(',').map(x=>x.trim()).includes('lomadee'))&&!g.requires_history&&!g.requires_coupon&&!g.requires_expiry&&g.min_price_cents==null&&g.max_price_cents==null);
       if(g){campaignAds.push({title,merchant:b.name,provider:'lomadee',link,url:dest,groups:[g.slug],expiry,checkedAt:now.toISOString(),draft:[title,'Campanha oficial '+b.name+'.','Descontos e produtos participantes variam. Consulte condições e disponibilidade na loja.','Frete calculado pela loja conforme seu CEP.','Publicidade · Link de afiliado.',link].join('\n')});stats.campaignLinks++;}
      }
      continue;
    }
    if(detail.offerType!=='Spreadsheet')continue;
    const u=new URL(detail.url);
    if(u.protocol!=='https:'||u.hostname!=='cdn.lomadee.com.br'||u.username||u.password||u.port||u.search||u.hash||!u.pathname.endsWith('.csv'))continue;
    const rows=parseOfferCsv(await limited(await fetcher(u.href,{redirect:'error',signal:AbortSignal.timeout(15000)}),256000),b.name);
    stats.campaigns++;stats.rows+=rows.length;
    for(const row of rows){
     if(ads.length>=limit||requests>=8)break;
     if(requests)await pause(6500);requests++;
     const query=norm(row.name.replace(/^Brinox\s*-\s*/i,'')).split(' ').slice(0,5).join(' ');
     const found=await json(fetcher,url('/affiliate/products',{organizationIds:org,search:query,isAvailable:'true',limit:100}),key);
     stats.productsExamined+=found.data?.length||0;stats.identityMatches+=(found.data||[]).filter(p=>publicProduct(p.url,hosts[b.name])===row.url).length;
     let p=matchOffer(row,found,b.name,org,b.sample_unit);
     if(!p&&requests<8){await pause(6500);requests++;
       const terms=norm(row.name).split(' ').filter(w=>w.length>3&&!['brinox','panela','panelas','antiaderente','ceramic','life'].includes(w)).slice(-3).join(' ');
       const more=await json(fetcher,url('/affiliate/products',{organizationIds:org,search:terms||query,isAvailable:'true',limit:100}),key);
       stats.productsExamined+=more.data?.length||0;stats.identityMatches+=(more.data||[]).filter(p=>publicProduct(p.url,hosts[b.name])===row.url).length;
       p=matchOffer(row,more,b.name,org,b.sample_unit);
     }
     if(!p)continue;stats.matched++;
     const expiry=iso(Math.min(Date.parse(detail.period.endAt),Date.parse(c.period.endAt),now.getTime()+2*3600000));
     const candidate={...p,expiry,terms:'Produto selecionado na campanha '+b.name+'; preço e referência informados pelo catálogo oficial. Disponibilidade conforme catálogo, sujeita a alteração.',link:'https://lmdee.link/preview'};
     if(!makeAd(candidate,groups,now))continue;
     // Reservation before POST. A failed/ambiguous generation is not retried.
     if(!await reserve('lomadee',p.url,p.price,expiry))continue;
     const short=await json(fetcher,url('/affiliate/shortener/url'),key,{organizationId:org,type:'Custom',url:p.url,mdasc:'maisbarato_'+crypto.randomUUID().replaceAll('-','')});
     const link=ownLomadeeLink(short,channel);if(!link){stats.errors++;continue;}
     const ad=makeAd({...candidate,link},groups,now);
     if(ad){ads.push(ad);stats.links++;}
    }
   }
  }catch{stats.errors++;}
 }
 return {ads,campaignAds,stats};
}

// Catalog reference path: the provider documents listPrice as original price.
// Not independent evidence, never use for historical, premium or imperdível claims.
export function catalogOpportunities(body,b){
 const out=[],seen=new Set(),allow=hosts[b.name]||[];
 for(const p of body?.data||[]){
  if(p.organizationId!==b.organization_id||p.available!==true||!clean(p.name))continue;
  const dest=publicProduct(p.url,allow);if(!dest||seen.has(dest))continue;
  const options=(p.options||[]).filter(o=>o.available===true&&o.seller&&o.pricing?.length===1&&!(Array.isArray(o.stocks)&&o.stocks.length&&o.stocks.every(x=>typeof x.value==='number'&&x.value<=0)));
  // One variant or all in-stock variants agree on both monetary values.
  if(!options.length)continue;
  const values=options.map(o=>({o,price:lomadeePriceCents(o.pricing[0].price,b.sample_unit),reference:lomadeePriceCents(o.pricing[0].listPrice,b.sample_unit)}));
  const {price,reference}=values[0];
  if(!good(price,reference)||reference-price<1000||(reference-price)/reference<0.20||values.some(x=>x.price!==price||x.reference!==reference))continue;
  const title=clean(p.name),o=values[0].o,cl=classifyLomadee(title,Array.isArray(o.categories)?o.categories:[]);
  if(!cl)continue;
  seen.add(dest);
  out.push({title,url:dest,price,reference,merchant:b.name,variant:String(o.id||''),category:cl.category,category_source:cl.category_source,category_segment:cl.segment,category_original:cl.category_original,org:b.organization_id,provider:'lomadee',basis:'catalog_reference'});
 }
 return out.sort((a,b)=>(1-b.price/b.reference)-(1-a.price/a.reference)||b.reference-b.price-(a.reference-a.price));
}
export async function huntCatalog({key,brands,groups,limit=6,fetcher=fetch,pause=sleep,reserve=async()=>true,now=new Date(),recoverOnly=false}){
 const ads=[],stats={brands:0,examined:0,candidates:0,links:0,errors:0,blocked:0,recovered:0,linkErrors:{},accountLinks:0,channels:0};
 const channel=brands[0]?.channel_id;
 if(!key||!validId(channel)||brands.some(b=>b.channel_id!==channel))throw Error('Canal não confirmado');
 const ch=await json(fetcher,url('/affiliate/channels'),key);
 if(!ch.data?.some(x=>x.id===channel&&x.active===true))throw Error('Canal inativo');
 stats.channels=ch.data.length;
 const prior=(await json(fetcher,url('/affiliate/shortener/urls',{limit:100,page:1}),key)).data||[];stats.accountLinks=prior.length;
 const candidates=[];let calls=0;
 for(const b of brands.filter(x=>hosts[x.name]&&validId(x.organization_id)&&['brl','cents'].includes(x.sample_unit))){
  try{
   const brand=(await json(fetcher,url('/affiliate/brands/'+b.organization_id),key)).data;
   if(!complementaryBrand(brand)||brand.id!==b.organization_id||!channelMatch(brand,channel).some(x=>Array.isArray(x.shortUrls)&&x.shortUrls.length&&!String(x.message??'').trim())){stats.blocked++;continue;}
   if(calls++)await pause(6500);
   const body=await json(fetcher,url('/affiliate/products',{organizationIds:b.organization_id,isAvailable:'true',limit:50,page:1}),key);
   stats.brands++;stats.examined+=body.data?.length||0;
   const selected=catalogOpportunities(body,b);
   stats.candidates+=selected.length;
   candidates.push(...selected.slice(0,Math.max(2,Math.ceil(limit/3))));
  }catch{stats.errors++;}
 }
 for(const p of candidates){
  if(ads.length>=limit)break;
  const expiry=iso(now.getTime()+2*3600000),terms='Preço e disponibilidade informados pela API oficial da Lomadee; condições podem mudar.';
  const candidate={...p,expiry,terms,link:'https://lmdee.link/preview'};
  if(!makeAd(candidate,groups,now))continue;
  try{
   const existing=prior.filter(x=>x.organizationId===p.org&&x.active===true&&x.originalUrl===p.url&&(x.availableChannel?.id===channel||x.channelId===channel||ch.data.length===1));
   const valid=[...new Set(existing.map(x=>{try{const u=new URL(x.shortUrl);return u.protocol==='https:'&&['lmdee.link','www.lmdee.link','links.lomadee.com','lomadee.link'].includes(u.hostname)&&!u.username&&!u.password&&!u.port&&!u.hash?u.href:null;}catch{return null;}}).filter(Boolean))];
   let link=valid.length===1?valid[0]:null;
   if(link)stats.recovered++;
   if(!link){
    if(recoverOnly||existing.length||!await reserve('lomadee',p.url,p.price,expiry))continue;
    const body=await json(fetcher,url('/affiliate/shortener/url'),key,{organizationId:p.org,type:'Custom',url:p.url,mdasc:'mb_'+crypto.randomUUID().replaceAll('-','').slice(0,20)});
    link=ownLomadeeLink(body,channel);
    if(!link){const reason=Array.isArray(body)?'channel_or_link_ambiguous':'response_schema';stats.linkErrors[reason]=(stats.linkErrors[reason]||0)+1;stats.errors++;continue;}
   }
   const ad=makeAd({...candidate,link},groups,now);if(ad){ads.push(ad);stats.links++;}
  }catch(err){const reason=/^HTTP \d{3}$/.test(err.message)?err.message:'link_failure';stats.linkErrors[reason]=(stats.linkErrors[reason]||0)+1;stats.errors++;}
 }
 return {ads,stats};
}
