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
let total=0,normalized=0,gtin=0,unknown=0,discount=0,urls=0;
for(let i=0;i<brands.length;i+=3){
 const group=brands.slice(i,i+3),ids=new Set(group.map(b=>b.id));
 const body=await get('/affiliate/products',{organizationIds:[...ids].join(','),limit:15,isAvailable:true});
 if(!body){console.log('Amostra indisponível para '+group.map(b=>b.name).join(', '));continue;}
 const outside=body.data.filter(p=>!ids.has(p.organizationId)).length;
 if(outside)throw Error('Filtro de organização divergente');
 for(const b of group){
  const data=body.data.filter(p=>p.organizationId===b.id),rows=normalizeLomadee({data}),valid=rows.filter(r=>r.external_id.startsWith(b.id+':'));
  const variations=data.flatMap(p=>Array.isArray(p.options)?p.options:[]);
  const lower=variations.filter(o=>o.available===true&&o.pricing?.length===1&&Number.isSafeInteger(o.pricing[0].price)&&Number.isSafeInteger(o.pricing[0].listPrice)&&o.pricing[0].price>0&&o.pricing[0].listPrice>o.pricing[0].price).length;
  const hasUrl=data.filter(p=>typeof p.url==='string'&&/^https:\/\//.test(p.url)).length;
  total+=data.length;normalized+=valid.length;gtin+=valid.filter(r=>r.gtin).length;unknown+=valid.filter(r=>r.shipping_cents===null).length;discount+=lower;urls+=hasUrl;
  console.log('AMOSTRA '+JSON.stringify({marca:b.name,produtos:data.length,variantesNormalizadas:valid.length,gtin:valid.filter(r=>r.gtin).length,variantesComPrecoReferenciaSuperior:lower,produtosComUrl:hasUrl}));
 }
}
console.log('RESUMO '+JSON.stringify({marcas:brands.length,produtos:total,variantesNormalizadas:normalized,gtin,freteDesconhecido:unknown,variantesComPrecoReferenciaSuperior:discount,produtosComUrl:urls}));
if(!brands.length||!total)process.exitCode=1;
