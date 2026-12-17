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
// Bounded survey of genuine registered categories, without persisting product data.
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let requests=0,products=0,options=0,registered=0,validBrinox=0,examples=0;const start=Date.now();
async function catalog(params){if(requests>=24)return null;if(requests>0)await sleep(6500);requests++;return get('/affiliate/products',params);}
for(const b of brands){
 const body=await catalog({organizationIds:b.id,limit:50,isAvailable:true,page:1});
 if(!body)continue;if(body.data.some(p=>p.organizationId!==b.id))throw Error('Filtro de organização divergente');
 let n=0,cat=0,eligible=0,unknownUnit=0;
 for(const p of body.data){
  products++;if(!Array.isArray(p.options))continue;
  for(const o of p.options){
   n++;options++;
   const cats=Array.isArray(o.categories)?o.categories.filter(c=>typeof c==='string'&&c.trim()):[];
   if(!cats.length)continue;cat++;registered++;
   if(b.name!=='Brinox'){unknownUnit++;continue;}
   const rows=normalizeLomadee({data:[{...p,options:[o]}]},new Date(),new Map([[b.id,'brl']]));
   if(!rows.length)continue;eligible++;validBrinox++;
   if(examples>=2)continue;
   let u;try{u=new URL(p.url)}catch{continue;}
   if(u.protocol!=='https:'||!['www.brinox.com.br','brinox.com.br','www.brinoxshop.com.br','brinoxshop.com.br'].includes(u.hostname)||u.username||u.password||u.port||u.pathname==='/')continue;
   console.log('CANDIDATO '+JSON.stringify({marca:b.name,produto:rows[0].title,price:o.pricing[0].price,centavos:rows[0].price_cents,categoria:rows[0].category,url:u.origin+u.pathname}));examples++;
  }
 }
 console.log('MARCA_AMOSTRA '+JSON.stringify({marca:b.name,produtos:body.data.length,variantes:n,comCategoria:cat,normalizadas:eligible,unidadePendente:unknownUnit}));
}
console.log('RESUMO '+JSON.stringify({requests,products,options,registered,validBrinox,examples,duracaoMs:Date.now()-start}));
