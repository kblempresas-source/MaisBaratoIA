// Read-only production readiness: never emit binding values, invite links, IDs or credentials.
import {lomadeeOrganizations,lomadeePriceUnits} from '../src/lomadee-scope.js';
const e=process.env;
if(!/^[a-f0-9]{32}$/i.test(e.CLOUDFLARE_ACCOUNT_ID||'')||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(e.MB_D1_ID||'')||!e.CLOUDFLARE_API_TOKEN)throw Error('Credenciais de diagnóstico ausentes');
const root='https://api.cloudflare.com/client/v4/accounts/'+e.CLOUDFLARE_ACCOUNT_ID;
async function call(path,body){
 const r=await fetch(root+path,{method:body?'POST':'GET',headers:{authorization:'Bearer '+e.CLOUDFLARE_API_TOKEN,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(20000)});
 if(!r.ok){await r.body?.cancel();throw Error('Cloudflare HTTP '+r.status);}
 const data=await r.json();if(!data.success)throw Error('Cloudflare recusou consulta');return data.result;
}
const dbPath='/d1/database/'+e.MB_D1_ID;
if((await call(dbPath))?.name!=='maisbarato-ia-db')throw Error('Destino D1 divergente');
const settings=await call('/workers/scripts/maisbarato-ia/settings');
if(!Array.isArray(settings?.bindings))throw Error('Bindings indisponíveis');
const vars=Object.fromEntries(settings.bindings.filter(b=>b.type==='plain_text').map(b=>[b.name,b.text]));
const flags=Object.fromEntries(['COMMERCIAL_ENABLED','LOMADEE_ENABLED','LOMADEE_NEW_ONLY','LOMADEE_LINKS_ENABLED','LOMADEE_ORDERS_ENABLED','AI_ENABLED'].map(k=>[k,vars[k]==='true']));
let scopeValid=true,unitsValid=true,scope=new Set(),units=new Map();
try{scope=lomadeeOrganizations(vars)}catch{scopeValid=false}
try{units=lomadeePriceUnits(vars)}catch{unitsValid=false}
async function select(sql){
 if(!/^SELECT\b/i.test(sql))throw Error('Consulta não permitida');
 const r=await call(dbPath+'/query',{sql});
 if(!Array.isArray(r)||r.length!==1||!r[0].success||!Array.isArray(r[0].results))throw Error('Consulta D1 recusada');return r[0].results[0]??{};
}
const p=await select("SELECT catalog,links,reports,channel_allowed,history_allowed,ai_allowed,retention_days,CASE WHEN COALESCE(verified_at,'')<>'' AND COALESCE(evidence,'')<>'' THEN 1 ELSE 0 END verified,CASE WHEN COALESCE(affiliate_hosts,'')<>'' THEN 1 ELSE 0 END hosts FROM provider_policies WHERE provider='lomadee'");
const state=await select("SELECT (SELECT COUNT(*) FROM listings WHERE provider='lomadee') listings,(SELECT COUNT(*) FROM price_observations o JOIN listings l ON l.id=o.listing_id WHERE l.provider='lomadee' AND o.evidence_kind='manual_authorized') observations,(SELECT COUNT(*) FROM affiliate_links a JOIN price_observations o ON o.id=a.observation_id JOIN listings l ON l.id=o.listing_id WHERE l.provider='lomadee') links,(SELECT COUNT(*) FROM editorial_reviews r JOIN price_observations o ON o.id=r.observation_id JOIN listings l ON l.id=o.listing_id WHERE l.provider='lomadee' AND o.evidence_kind='manual_authorized' AND r.state='approved') reviews,(SELECT COUNT(*) FROM communities WHERE status='active' AND slug='casa-utilidades') casa_active,(SELECT COUNT(*) FROM commission_events WHERE provider='lomadee') commission_events");
console.log('PILOTO '+JSON.stringify({flags,scopeValid,unitsValid,approvedOrganizations:scope.size,organizationsWithUnit:[...scope].filter(id=>units.has(id)).length,channelConfigured:Boolean(vars.LOMADEE_CHANNEL_ID),destinationHostsConfigured:Boolean(vars.LOMADEE_DESTINATION_HOSTS),apiSecretPresent:settings.bindings.some(b=>b.name==='LOMADEE_API_KEY'&&b.type==='secret_text'),policy:p,state}));
