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
// User requested a single public product URL with its raw price, solely for unit validation.
const b=brands.find(b=>b.name==='Brinox');if(!b)throw Error('Marca indisponível');
const body=await get('/affiliate/products',{organizationIds:b.id,limit:15,isAvailable:true});
if(!body||body.data.some(p=>p.organizationId!==b.id))throw Error('Amostra inválida');
let found=false;
for(const p of body.data){
 if(p.available!==true||typeof p.name!=='string'||!Array.isArray(p.options))continue;
 const options=p.options.filter(o=>o.available===true&&Array.isArray(o.pricing)&&o.pricing.length===1&&Number.isFinite(o.pricing[0].price)&&o.pricing[0].price>0);
 if(options.length!==1)continue;
 const o=options[0],price=o.pricing[0].price;if(Number.isInteger(price))continue;
 let u;try{u=new URL(p.url)}catch{continue;}
 if(u.protocol!=='https:'||!['www.brinox.com.br','brinox.com.br','www.brinoxshop.com.br','brinoxshop.com.br'].includes(u.hostname)||u.username||u.password||u.port||u.pathname==='/')continue;
 // Strip any tracking query and fragment: only the public product destination.
 const title=p.name.replace(/[\r\n\x00-\x1f]/g,' ').slice(0,180);
 console.log('EXEMPLO '+JSON.stringify({marca:b.name,produto:title,price,listPrice:Number.isFinite(o.pricing[0].listPrice)?o.pricing[0].listPrice:null,url:u.origin+u.pathname,categorias:Array.isArray(o.categories)?o.categories.length:0}));
 found=true;break;
}
if(!found)throw Error('Nenhuma amostra com URL pública e variante única');
