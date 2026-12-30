// Register previously selected brands in one batch; no catalog or link calls, no activation.
import {createHash} from 'node:crypto';
import {complementaryBrand,channelMatch} from '../src/lomadee-scope.js';
const e=process.env;
if(!e.LOMADEE_API_KEY||!e.CLOUDFLARE_API_TOKEN||!/^[a-f0-9]{32}$/i.test(e.CLOUDFLARE_ACCOUNT_ID||'')||!/^[a-f0-9-]{36}$/i.test(e.MB_D1_ID||''))throw Error('Credenciais de configuração ausentes');
const root='https://api.cloudflare.com/client/v4/accounts/'+e.CLOUDFLARE_ACCOUNT_ID+'/d1/database/'+e.MB_D1_ID;
async function cf(suffix,body){
 const r=await fetch(root+suffix,{method:body?'POST':'GET',headers:{authorization:'Bearer '+e.CLOUDFLARE_API_TOKEN,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(20000)});
 if(!r.ok){await r.body?.cancel();throw Error('Cloudflare HTTP '+r.status)}
 const data=await r.json();if(!data.success)throw Error('Cloudflare recusou configuração');return data.result;
}
async function query(sql,params=[]){
 const r=await cf('/query',{sql,params});if(!Array.isArray(r)||r.length!==1||!r[0].success)throw Error('Consulta D1 recusada');return r[0];
}
if((await cf(''))?.name!=='maisbarato-ia-db')throw Error('Banco divergente');
const rows=(await query('SELECT name,organization_id,channel_id FROM lomadee_brands ORDER BY name')).results;
if(!Array.isArray(rows)||rows.length!==12)throw Error('Cadastro de 12 marcas não encontrado');
let last=0;
async function get(path,params={}){
 const delay=Math.max(0,6500-(Date.now()-last));if(delay)await new Promise(r=>setTimeout(r,delay));last=Date.now();
 const u=new URL(path,'https://api.lomadee.com.br');for(const [k,v] of Object.entries(params))u.searchParams.set(k,String(v));
 const r=await fetch(u,{headers:{'x-api-key':e.LOMADEE_API_KEY,accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok){await r.body?.cancel();throw Error('Lomadee HTTP '+r.status)}
 const data=await r.json();if(!Array.isArray(data?.data))throw Error('Resposta inválida');return data;
}
const digest=x=>createHash('sha256').update(String(x??'')).digest('hex');
const clean=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const channels=await get('/affiliate/channels');
const matches=channels.data.filter(x=>x.active===true&&typeof x.id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x.id)&&digest(x.id)==='0ba5202f8722c0e4e88d6efeb3d6c95d3e7284842ab589cbcc95245a6658426b');
if(matches.length!==1)throw Error('Canal previamente conferido não encontrado');
const channel=matches[0].id;
const selected=new Map();
for(let page=1;page<=8;page++){
 const data=await get('/affiliate/brands',{page,limit:20});
 for(const b of data.data){
  const row=rows.find(r=>clean(r.name)===clean(b.name));if(!row||!complementaryBrand(b))continue;
  if(!channelMatch(b,channel).some(c=>Array.isArray(c.shortUrls)&&c.shortUrls.length&&!String(c.message??'').trim()))continue;
  if(!selected.has(row.name))selected.set(row.name,new Set());selected.get(row.name).add(b.id);
 }
 if(data.data.length<20||page>=Number(data.pagination?.totalPages??Infinity))break;
}
if(rows.some(r=>selected.get(r.name)?.size!==1))throw Error('Correspondência de marcas incompleta ou ambígua; nenhuma gravação');
const pairs=rows.map(r=>[r.name,[...selected.get(r.name)][0]]);
if(new Set(pairs.map(x=>x[1])).size!==12||rows.some(r=>(r.organization_id&&r.organization_id!==pairs.find(x=>x[0]===r.name)[1])||(r.channel_id&&r.channel_id!==channel)))throw Error('Identidade divergente; nenhuma gravação');
const r=await query('UPDATE lomadee_brands SET organization_id=CASE name '+pairs.map(()=> 'WHEN ? THEN ?').join(' ')+' END,channel_id=?,channel_matched=1,matched_at=? WHERE name IN ('+pairs.map(()=>'?').join(',')+')',[...pairs.flat(),channel,new Date().toISOString(),...pairs.map(x=>x[0])]);
const result=(await query('SELECT COUNT(*) n FROM lomadee_brands WHERE channel_matched=1 AND organization_id IS NOT NULL AND channel_id IS NOT NULL')).results[0];
if(result.n!==12)throw Error('Cadastro incompleto');
console.log('CADASTRO_LOMADEE '+JSON.stringify({registered:12,matched:result.n,commercialActivation:false}));
