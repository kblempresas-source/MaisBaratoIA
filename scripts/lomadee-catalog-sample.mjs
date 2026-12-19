// Read-only aggregate diagnostic; no raw payloads, account identifiers, affiliate URLs, or secrets logged.
import {createHash} from 'node:crypto';
import {diagnoseVariant} from './lomadee-sample-diagnostics.mjs';
import {complementaryBrand,channelMatch} from '../src/lomadee-scope.js';
const key=process.env.LOMADEE_API_KEY;if(!key)throw Error('Secret ausente');
const digest=x=>createHash('sha256').update(String(x??'')).digest('hex');
const clean=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const names=['Kidy Calçados','Sofá na Caixa','UP Kids','Sawary','Brinox','Coza','Toymania','Candide','Mobly','Lojão dos Esportes','Pneunet','Casa do Fitness'];
let lastRequest=0;
async function get(path,params={}){
 const delay=Math.max(0,6500-(Date.now()-lastRequest));if(delay)await new Promise(resolve=>setTimeout(resolve,delay));lastRequest=Date.now();
 const u=new URL(path,'https://api.lomadee.com.br');for(const [k,v] of Object.entries(params))u.searchParams.set(k,String(v));
 const r=await fetch(u,{headers:{'x-api-key':key,accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(15000)});
 console.log(path+' HTTP '+r.status);if(!r.ok){await r.body?.cancel();return null;}
 const reader=r.body.getReader(),chunks=[];let size=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>1500000){await reader.cancel();return null;}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
 const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));return Array.isArray(body?.data)?body:null;
}
const channels=await get('/affiliate/channels');
const channel=channels?.data.filter(x=>x.active===true&&digest(x.id)==='0ba5202f8722c0e4e88d6efeb3d6c95d3e7284842ab589cbcc95245a6658426b')??[];
if(channel.length!==1)throw Error('Canal não confirmado');
const selected=new Map();
for(let page=1;page<=8;page++){
 const body=await get('/affiliate/brands',{page,limit:20});if(!body)throw Error('Marcas indisponíveis');
 for(const b of body.data){
  const name=names.find(n=>clean(n)===clean(b.name));if(!name||!complementaryBrand(b))continue;
  const m=channelMatch(b,channel[0].id);if(!m.some(c=>Array.isArray(c.shortUrls)&&c.shortUrls.length&&!String(c.message??'').trim()))continue;
  if(!selected.has(name))selected.set(name,new Set());selected.get(name).add(b.id);
 }
 if(body.data.length<20||page>=Number(body.pagination?.totalPages??Infinity))break;
}
const brands=names.flatMap(name=>selected.get(name)?.size===1?[{name,id:[...selected.get(name)][0]}]:[]);
console.log('Marcas do piloto com correspondência única e link disponível: '+brands.length+'/'+names.length);
// Resample the same first-page cohort, with disjoint reasons and no writes.
// Unit confirmation is explicit, not inferred from decimal shape.
const reasons=['availability_unconfirmed','unclassified_or_nonphysical','invalid_catalog_fields','invalid_price','unit_unconfirmed','normalization_rejected','normalized'];
const blank=()=>Object.fromEntries(reasons.map(x=>[x,0]));
const totals=blank();
const hosts={'Brinox':['brinox.com.br','www.brinox.com.br','brinoxshop.com.br','www.brinoxshop.com.br'],'UP Kids':['upkids.com.br','www.upkids.com.br'],'Toymania':['toymania.com.br','www.toymania.com.br'],'Candide':['candide.com.br','www.candide.com.br']};
// BRL confirmed by matching exact samples in the public storefronts; no PIX inference.
const confirmedUnits=new Map([['Brinox','brl'],['Toymania','brl'],['Candide','brl']]);
let products=0,options=0,classified=0,successful=0,failed=0;
for(const b of brands){
 const body=await get('/affiliate/products',{organizationIds:b.id,limit:50,isAvailable:true,page:1});
 if(!body){failed++;console.log('MARCA_FALHA '+JSON.stringify({marca:b.name}));continue;}
 if(body.data.some(p=>p.organizationId!==b.id))throw Error('Filtro divergente');
 successful++;let n=0,matched=0,example=false;const counts=blank(),segments={};
 for(const p of body.data){products++;for(const o of Array.isArray(p.options)?p.options:[]){
   options++;n++;
   const d=diagnoseVariant(p,o,confirmedUnits.get(b.name));
   counts[d.reason]++;totals[d.reason]++;
   if(d.classification){matched++;classified++;const s=d.classification.segment||'provider';segments[s]=(segments[s]||0)+1;}
   // One public storefront URL per brand for independent unit verification.
   // Never emit query strings, variant/account identifiers or affiliate links.
   if(example||!['normalized','unit_unconfirmed'].includes(d.reason))continue;
   let u;try{u=new URL(p.url)}catch{continue;}
   if(u.protocol!=='https:'||!hosts[b.name]?.includes(u.hostname)||u.username||u.password||u.port||u.pathname==='/'||u.pathname.length>500)continue;
   console.log('AMOSTRA_UNIDADE '+JSON.stringify({marca:b.name,produto:p.name.slice(0,180),valorApi:o.pricing[0].price,unidade:confirmedUnits.get(b.name)??'nao_confirmada',url:u.origin+u.pathname}));example=true;
 }}
 console.log('MARCA_AMOSTRA '+JSON.stringify({marca:b.name,produtos:body.data.length,variantes:n,classificadasDisponiveis:matched,normalizadas:counts.normalized,segmentos:segments,motivos:counts}));
}
if(Object.values(totals).reduce((a,b)=>a+b,0)!==options)throw Error('Contagem inconsistente');
console.log('RESUMO '+JSON.stringify({products,options,classified,normalized:totals.normalized,approved:0,successful,failed,missingBrands:names.length-brands.length,motivos:totals}));
if(failed||brands.length!==names.length)throw Error('Amostra incompleta: verificar falhas sem repetir automaticamente');
