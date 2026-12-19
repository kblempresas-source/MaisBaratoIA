// One owner-requested link smoke test, no collection, no publication, no flag changes.
// Only the shareable short URL may appear in logs; never credentials or raw payloads.
import {complementaryBrand,channelMatch} from '../src/lomadee-scope.js';
import {draftText} from '../src/intelligence.js';
const e=process.env;
const dest='https://www.toymania.com.br/barbie-fantasia-saia-de-unicornio-de-sonho-azul---mattel/p';
if(!e.LOMADEE_API_KEY||!e.CLOUDFLARE_API_TOKEN||!/^[a-f0-9]{32}$/i.test(e.CLOUDFLARE_ACCOUNT_ID||'')||!/^[a-f0-9-]{36}$/i.test(e.MB_D1_ID||''))throw Error('Credenciais ausentes');
async function json(url,opts){
 const r=await fetch(url,{...opts,redirect:'error',signal:AbortSignal.timeout(18000)});
 console.log('HTTP '+r.status);if(!r.ok){await r.body?.cancel();throw Error('HTTP '+r.status);}
 return r.json();
}
const root='https://api.cloudflare.com/client/v4/accounts/'+e.CLOUDFLARE_ACCOUNT_ID+'/d1/database/'+e.MB_D1_ID;
const cf={authorization:'Bearer '+e.CLOUDFLARE_API_TOKEN,'content-type':'application/json'};
const db=await json(root,{headers:cf});if(!db.success||db.result?.name!=='maisbarato-ia-db')throw Error('Banco divergente');
const q=await json(root+'/query',{method:'POST',headers:cf,body:JSON.stringify({sql:"SELECT organization_id,channel_id FROM lomadee_brands WHERE name='Toymania' AND channel_matched=1 AND sample_unit='brl'"})});
const rows=q.result?.[0]?.results;
if(!q.success||rows?.length!==1)throw Error('Marca não vinculada');
const {organization_id:org,channel_id:channel}=rows[0];
if(![org,channel].every(x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x)))throw Error('Identidade inválida');
const headers={'x-api-key':e.LOMADEE_API_KEY,accept:'application/json'};
const api='https://api.lomadee.com.br';
const channels=await json(api+'/affiliate/channels',{headers});if(!channels.data?.some(x=>x.id===channel&&x.active===true))throw Error('Canal inativo');
const b=(await json(api+'/affiliate/brands/'+org,{headers})).data;
if(!complementaryBrand(b)||b.id!==org||b.name.toLowerCase()!=='toymania'||!channelMatch(b,channel).some(c=>Array.isArray(c.shortUrls)&&c.shortUrls.length&&!String(c.message??'').trim()))throw Error('Marca ou canal não elegível');
const url=new URL(api+'/affiliate/products');url.searchParams.set('organizationIds',org);url.searchParams.set('search','Barbie Fantasia Saia de Unicórnio');url.searchParams.set('limit','50');url.searchParams.set('isAvailable','true');
const products=await json(url,{headers});
const matches=products.data?.filter(p=>p.organizationId===org&&p.url===dest&&p.available===true&&Array.isArray(p.options)&&p.options.some(o=>o.available===true&&o.pricing?.length===1&&o.pricing[0].price===99.99))??[];
if(matches.length!==1)throw Error('Amostra de preço/estoque não confirmada; nenhum link solicitado');
console.log('PRODUTO_CONFERIDO '+JSON.stringify({price:99.99,available:true}));
const result=await json(api+'/affiliate/shortener/url',{method:'POST',headers:{...headers,'content-type':'application/json'},body:JSON.stringify({organizationId:org,type:'Custom',url:dest,mdasc:'maisbarato-piloto-20261217'})});
if(!Array.isArray(result))throw Error('Resposta de link inválida');
const selected=result.filter(x=>(x?.availableChannel?.id===channel||x?.id===channel)&&!String(x.message??'').trim());
if(selected.length!==1||selected[0].shortUrls?.length!==1)throw Error('Link/canal ambíguo; não repetir POST automaticamente');
const link=new URL(selected[0].shortUrls[0]);if(link.protocol!=='https:'||link.username||link.password||link.port||!['lmdee.link','www.lmdee.link','links.lomadee.com','lomadee.link'].includes(link.hostname))throw Error('Domínio de link não reconhecido');
console.log('LINK_PROPRIO '+JSON.stringify({url:link.href,channelMatched:true}));
const text=draftText({title:matches[0].name,price_cents:9999,facts:'Vendido pela Toymania.'},{history:null}).replace(/\nRascunho interno[^\n]*$/,'')+'\n'+link.href;
console.log('ANUNCIO '+JSON.stringify(text));
// Test destination without credentials, following only known tracking and merchant hosts.
let current=link;const allowed=new Set([link.hostname,'lmdee.link','www.lmdee.link','links.lomadee.com','lomadee.link','redirect.lomadee.com.br','www.toymania.com.br','toymania.com.br']);
for(let i=0;i<8;i++){
 if(current.protocol!=='https:'||current.username||current.password||current.port||!allowed.has(current.hostname)){console.log('DESTINO nao_confirmado_host_intermediario');break;}
 const r=await fetch(current,{redirect:'manual',signal:AbortSignal.timeout(12000)});await r.body?.cancel();
 if(r.status>=300&&r.status<400&&r.headers.get('location')){current=new URL(r.headers.get('location'),current);continue;}
 const ok=r.ok&&['www.toymania.com.br','toymania.com.br'].includes(current.hostname)&&current.pathname===new URL(dest).pathname;
 console.log('DESTINO '+JSON.stringify({confirmed:ok,http:r.status}));break;
}
