// Discover price-reduction signals only. No link generation, D1 writes, or publication.
import {diagnoseVariant} from './lomadee-sample-diagnostics.mjs';
import {catalogSignal,minimumSaving} from '../src/offer-economics.js';
const e=process.env;
if(!e.LOMADEE_API_KEY||!e.CLOUDFLARE_API_TOKEN||!/^[a-f0-9]{32}$/i.test(e.CLOUDFLARE_ACCOUNT_ID||'')||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(e.MB_D1_ID||''))throw Error('Configuração indisponível: '+JSON.stringify({lomadee:!!e.LOMADEE_API_KEY,cloudflare:!!e.CLOUDFLARE_API_TOKEN,accountFormat:/^[a-f0-9]{32}$/i.test(e.CLOUDFLARE_ACCOUNT_ID||''),dbFormat:/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(e.MB_D1_ID||'')}));
const root='https://api.cloudflare.com/client/v4/accounts/'+e.CLOUDFLARE_ACCOUNT_ID+'/d1/database/'+e.MB_D1_ID;
async function json(u,opts){const r=await fetch(u,{...opts,redirect:'error',signal:AbortSignal.timeout(20000)});if(!r.ok){await r.body?.cancel();throw Error('HTTP '+r.status);}return r.json();}
const cf={authorization:'Bearer '+e.CLOUDFLARE_API_TOKEN,'content-type':'application/json'};
const d=await json(root,{headers:cf});if(!d.success||d.result?.name!=='maisbarato-ia-db')throw Error('Banco divergente');
const q=await json(root+'/query',{method:'POST',headers:cf,body:JSON.stringify({sql:"SELECT name,organization_id,sample_unit FROM lomadee_brands WHERE channel_matched=1 AND sample_unit='brl' ORDER BY name"})});
const rows=q.result?.[0]?.results;if(!q.success||rows?.length!==3)throw Error('Escopo não confirmado');
const hosts={Brinox:['brinox.com.br','www.brinox.com.br'],Toymania:['toymania.com.br','www.toymania.com.br'],Candide:['candide.com.br','www.candide.com.br','funko.com.br','www.funko.com.br']};
let examined=0,normalized=0,signals=0,eligible=0,last=0;const candidates=[];
for(const b of rows){
 if(!hosts[b.name]||!(/^[a-zA-Z0-9_-]{1,100}$/.test(b.organization_id)))throw Error('Marca divergente');
 for(let page=1;page<=2;page++){
 const delay=Math.max(0,6500-(Date.now()-last));if(delay)await new Promise(r=>setTimeout(r,delay));last=Date.now();
 const u=new URL('https://api.lomadee.com.br/affiliate/products');for(const [k,v] of Object.entries({organizationIds:b.organization_id,isAvailable:true,limit:50,page}))u.searchParams.set(k,String(v));
 const response=await json(u,{headers:{'x-api-key':e.LOMADEE_API_KEY,accept:'application/json'}});
 if(!Array.isArray(response.data)||response.data.some(p=>p.organizationId!==b.organization_id))throw Error('Filtro divergente');
 for(const p of response.data){for(const o of Array.isArray(p.options)?p.options:[]){
 examined++;const diag=diagnoseVariant(p,o,b.sample_unit);if(diag.reason!=='normalized')continue;normalized++;
 const s=catalogSignal(diag.row);if(!s)continue;signals++;
 if(s.saving_pct<minimumSaving.pct||s.saving_cents<minimumSaving.cents)continue;
 let dest;try{dest=new URL(p.url)}catch{continue}
 if(dest.protocol!=='https:'||dest.username||dest.password||dest.port||!hosts[b.name].includes(dest.hostname)||dest.pathname==='/'||dest.pathname.length>350)continue;
 candidates.push({brand:b.name,title:diag.row.title,price_cents:diag.row.price_cents,reference_cents:s.reference_cents,signal_pct:s.saving_pct,url:dest.origin+dest.pathname});
 }}
 if(response.data.length<50)break;
 }
}
const seen=new Set();const top=candidates.sort((a,b)=>b.signal_pct-a.signal_pct||b.reference_cents-b.price_cents-(a.reference_cents-a.price_cents)).filter(x=>{if(seen.has(x.url))return false;seen.add(x.url);return true;}).slice(0,10);
console.log('PESQUISA '+JSON.stringify({examined,normalized,signals,eligible,candidatesWithPublicUrl:candidates.length}));
for(const c of top)console.log('CANDIDATO_NAO_VERIFICADO '+JSON.stringify(c));
