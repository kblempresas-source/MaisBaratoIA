// Read-only replay of the automatic ad cycle against production D1 and official APIs.
// Never writes to D1, never calls link generators (POST), never prints secrets or invites.
import {catalogOpportunities,makeAd,publicProduct,deepLink,hosts} from '../src/auto-hunt.js';
import {normalizeMagaluResearch,researchUrl} from '../src/magalu-auto.js';
import {publicEligible,inviteUrl,localParts} from '../src/domain.js';
import {complementaryBrand,channelMatch,lomadeePriceCents} from '../src/lomadee-scope.js';
import {classifyLomadee} from '../src/lomadee-product.js';
const e=process.env,now=new Date();
const root='https://api.cloudflare.com/client/v4/accounts/'+e.CLOUDFLARE_ACCOUNT_ID+'/d1/database/'+e.MB_D1_ID;
async function q(sql){const r=await fetch(root+'/query',{method:'POST',headers:{authorization:'Bearer '+e.CLOUDFLARE_API_TOKEN,'content-type':'application/json'},body:JSON.stringify({sql})});const d=await r.json();if(!d.success)throw Error('D1 '+JSON.stringify(d.errors));return d.result[0].results;}
const log=(k,v)=>console.log(k+' '+JSON.stringify(v));
const day=localParts(now).date;
log('AGORA',{now:now.toISOString(),day});
log('CICLOS',await q('SELECT slot,started_at,state,count,stats FROM auto_ad_runs ORDER BY started_at DESC LIMIT 12'));
log('CICLOS_COM_ANUNCIO',await q('SELECT slot,started_at,state,count FROM auto_ad_runs WHERE count>0 ORDER BY started_at'));
log('CHAVES_GRUPOS',await q('SELECT day,groups_json,COUNT(*) n FROM auto_ad_daily_keys GROUP BY day,groups_json'));
log('ANUNCIOS',await q('SELECT provider,title,source_url,payload,price_cents,reference_cents,groups_json,created_at,expires_at FROM auto_ads ORDER BY created_at DESC LIMIT 20'));
log('CHAVES_DIA',await q('SELECT day,COUNT(*) n FROM auto_ad_daily_keys GROUP BY day'));
log('MAGALU_RESERVAS',await q('SELECT day,COUNT(*) n FROM magalu_auto_requests GROUP BY day'));
const comm=await q('SELECT * FROM communities');
log('GRUPOS',comm.map(c=>({slug:c.slug,kind:c.kind,status:c.status,inv_ok:Boolean(inviteUrl(c.invite_url)),inv_ver:c.invite_verified,adm:c.admins_confirmed,eligible:publicEligible(c),min_score:c.min_score,limit:c.daily_limit,prov:c.provider_filter,inc:c.category_include,exc:c.category_exclude,hist:c.requires_history,cup:c.requires_coupon,exp:c.requires_expiry,minp:c.min_price_cents,maxp:c.max_price_cents,days:c.days_mask,start:c.start_minute,end:c.end_minute})));
const groups=comm.filter(c=>c.status==='active').filter(publicEligible);
const brands=await q('SELECT name,organization_id,channel_id,channel_matched,sample_unit FROM lomadee_brands ORDER BY name');
log('MARCAS',brands.map(b=>({name:b.name,org:Boolean(b.organization_id),matched:b.channel_matched,unit:b.sample_unit})));
// Diagnostic only: evaluate every channel-matched brand; unit 'brl' is a hypothesis checked by printing raw prices.
const usable=brands.filter(b=>b.channel_matched===1).map(b=>({...b,sample_unit:b.sample_unit??'brl',unit_hypothesis:b.sample_unit==null}));
// Lomadee read-only replay
const key=e.LOMADEE_API_KEY,API='https://api.lomadee.com.br';
const get=async p=>{const r=await fetch(API+p,{headers:{accept:'application/json','x-api-key':key},redirect:'manual'});const t=await r.text();let j=null;try{j=JSON.parse(t)}catch{}return {status:r.status,body:j,len:t.length};};
const channel=usable[0]?.channel_id;
const ch=await get('/affiliate/channels');
log('LOMADEE_CANAIS',{status:ch.status,count:ch.body?.data?.length,ativo:Boolean(ch.body?.data?.some(x=>x.id===channel&&x.active===true)),mesmoCanal:usable.every(b=>b.channel_id===channel)});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const remaining=Object.fromEntries(groups.map(g=>[g.slug,Math.min(3,g.daily_limit)]));
const pageNo=1+Math.floor(localParts(now).minute/120)%3;
for(const b of usable){
 const allowed=['Brinox','Candide','Toymania'].includes(b.name);
 const br=await get('/affiliate/brands/'+b.organization_id);
 const brand=br.body?.data;
 const chm=channelMatch(brand,channel);
 const info={name:b.name,unitHypothesis:b.unit_hypothesis,allowlist:allowed,brandStatus:br.status,complementary:complementaryBrand(brand),idOk:brand?.id===b.organization_id,channelMatches:chm.length,shortUrlsOk:chm.some(x=>Array.isArray(x.shortUrls)&&x.shortUrls.length&&!String(x.message??'').trim()),site:brand?.site};
 await sleep(6500);
 for(const page of (e.MB_AUDIT==='1'?[1,2,3]:[pageNo])){
  if(e.MB_AUDIT==='1'&&!['Brinox','Candide','Toymania'].includes(b.name))break;
  const pr=await get('/affiliate/products?organizationIds='+b.organization_id+'&isAvailable=true&limit=50&page='+page);
  const data=pr.body?.data||[];
  const reasons={};const inc=k=>reasons[k]=(reasons[k]||0)+1;
  const hostsSeen={};
  for(const p of data){
   try{hostsSeen[new URL(p.url).hostname]=(hostsSeen[new URL(p.url).hostname]||0)+1;}catch{inc('bad_url');}
   if(p.available!==true){inc('unavailable');continue;}
   const opts=(p.options||[]).filter(o=>o.available===true&&o.seller&&o.pricing?.length===1);
   if(!opts.length){inc('no_option');continue;}
   const price=lomadeePriceCents(opts[0].pricing[0].price,b.sample_unit),ref=lomadeePriceCents(opts[0].pricing[0].listPrice,b.sample_unit);
   if(!price||!ref||ref<=price){inc('no_listprice_discount');continue;}
   const pct=(ref-price)/ref;
   if(pct<0.05||ref-price<200)inc('lt5pct_or_R$2');else if(pct<0.20||ref-price<1000)inc('between_5_and_20pct');else inc('ge20pct');
   if(!classifyLomadee(p.name,opts[0].categories||[]))inc('unclassified');
  }
  const siteHost=(()=>{try{return new URL(/^https?:/.test(brand?.site||'')?brand.site:'https://'+brand?.site).hostname}catch{return ''}})();
  const base=siteHost.replace(/^www\./,'');
  if(!hosts[b.name])hosts[b.name]=Object.keys(hostsSeen).filter(h=>h===base||h==='www.'+base);
  const cands=catalogOpportunities(pr.body,b);
  const adResults0=cands.slice(0,e.MB_AUDIT==='1'?50:4).map(c=>{const link=deepLink(channel,c.url,c.merchant);const ad=link&&makeAd({...c,expiry:new Date(now.getTime()+7200000).toISOString(),terms:'diag',link},groups,now);return {title:c.title.slice(0,60),price:c.price,ref:c.reference,cat:c.category,seg:c.category_segment,src:c.category_source,link:Boolean(link),groups:ad?ad.groups:null};});
  const adResults=e.MB_AUDIT==='1'?adResults0.map(x=>x.title+' => '+(x.groups||[]).join(',')+' ['+x.seg+'/'+x.src+'] R$'+x.price/100):adResults0;
  log('LOMADEE_MARCA',{...info,page,productsStatus:pr.status,examined:data.length,hosts:hostsSeen,reasons,candidates:cands.length,allowHosts:hosts[b.name],ads:adResults});
  // Sample of unclassified items with real discount, to see taxonomy gaps.
  log('LOMADEE_AMOSTRA',data.slice(0,10).map(p=>({n:String(p.name).slice(0,60),cats:(p.options?.[0]?.categories||[]).slice(0,3),price:p.options?.[0]?.pricing?.[0]?.price,list:p.options?.[0]?.pricing?.[0]?.listPrice})));
  await sleep(6500);
 }
}
// Magalu research input
const mr=await fetch(researchUrl+'?slot='+Math.floor(now.getTime()/300000));
const body=await mr.json();
log('MAGALU_PESQUISA',{status:mr.status,items:body.items?.length,checked:body.items?.map(x=>x.checked_at),fresh:normalizeMagaluResearch(body,now).length});
log('REMAINING',remaining);
// Structure probe for brands outside the allowlist (read-only, small pages).
if(e.MB_PROBE==='1')for(const b of usable.filter(x=>!['Brinox','Candide','Toymania'].includes(x.name))){
 for(const qs of ['&isAvailable=true','']){
  await sleep(6500);
  const r=await get('/affiliate/products?organizationIds='+b.organization_id+qs+'&limit=3&page=1');
  const p=r.body?.data?.[0];
  log('SONDA',{name:b.name,qs,status:r.status,n:r.body?.data?.length,meta:r.body?.meta??r.body?.pagination??Object.keys(r.body||{}),keys:p?Object.keys(p):null,available:p?.available,url:p?.url,opt:p?.options?.[0]?{keys:Object.keys(p.options[0]),available:p.options[0].available,seller:p.options[0].seller,pricing:p.options[0].pricing,stocks:p.options[0].stocks}:null,nopts:p?.options?.length});
 }
}
