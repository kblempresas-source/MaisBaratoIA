import {publicEligible,escapeHtml as e,textField} from './domain.js';
import {magaluCode,magaluLinkForObservation} from './magalu.js';
import {verifiedHostUrl,searchLomadee} from './providers.js';
import {lomadeeOrganizations,lomadeePriceUnits} from './lomadee-scope.js';
import {analyze,matchCommunities,draftText} from './intelligence.js';
import {classifyLomadee} from './lomadee-product.js';
import {minimumSaving,catalogSignal} from './offer-economics.js';
import {page} from './views.js';
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const brl=(raw)=>{if(!/^\d{1,7}(?:[,.]\d{1,2})?$/.test(raw))throw Error('Preço inválido: informe reais sem separador de milhar');const [a,b='']=raw.replace(',','.').split('.');const n=Number(a)*100+Number(b.padEnd(2,'0'));if(n<1||n>100000000)throw Error('Preço inválido');return n;};
const plain=(v,min,max,label)=>{const s=textField(v,min,max,label);if(/[\r\n]|https?:\/\/|www\./i.test(s))throw Error(label+' inválido');return s;};
const source=(raw)=>{try{const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||u.pathname==='/')throw Error();return u.href;}catch{throw Error('URL pública inválida');}};
export function prepareDailyDrafts(f,groups,now=new Date()){
 if(f.get('attested')!=='on')throw Error('Confirme preços atuais, disponibilidade, promoção, link próprio e condições de divulgação');
 const raw=f.get('rows');if(typeof raw!=='string'||raw.length>24000)throw Error('Lista inválida');
 const lines=raw.trim().split(/\r?\n/).filter(Boolean);if(!lines.length||lines.length>10)throw Error('Use até dez ofertas por lote');
 const seen=new Set(),result=[];
 for(const line of lines){
  const fields=line.split('\t').map(x=>x.trim());
  if(fields.length!==9)throw Error('Cada linha precisa de nove colunas TAB');
  const [provider,titleRaw,merchantRaw,url,link,priceRaw,refRaw,labelRaw,termsRaw]=fields;
  if(!['magalu','lomadee'].includes(provider))throw Error('Fornecedor inválido');
  const title=plain(titleRaw,3,180,'Produto'),merchant=plain(merchantRaw,2,120,'Vendedor'),label=plain(labelRaw,5,100,'Promoção'),terms=plain(termsRaw,5,300,'Condições');
  const dest=source(url),price=brl(priceRaw),ref=brl(refRaw),at=now.toISOString();
  if(seen.has(provider+':'+dest))throw Error('Produto duplicado');seen.add(provider+':'+dest);
  if(!/promo|oferta|desconto|liquida|sale|off/i.test(label)||ref-price<minimumSaving.cents||(ref-price)/ref*100<minimumSaving.pct)throw Error('Promoção abaixo do mínimo ou não explícita');
  // Coupon prices are not supported by this simple promotional path.
  if(/\bcupom\b/i.test(label+' '+terms))throw Error('Cupom exige fluxo de conferência específico');
  const href=provider==='magalu'?magaluLinkForObservation(link,dest,magaluCode(dest)):verifiedHostUrl(link,'lmdee.link,www.lmdee.link,links.lomadee.com,lomadee.link');
  if(!href)throw Error('Link inválido ou produto divergente');
  const c=classifyLomadee(title,[]);
  const o={id:'preview',listing_id:'preview',provider,title,merchant,category:c?.category||'Geral',category_source:c?.category_source||'',category_segment:c?.segment||'',price_cents:price,available:1,observed_at:at,evidence_kind:'manual_authorized',caveats:terms};
  const a=analyze(o,[],now,null,null,[],{observation_id:o.id,effective_cents:price,reference_cents:ref,verified_at:at,valid_until:new Date(now.getTime()+60000).toISOString(),conditions:terms});
  // Preview routing ignores the paused schedule, never the segment/provider/price/quality restrictions.
  const matched=matchCommunities(o,a,groups.map(g=>({...g,days_mask:127,start_minute:0,end_minute:1439})),{enabled:1,days_mask:127,start_minute:0,end_minute:1439},now);
  const text=draftText(o,a).replace(/\nRascunho interno[^\n]*$/,'')+'\n'+href;
  result.push({title,provider,price,groups:matched,draft:text,source:dest});
 }
 return result;
}
// Explicit admin lookup of the documented catalog, no data retention or link generation.
export async function lookupDailyLomadee(env,query,now=new Date(),fetcher=fetch){
 if(env.APP_ENV!=='production'||!env.LOMADEE_API_KEY)throw Error('Consulta indisponível');
 const units=lomadeePriceUnits(env),orgs=new Set([...lomadeeOrganizations(env)].filter(id=>units.has(id)));
 if(!orgs.size)throw Error('Marcas e unidades ainda não confirmadas');
 const items=await searchLomadee(env.LOMADEE_API_KEY,query,fetcher,now,orgs,units);
 return items.filter(x=>orgs.has(x.external_id.split(':')[0])).slice(0,10).map(x=>({title:x.title,merchant:x.merchant,price:x.price_cents,url:x.public_url,signal:catalogSignal(x)}));
}
export async function dailyDeskGroups(db){return (await all(db,"SELECT * FROM communities WHERE status='active' ORDER BY sort_order")).filter(publicEligible);}
export function dailyDeskPage(groups,drafts=[],hits=[],autoPanel=''){
 const names=new Map(groups.map(g=>[g.slug,g.name]));
 return page('Preparar ofertas — MaisBarato IA','<p><a href="/admin/priority">← Cobertura diária</a></p><h1>Preparar ofertas em lote</h1>'+autoPanel+'<p class="notice">Prévia assistida sem gravação, sem envio e sem exigir histórico de preços. Confira o produto, a promoção, o link próprio e a disponibilidade antes de copiar para seus grupos. A fila automática permanece separada.</p><details class="card"><summary>Pesquisar catálogo Lomadee agora</summary><form method="post" action="/admin/daily-desk"><input type="hidden" name="mode" value="search"><label>Produto ou categoria<input name="query" maxlength="100" required></label><label><input type="checkbox" name="attested" required> Consulta autorizada à API oficial</label><button>Buscar até dez candidatos</button></form><p>Preços de referência são sinais, não descontos confirmados.</p>'+hits.map(h=>'<p>'+e(h.title)+' · '+e(h.merchant)+' · '+e(money(h.price))+(h.signal?' · referência não comprovada '+e(money(h.signal.reference_cents)):'')+(h.url?' · <a href="'+e(h.url)+'" rel="noreferrer">Conferir na loja</a>':'')+'</p>').join('')+'</details><div class="card"><p><a href="/admin/magalu">Seleções e links Magalu</a> · <a href="/admin/lomadee">Central Lomadee</a></p><form method="post" action="/admin/daily-desk"><input type="hidden" name="mode" value="draft"><label>Até dez ofertas, uma linha por produto, nove colunas TAB: fornecedor (magalu/lomadee), produto, vendedor, URL oficial, link próprio, preço atual, referência anunciada, promoção explícita, condições<textarea name="rows" required maxlength="24000" rows="8"></textarea></label><label><input type="checkbox" name="attested" required> Conferi origem autorizada, disponibilidade, promoção vigente, variante, preço, condições e atribuição do link próprio.</label><button>Preparar anúncios e sugerir grupos</button></form></div>'+drafts.map(d=>'<article class="card"><h3>'+e(d.title)+'</h3><p>'+e(d.groups.map(s=>names.get(s)).join(' · ')||'Nenhum grupo compatível')+'</p><label>Prévia para conferência<textarea readonly rows="10">'+e(d.draft)+'</textarea></label></article>').join(''),{admin:true});
}
