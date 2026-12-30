// Resultados: link rastreado por anúncio (/o/<código>?g=<grupo>&c=<canal>) e painel de envios e cliques.
// O clique redireciona na hora para o link de afiliado já gravado; nada de quem clica é guardado.
import {localParts,validSlug,escapeHtml as e} from './domain.js';
import {canonicalOrigin} from './launch.js';
import {page} from './views.js';
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
const run=(db,s,...p)=>db.prepare(s).bind(...p).run();
export const CHANNELS={tg:'telegram',wa:'whatsapp'};
const CHANNEL_NAME={telegram:'Telegram',whatsapp:'WhatsApp',outro:'Outro'};
const PROVIDER_NAME={lomadee:'Lomadee',magalu:'Magalu',aliexpress:'AliExpress',shopee:'Shopee',hotmart:'Hotmart'};
export const RETENTION_DAYS=180;
const BOT=/bot|crawler|spider|preview|facebookexternalhit|whatsapp|slurp|embed/i;
export const validCode=x=>/^[a-f0-9]{12}$/.test(String(x||''))?String(x):null;
export const adCode=productHash=>String(productHash||'').slice(0,12);
export function adLinkFromPayload(payload){const l=(String(payload||'').split('\n').reverse().find(x=>/^https:\/\//.test(x.trim()))||'').trim();try{return new URL(l).protocol==='https:'?l:'';}catch{return '';}}
// Origin used in links (site_settings first, then env). No origin means no tracking: the message keeps the direct link.
export async function trackOrigin(env){
 let raw=env.PUBLIC_ORIGIN;
 try{const r=await env.DB.prepare('SELECT public_origin FROM site_settings WHERE id=1').first();if(r?.public_origin)raw=r.public_origin;}catch{}
 return canonicalOrigin(raw)||null;
}
// Saves (or refreshes) the product's affiliate destination and returns the tracked URL for one group and channel.
export async function trackedLink(db,origin,ad,slug,channel,now=new Date()){
 const url=adLinkFromPayload(ad.payload),code=validCode(adCode(ad.product_hash));
 if(!origin||!url||!code||!CHANNELS[channel])return url||null;
 const at=now.toISOString();
 await run(db,'INSERT INTO ad_links(code,product_hash,provider,title,url,created_at,updated_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(code) DO UPDATE SET url=excluded.url,title=excluded.title,updated_at=excluded.updated_at',code,ad.product_hash,String(ad.provider||''),String(ad.title||'').slice(0,180),url,at,at);
 return origin+'/o/'+code+'?g='+encodeURIComponent(slug||'')+'&c='+channel;
}
export async function countSend(db,ad,slug,channel,now=new Date()){
 const code=validCode(adCode(ad.product_hash));if(!code)return;
 await run(db,'INSERT INTO ad_stats_daily(day,code,community_slug,channel,sends) VALUES(?,?,?,?,1) ON CONFLICT(day,code,community_slug,channel) DO UPDATE SET sends=sends+1',localParts(now).date,code,slug||'',CHANNELS[channel]||'outro');
}
export async function purgeResults(db,now=new Date()){
 const cut=new Date(now.getTime()-RETENTION_DAYS*86400000);
 await run(db,'DELETE FROM ad_stats_daily WHERE day<?',localParts(cut).date);
 await run(db,'DELETE FROM ad_links WHERE updated_at<?',cut.toISOString());
}
// GET /o/<code>: redirects to the stored affiliate link and counts one click (people only, rate limited by the caller).
export async function adRedirect(req,env,url,allowed){
 const code=validCode(url.pathname.slice(3));
 const row=code?await env.DB.prepare('SELECT url FROM ad_links WHERE code=?').bind(code).first():null;
 const headers={'cache-control':'no-store','referrer-policy':'no-referrer','x-robots-tag':'noindex, nofollow'};
 if(!row?.url||adLinkFromPayload(row.url)!==row.url)return {response:new Response(null,{status:302,headers:{...headers,location:'/'}}),count:null};
 const g=url.searchParams.get('g')||'',slug=validSlug(g)?g:'',channel=CHANNELS[url.searchParams.get('c')]||'outro';
 const human=req.method==='GET'&&!BOT.test(req.headers.get('user-agent')||'')&&!req.headers.get('purpose')&&!/prefetch|preview/i.test(req.headers.get('sec-purpose')||'');
 const count=human&&await allowed()?run(env.DB,'INSERT INTO ad_stats_daily(day,code,community_slug,channel,clicks) VALUES(?,?,?,?,1) ON CONFLICT(day,code,community_slug,channel) DO UPDATE SET clicks=clicks+1',localParts(new Date()).date,code,slug,channel):null;
 return {response:new Response(null,{status:302,headers:{...headers,location:row.url}}),count};
}
export async function resultsData(env,days=7,now=new Date()){
 const db=env.DB,since=localParts(new Date(now.getTime()-(days-1)*86400000)).date;
 const [byAd,landing,communities,legacy]=await Promise.all([
  all(db,'SELECT s.code,s.community_slug,s.channel,SUM(s.sends) sends,SUM(s.clicks) clicks,MAX(s.day) last_day,l.provider,l.title FROM ad_stats_daily s LEFT JOIN ad_links l ON l.code=s.code WHERE s.day>=? GROUP BY s.code,s.community_slug,s.channel',since),
  all(db,"SELECT event,community_slug,SUM(count) n FROM analytics_daily WHERE day>=? GROUP BY event,community_slug",since),
  all(db,'SELECT slug,name FROM communities ORDER BY sort_order,slug'),
  all(db,"SELECT COUNT(*) n FROM telegram_sends WHERE state='sent' AND day>=? AND product_hash NOT IN (SELECT product_hash FROM ad_links)",since).catch(()=>[{n:0}])
 ]);
 const daily=await all(db,'SELECT day,SUM(sends) sends,SUM(clicks) clicks FROM ad_stats_daily WHERE day>=? GROUP BY day ORDER BY day DESC',since);
 return {days,since,byAd,landing,communities,daily,legacySends:legacy[0]?.n||0};
}
const sum=(rows,k)=>rows.reduce((t,r)=>t+(Number(r[k])||0),0);
function groupBy(rows,key){const m=new Map();for(const r of rows){const k=key(r);const x=m.get(k)||{key:k,sends:0,clicks:0,ads:new Set(),groups:new Set(),last:''};x.sends+=Number(r.sends)||0;x.clicks+=Number(r.clicks)||0;x.ads.add(r.code);if(r.community_slug)x.groups.add(r.community_slug);if((r.last_day||'')>x.last)x.last=r.last_day;x.title??=r.title;x.provider??=r.provider;m.set(k,x);}return [...m.values()];}
const rate=(c,s)=>s?(100*c/s).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%':'—';
const order=(a,b)=>b.clicks-a.clicks||b.sends-a.sends;
const table=(head,rows)=>rows.length?'<div style="overflow-x:auto"><table class="rt"><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>':'<p class="muted">Sem dados no período.</p>';
export function resultsPage(d){
 const names=new Map(d.communities.map(c=>[c.slug,c.name])),gname=s=>names.get(s)||s||'(sem grupo)';
 const sends=sum(d.byAd,'sends'),clicks=sum(d.byAd,'clicks');
 const views=sum(d.landing.filter(x=>x.event==='landing_view'),'n'),joins=d.landing.filter(x=>x.event==='community_click');
 const joinsBy=new Map();for(const j of joins){const s=String(j.community_slug).replace(/@telegram$/,'');const x=joinsBy.get(s)||{wa:0,tg:0};x[/@telegram$/.test(j.community_slug)?'tg':'wa']+=Number(j.n)||0;joinsBy.set(s,x);}
 const groups=groupBy(d.byAd,r=>r.community_slug);for(const s of joinsBy.keys())if(!groups.some(g=>g.key===s))groups.push({key:s,sends:0,clicks:0,ads:new Set(),groups:new Set()});
 const providers=groupBy(d.byAd,r=>r.provider||'?'),ads=groupBy(d.byAd,r=>r.code).sort(order).slice(0,40),channels=groupBy(d.byAd,r=>r.channel);
 const metric=(v,l)=>'<div class="card metric"><strong>'+v+'</strong><small>'+l+'</small></div>';
 const period=[1,7,30].map(n=>n===d.days?'<strong>'+(n===1?'Hoje':n+' dias')+'</strong>':'<a href="/admin/results?d='+n+'">'+(n===1?'Hoje':n+' dias')+'</a>').join(' · ');
 return page('Resultados — MaisBarato IA','<style>.rt{width:100%;border-collapse:collapse;font-size:14px}.rt th,.rt td{padding:8px 10px;border-bottom:1px solid #e6ece6;text-align:left;vertical-align:top}.rt th{font-size:12px;text-transform:uppercase;letter-spacing:.4px;color:var(--muted)}.rt td:nth-child(n+2){font-variant-numeric:tabular-nums}</style><h1>Resultados</h1><p>Período: '+period+' (desde '+e(d.since)+', horário de MS)</p>'
  +'<section class="metrics">'+metric(sends,'anúncios enviados')+metric(clicks,'cliques em "Ver oferta"')+metric(rate(clicks,sends),'cliques por envio')+metric(views,'visitas na landing')+metric(sum(joins,'n'),'entradas em grupos pela landing')+metric(groupBy(d.byAd,r=>r.code).filter(x=>x.clicks>0).length,'anúncios com clique')+'</section>'
  +'<section class="card"><h2>Por grupo</h2>'+table(['Grupo','Envios','Cliques','Cliques por envio','Entradas pela landing (WhatsApp / Telegram)'],groups.sort(order).map(g=>{const j=joinsBy.get(g.key)||{wa:0,tg:0};return '<tr><td>'+e(gname(g.key))+'</td><td>'+g.sends+'</td><td><strong>'+g.clicks+'</strong></td><td>'+rate(g.clicks,g.sends)+'</td><td>'+j.wa+' / '+j.tg+'</td></tr>';}))+'</section>'
  +'<section class="card"><h2>Por fornecedor</h2>'+table(['Fornecedor','Anúncios','Envios','Cliques','Cliques por envio'],providers.sort(order).map(p=>'<tr><td>'+e(PROVIDER_NAME[p.key]||p.key)+'</td><td>'+p.ads.size+'</td><td>'+p.sends+'</td><td><strong>'+p.clicks+'</strong></td><td>'+rate(p.clicks,p.sends)+'</td></tr>'))+'</section>'
  +'<section class="card"><h2>Por anúncio</h2><p class="muted">Os 40 com mais cliques no período.</p>'+table(['Anúncio','Fornecedor','Grupos','Envios','Cliques','Cliques por envio','Último dia'],ads.map(a=>'<tr><td>'+e(a.title||'(anúncio removido)')+'</td><td>'+e(PROVIDER_NAME[a.provider]||a.provider||'?')+'</td><td>'+e([...a.groups].map(gname).join(', '))+'</td><td>'+a.sends+'</td><td><strong>'+a.clicks+'</strong></td><td>'+rate(a.clicks,a.sends)+'</td><td>'+e(a.last)+'</td></tr>'))+'</section>'
  +'<section class="card"><h2>Por canal e por dia</h2><h3>Canal</h3>'+table(['Canal','Envios','Cliques'],channels.sort(order).map(c=>'<tr><td>'+e(CHANNEL_NAME[c.key]||c.key)+'</td><td>'+c.sends+'</td><td>'+c.clicks+'</td></tr>'))+'<h3 style="margin-top:14px">Dia</h3>'+table(['Dia','Envios','Cliques'],d.daily.map(x=>'<tr><td>'+e(x.day)+'</td><td>'+x.sends+'</td><td>'+x.clicks+'</td></tr>'))+'</section>'
  +'<section class="card"><h2>Como é medido</h2><p>Cada botão "Ver oferta" enviado pelo bot passa pelo nosso endereço /o/… e segue na hora para o link de afiliado. Contamos só o número de cliques por dia, anúncio, grupo e canal, sem guardar quem clicou. Robôs de prévia de link não contam, e há um limite de 20 cliques por minuto por aparelho.</p>'+(d.legacySends?'<p>'+d.legacySends+' envios do período saíram antes da medição (versão anterior à 0.48.0) e apontam direto para a loja; os cliques nesses anúncios não aparecem aqui.</p>':'')+'<p>Vendas e comissões continuam nos relatórios de cada fornecedor (Lomadee, Magalu, AliExpress). As entradas em grupos vêm dos botões da landing.</p></section>',{admin:true});
}
