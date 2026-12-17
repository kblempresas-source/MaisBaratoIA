import {huntMagalu,magaluFeedUrl} from './magalu-auto.js';
import {huntCatalog} from './auto-hunt.js';
import {localParts,publicEligible,escapeHtml as e} from './domain.js';
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
const run=(db,s,...p)=>db.prepare(s).bind(...p).run();
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const providerFailure=err=>({ads:[],stats:{state:'provider_error',reason:/^HTTP \d{3}$/.test(err?.message||'')?err.message:/illegal invocation/i.test(err?.message||'')?'invalid_fetch_receiver':/canal/i.test(err?.message||'')?'channel_unconfirmed':err?.name==='TimeoutError'?'timeout':err?.name==='TypeError'?'type_error':'other'}});
const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))).map(n=>n.toString(16).padStart(2,'0')).join('');
export async function autoAdRows(db,now=new Date()){
 return all(db,'SELECT provider,title,price_cents,reference_cents,groups_json,payload,expires_at FROM auto_ads WHERE expires_at>? ORDER BY created_at DESC,title',now.toISOString());
}
export async function autoAdCycle(env,now=new Date(),fetcher=fetch,pause,researchOnly=false,retryEmpty=false){
 if(env.APP_ENV!=='production'||env.AUTO_HUNT_ENABLED!=='true'||(!env.LOMADEE_API_KEY&&!magaluFeedUrl(env)&&env.MAGALU_RESEARCH_ENABLED!=='true'&&env.MAGALU_RESEARCH_ENABLED!==true))return {state:'disabled',count:0};
 const db=env.DB,at=now.toISOString(),local=localParts(now),day=local.date;
 await db.batch([db.prepare('DELETE FROM auto_ads WHERE expires_at<=?').bind(at),db.prepare('DELETE FROM auto_ad_daily_keys WHERE day<?').bind(day),db.prepare('DELETE FROM magalu_auto_requests WHERE day<?').bind(day),db.prepare('DELETE FROM auto_ad_runs WHERE started_at<?').bind(new Date(now.getTime()-86400000).toISOString())]);
 // Ads only: no legacy history, automated posting or AI policy activation.
 const slot=researchOnly?'magalu:'+new Date(Math.floor(now.getTime()/900000)*900000).toISOString():new Date(Math.floor(now.getTime()/7200000)*7200000).toISOString();
 const lock=await run(db,"INSERT OR IGNORE INTO auto_ad_runs(slot,started_at,state) VALUES(?,?,'running')",slot,at);
 if(lock.meta.changes!==1){
  // Manual retry of a completed empty cycle only; preserve daily product and link reservations.
  if(!retryEmpty)return {state:'already_run',count:0};
  const retry=await run(db,"UPDATE auto_ad_runs SET state='running',started_at=? WHERE slot=? AND state IN ('done','failed') AND count=0 AND started_at<=?",at,slot,new Date(now.getTime()-120000).toISOString());
  if(retry.meta.changes!==1)return {state:'already_run',count:0};
 }
 try{
  const brands=await all(db,"SELECT name,organization_id,channel_id,sample_unit FROM lomadee_brands WHERE channel_matched=1 AND sample_unit IS NOT NULL ORDER BY name");
  const groups=(await all(db,"SELECT * FROM communities WHERE status='active'")).filter(publicEligible);
  const prior=await all(db,'SELECT product_hash,groups_json FROM auto_ad_daily_keys WHERE day=?',day);
  const existing=await all(db,'SELECT source_url FROM auto_ads WHERE expires_at>?',at);
  const remaining=Object.fromEntries(groups.map(g=>[g.slug,Math.min(3,g.daily_limit)]));
  for(const row of prior){for(const slug of JSON.parse(row.groups_json))remaining[slug]=Math.max(0,(remaining[slug]||0)-1);}
  if(!Object.values(remaining).some(x=>x>0)){await run(db,"UPDATE auto_ad_runs SET state='done' WHERE slot=?",slot);return {state:'done',count:0,stats:{eligibleGroups:groups.length,remainingSlots:0}};}
  const pageNo=1+Math.floor(local.minute/120)%3,priorHashes=new Set(prior.map(r=>r.product_hash));
  const result=!researchOnly&&env.LOMADEE_API_KEY?await huntCatalog({key:env.LOMADEE_API_KEY,brands,groups,limit:6,now,fetcher,...(pause?{pause}:{}),pageNo,excluded:new Set(existing.map(x=>x.source_url)),remaining,isExcluded:async u=>priorHashes.has(await hash('lomadee|'+u))}).catch(providerFailure):{ads:[],stats:{state:'disabled'}};
  const magalu=await huntMagalu({env,groups,remaining,now,fetcher,limit:6,isExcluded:async code=>priorHashes.has(await hash('magalu|'+code)),reserve:async code=>{const digest=await hash('magalu|'+code);const lock=await run(db,'INSERT OR IGNORE INTO magalu_auto_requests(day,code_hash,requested_at) VALUES(?,?,?)',day,digest,at);return lock.meta.changes===1;}}).catch(providerFailure);
  let count=0;
  for(const ad of [...result.ads,...magalu.ads]){
   const digest=await hash(ad.provider+'|'+(ad.code||ad.url)),id=crypto.randomUUID(),g=JSON.stringify(ad.groups);
   // Never create duplicate daily records even if the cycle is invoked concurrently.
   const res=await db.batch([db.prepare('INSERT OR IGNORE INTO auto_ad_daily_keys(day,product_hash,groups_json) VALUES(?,?,?)').bind(day,digest,g),db.prepare("INSERT INTO auto_ads(id,provider,product_hash,title,source_url,price_cents,reference_cents,groups_json,payload,created_at,expires_at) SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE changes()=1").bind(id,ad.provider,digest,ad.title,ad.url,ad.price,ad.reference,g,ad.draft,ad.checkedAt,ad.expiry)]);
   count+=res[1].meta.changes;
  }
  await run(db,"UPDATE auto_ad_runs SET state='done',count=? WHERE slot=?",count,slot);
  return {state:'done',count,stats:{eligibleGroups:groups.length,eligibleBrands:brands.length,lomadee:result.stats,magalu:magalu.stats}};
 }catch{await run(db,"UPDATE auto_ad_runs SET state='failed' WHERE slot=?",slot);return {state:'failed',count:0};}
}
export function autoAdPanel(rows,groups,enabled,magaluEnabled=false){
 const names=new Map(groups.map(g=>[g.slug,g.name]));
 return '<section class="card"><h2>Anúncios preparados automaticamente</h2><p>'+ (enabled?'Garimpo automático ativo: catálogo e links próprios; envio desativado.':'Garimpo automático desativado neste ambiente.')+'</p><p>Referência declarada no catálogo, não histórico comprovado. Validade interna de até duas horas; confira as condições na loja.</p><p>Magalu: '+(magaluEnabled?'pesquisa web ou fonte autorizada configurada; processamento automático':'aguardando fonte autorizada com disponibilidade; links em lote disponíveis na central Magalu')+'.</p>'+(enabled?'<form method="post" action="/admin/daily-desk"><input type="hidden" name="mode" value="auto"><button>Executar ciclo automático</button></form>':'')+''+rows.map(r=>'<article class="card"><h3>'+e(r.title)+'</h3><p>'+e(r.provider||'')+' · '+e(JSON.parse(r.groups_json).map(s=>names.get(s)||s).join(' · '))+'</p><textarea readonly rows="10">'+e(r.payload)+'</textarea><p>Validade interna: '+e(r.expires_at)+'</p></article>').join('')+(rows.length?'':'<p>Nenhum anúncio vigente neste momento.</p>')+'</section>';
}
