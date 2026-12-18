import {huntMagalu,magaluFeedUrl} from './magalu-auto.js';
import {huntCatalog} from './auto-hunt.js';
import {huntAliexpress,aliexpressConfig} from './aliexpress.js';
import {huntShopee,shopeeConfig} from './shopee.js';
import {guardAdCategories} from './category-ai.js';
import {localParts,publicEligible,escapeHtml as e} from './domain.js';
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
const run=(db,s,...p)=>db.prepare(s).bind(...p).run();
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const providerFailure=err=>({ads:[],stats:{state:'provider_error',reason:/^HTTP \d{3}$/.test(err?.message||'')?err.message:/illegal invocation/i.test(err?.message||'')?'invalid_fetch_receiver':/canal/i.test(err?.message||'')?'channel_unconfirmed':err?.name==='TimeoutError'?'timeout':err?.name==='TypeError'?'type_error':'other'}});
const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))).map(n=>n.toString(16).padStart(2,'0')).join('');
export async function autoAdRows(db,now=new Date()){
 return all(db,'SELECT provider,title,price_cents,reference_cents,groups_json,payload,expires_at FROM auto_ads WHERE expires_at>? ORDER BY created_at DESC,title',now.toISOString());
}
export async function autoAdCycle(env,now=new Date(),fetcher=fetch,pause,researchOnly=false,retryEmpty=false,manual=false){
 if(env.APP_ENV!=='production'||env.AUTO_HUNT_ENABLED!=='true'||(!env.LOMADEE_API_KEY&&!aliexpressConfig(env)&&!shopeeConfig(env)&&!magaluFeedUrl(env)&&env.MAGALU_RESEARCH_ENABLED!=='true'&&env.MAGALU_RESEARCH_ENABLED!==true))return {state:'disabled',count:0};
 const db=env.DB,at=now.toISOString(),local=localParts(now),day=local.date;
 await db.batch([db.prepare('DELETE FROM auto_ads WHERE expires_at<=?').bind(at),db.prepare('DELETE FROM auto_ad_daily_keys WHERE day<?').bind(day),db.prepare('DELETE FROM magalu_auto_requests WHERE day<?').bind(day),db.prepare('DELETE FROM auto_ad_runs WHERE started_at<?').bind(new Date(now.getTime()-86400000).toISOString())]);
 // Ads only: no legacy history, automated posting or AI policy activation.
 // Manual "send now" (titular 18/12): its own one-minute slot, outside the 2h schedule; daily keys and group quotas still apply.
 const slot=manual?'manual:'+new Date(Math.floor(now.getTime()/60000)*60000).toISOString():researchOnly?'magalu:'+new Date(Math.floor(now.getTime()/900000)*900000).toISOString():new Date(Math.floor(now.getTime()/7200000)*7200000).toISOString();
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
  const existing=await all(db,'SELECT source_url,expires_at FROM auto_ads WHERE expires_at>?',at);
  const remaining=Object.fromEntries(groups.map(g=>[g.slug,Math.min(5,g.daily_limit)]));
  // The owner's manual button is not bound by the daily quota: each press adds at most ONE new product per group.
  // Products already announced today are still never repeated as new; they are only renewed.
  if(manual)for(const slug of Object.keys(remaining))remaining[slug]=1;
  else for(const row of prior){for(const slug of JSON.parse(row.groups_json))remaining[slug]=Math.max(0,(remaining[slug]||0)-1);}
  const priorGroups=new Map(prior.map(r=>[r.product_hash,JSON.parse(r.groups_json)]));
  // Lomadee runs every 2h with a 2h validity: every ad that would lapse before the next cycle is renewed now with a re-checked price.
  const stable=new Set(existing.filter(x=>Date.parse(x.expires_at)>now.getTime()+135*60000).map(x=>x.source_url));
  const pageNo=1+Math.floor(local.minute/120)%3,priorHashes=new Set(prior.map(r=>r.product_hash));
  // Magalu first: its research window is short and its link request is reserved, so it must not lose quota to Lomadee.
  const magalu=await huntMagalu({env,groups,remaining,now,fetcher,limit:6,isExcluded:async code=>priorHashes.has(await hash('magalu|'+code)),reserve:async code=>{const digest=await hash('magalu|'+code);const lock=await run(db,'INSERT OR IGNORE INTO magalu_auto_requests(day,code_hash,requested_at) VALUES(?,?,?)',day,digest,at);return lock.meta.changes===1;}}).catch(providerFailure);
  // Shopee right after Magalu (titular 18/12: Shopee is the main focus), ahead of Lomadee and AliExpress for the group quotas.
  const shopee=!researchOnly?await huntShopee({env,groups,remaining,now,fetcher,limit:6,isExcluded:async code=>priorHashes.has(await hash('shopee|'+code))}).catch(providerFailure):{ads:[],stats:{state:'not_scheduled'}};
  const result=!researchOnly&&env.LOMADEE_API_KEY?await huntCatalog({key:env.LOMADEE_API_KEY,brands,groups,limit:6,now,fetcher,...(pause?{pause}:{}),pageNo,pages:[1,2,3],excluded:stable,remaining,isExcluded:async u=>priorHashes.has(await hash('lomadee|'+u)),renew:async u=>priorGroups.get(await hash('lomadee|'+u))||null,renewLimit:30}).catch(providerFailure):{ads:[],stats:{state:researchOnly?'not_scheduled':'disabled'}};
  // AliExpress after Lomadee: covers the segments Lomadee cannot reach, with the quota that is left.
  const ali=!researchOnly?await huntAliexpress({env,groups,remaining,now,fetcher,limit:6,isExcluded:async code=>priorHashes.has(await hash('aliexpress|'+code))}).catch(providerFailure):{ads:[],stats:{state:'not_scheduled'}};
  // Category second opinion (Workers AI, basic model) before anything is stored or sent.
  const guard=await guardAdCategories(env,[...magalu.ads,...shopee.ads,...result.ads,...ali.ads],groups,remaining,now).catch(()=>null);
  const finalAds=guard?guard.ads:[...magalu.ads,...shopee.ads,...result.ads,...ali.ads];
  let count=0,renewed=0;
  for(const ad of finalAds){
   const digest=await hash(ad.provider+'|'+(ad.code||ad.url)),id=crypto.randomUUID(),g=JSON.stringify(ad.groups);
   const insert=db.prepare('INSERT INTO auto_ads(id,provider,product_hash,title,source_url,price_cents,reference_cents,groups_json,payload,created_at,expires_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(id,ad.provider,digest,ad.title,ad.url,ad.price,ad.reference,g,ad.draft,ad.checkedAt,ad.expiry);
   if(ad.renewal){
    // Replace the expiring copy of a product already counted today; quota and daily key unchanged.
    const res=await db.batch([db.prepare('DELETE FROM auto_ads WHERE product_hash=?').bind(digest),insert]);
    renewed+=res[1].meta.changes;continue;
   }
   // Never create duplicate daily records even if the cycle is invoked concurrently.
   const res=await db.batch([db.prepare('INSERT OR IGNORE INTO auto_ad_daily_keys(day,product_hash,groups_json) VALUES(?,?,?)').bind(day,digest,g),db.prepare("INSERT INTO auto_ads(id,provider,product_hash,title,source_url,price_cents,reference_cents,groups_json,payload,created_at,expires_at) SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE changes()=1").bind(id,ad.provider,digest,ad.title,ad.url,ad.price,ad.reference,g,ad.draft,ad.checkedAt,ad.expiry)]);
   count+=res[1].meta.changes;
  }
  const stats={eligibleGroups:groups.length,eligibleBrands:brands.length,openSlots:Object.values(remaining).reduce((a,b)=>a+b,0),renewed,lomadee:result.stats,magalu:magalu.stats,shopee:shopee.stats,aliexpress:ali.stats,categoryAI:guard?guard.stats:{state:'failed'}};
  await run(db,"UPDATE auto_ad_runs SET state='done',count=?,stats=? WHERE slot=?",count,JSON.stringify(stats),slot);
  return {state:'done',count,stats};
 }catch(err){await run(db,"UPDATE auto_ad_runs SET state='failed',stats=? WHERE slot=?",JSON.stringify({error:err?.name||'Error'}),slot);return {state:'failed',count:0};}
}
export function autoAdPanel(rows,groups,enabled,magaluEnabled=false,suppliers=null){
 const names=new Map(groups.map(g=>[g.slug,g.name]));
 return '<section class="card"><h2>Anúncios preparados automaticamente</h2><p>'+ (enabled?'Garimpo automático ativo: catálogo e links próprios; envio desativado.':'Garimpo automático desativado neste ambiente.')+'</p><p>Referência declarada no catálogo, não histórico comprovado. Validade interna de até duas horas; confira as condições na loja.</p><p>Magalu: '+(magaluEnabled?'pesquisa web ou fonte autorizada configurada; processamento automático':'aguardando fonte autorizada com disponibilidade; links em lote disponíveis na central Magalu')+'.</p>'+(suppliers?'<p>Shopee: '+(suppliers.shopee?'ligada (API oficial de afiliados)':'desligada, aguardando as chaves da API')+' · AliExpress: '+(suppliers.aliexpress?'ligado (API oficial de afiliados)':'desligado, aguardando as chaves da API')+'.</p>':'')+(enabled?'<form method="post" action="/admin/daily-desk"><input type="hidden" name="mode" value="auto"><button>Executar ciclo automático</button></form>':'')+''+rows.map(r=>'<article class="card"><h3>'+e(r.title)+'</h3><p>'+e(r.provider||'')+' · '+e(JSON.parse(r.groups_json).map(s=>names.get(s)||s).join(' · '))+'</p><textarea readonly rows="10">'+e(r.payload)+'</textarea><p>Validade interna: '+e(r.expires_at)+'</p></article>').join('')+(rows.length?'':'<p>Nenhum anúncio vigente neste momento.</p>')+'</section>';
}
