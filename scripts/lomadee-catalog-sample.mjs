// Read-only sample; no raw catalog data, account identifiers, URLs, or secrets logged.
import {createHash} from 'node:crypto';
import {normalizeLomadee} from '../src/providers.js';
import {complementaryBrand,channelMatch} from '../src/lomadee-scope.js';
const key=process.env.LOMADEE_API_KEY;if(!key)throw Error('Secret ausente');
const digest=x=>createHash('sha256').update(String(x??'')).digest('hex');
const clean=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const names=['Kidy Calçados','Sofá na Caixa','UP Kids','Sawary','Brinox','Coza','Toymania','Candide','Mobly','Lojão dos Esportes','Pneunet','Casa do Fitness'];
async function get(path,params={}){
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
// Diagnose only field shape, not product content. At most eight product requests.
const pilot=['UP Kids','Brinox','Sofá na Caixa','Sawary','Coza','Toymania','Mobly','Casa do Fitness'];
for(const b of brands.filter(b=>pilot.includes(b.name))){
 const body=await get('/affiliate/products',{organizationIds:b.id,limit:5,isAvailable:true});
 if(!body){console.log('SEM_AMOSTRA '+b.name);continue;}
 if(body.data.some(p=>p.organizationId!==b.id))throw Error('Filtro de organização divergente');
 const opts=body.data.flatMap(p=>Array.isArray(p.options)?p.options:[]);
 const types=xs=>[...new Set(xs.map(x=>x===null?'null':Array.isArray(x)?'array':typeof x))];
 const cat=opts.flatMap(o=>Array.isArray(o.categories)?o.categories:[]);
 const catKeys=[...new Set(cat.filter(c=>c&&typeof c==='object').flatMap(c=>Object.keys(c)))].filter(k=>/^[A-Za-z_]{1,40}$/.test(k));
 const prices=opts.flatMap(o=>Array.isArray(o.pricing)?o.pricing:[]);
 const info={marca:b.name,produtos:body.data.length,options:opts.length,availableProducts:body.data.filter(p=>p.available===true).length,availableOptions:opts.filter(o=>o.available===true).length,productIdTypes:types(body.data.map(p=>p.id)),optionIdTypes:types(opts.map(o=>o.id)),sellerTypes:types(opts.map(o=>o.seller)),categoryTypes:types(cat),categoryKeys:catKeys,categoryArrays:opts.filter(o=>Array.isArray(o.categories)).length,categoryStringCount:cat.filter(c=>typeof c==='string').length,categoryExamples:[...new Set(cat.filter(c=>typeof c==='string').map(c=>c.replace(/[\r\n\x00-\x1f]/g,' ').slice(0,80)))].slice(0,6),pricingLengths:[...new Set(opts.map(o=>Array.isArray(o.pricing)?o.pricing.length:-1))],priceTypes:types(prices.map(p=>p.price)),pricePositive:prices.filter(p=>Number.isSafeInteger(p.price)&&p.price>0).length,priceZero:prices.filter(p=>p.price===0).length,priceDecimalPositive:prices.filter(p=>typeof p.price==='number'&&Number.isFinite(p.price)&&p.price>0&&!Number.isInteger(p.price)).length,referencePositive:prices.filter(p=>Number.isSafeInteger(p.listPrice)&&p.listPrice>0).length,referenceDecimalPositive:prices.filter(p=>typeof p.listPrice==='number'&&Number.isFinite(p.listPrice)&&p.listPrice>0&&!Number.isInteger(p.listPrice)).length,referencePriceTypes:types(prices.map(p=>p.listPrice)),eanTypes:types(opts.map(o=>o.ean)),normalized:normalizeLomadee(body).length};
 console.log('FORMATO '+JSON.stringify(info));if(!body.data.length)continue;
}
