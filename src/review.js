import {radar} from './catalog.js';
import {economyCurrent} from './offer-economics.js';
import {shippingNotice,affiliateNotice} from './intelligence.js';
import {comparisonFor,appendComparison,comparisonCurrent} from './offer-comparison.js';
import {verifiedHostUrl} from './providers.js';
import {textField,integer,escapeHtml as e} from './domain.js';
import {page} from './views.js';
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
export async function reviewData(db,oid,now=new Date()){
 const row=(await radar(db,now,oid)).find(x=>x.o.id===oid);if(!row)return null;
 const [link,policy,reviews,groups]=await Promise.all([first(db,'SELECT * FROM affiliate_links WHERE observation_id=?',oid),first(db,'SELECT * FROM provider_policies WHERE provider=?',row.o.provider),all(db,'SELECT * FROM editorial_reviews WHERE observation_id=?',oid),all(db,"SELECT slug,name FROM communities WHERE status IN('active','draft') ORDER BY sort_order,slug")]);
 const href=link&&policy?.links&&policy?.channel_allowed&&policy?.verified_at?verifiedHostUrl(link.url,policy.affiliate_hosts):null;
 const comparison=await comparisonFor(db,row.o,now);
 const draft=appendComparison(row.draft.replace(/\nRascunho interno[^\n]*$/,''),comparison)+(href?'\n'+href:'');
 return {...row,href,draft,comparison,reviews,communities:groups};
}
export async function saveReview(db,f,actor,now=new Date()){
 const oid=textField(f.get('observation'),1,80,'Observação'),group=textField(f.get('community'),1,64,'Comunidade'),state=f.get('state');
 if(!['draft','approved','rejected'].includes(state))throw Error('Estado inválido');
 const version=integer(f.get('version'),0,2147483647,'Versão'),content=textField(f.get('content'),1,2500,'Texto');
 const d=await reviewData(db,oid,now);if(!d||!d.communities.some(g=>g.slug===group))throw Error('Observação ou comunidade inválida');
 if(state==='approved'){
  if(f.get('attested')!=='on'||!d.analysis.eligible||!d.groups.includes(group))throw Error('Confirme a revisão e elegibilidade da oferta');
  if(!d.analysis.simulation&&!economyCurrent(content,d.analysis))throw Error('Confirme a economia verificada no texto');
  if(!d.analysis.simulation&&(!d.href||!content.includes(d.href)))throw Error('Confirme o link autorizado');
  if(!comparisonCurrent(content,d.comparison))throw Error('Confirme a comparação atualizada de preços');
  if(d.o.caveats&&!content.includes(d.o.caveats))throw Error('Ressalva relevante ausente');
  if(!content.includes(affiliateNotice)||!content.includes(shippingNotice)||!/preço.*(mudar|altera)/i.test(content))throw Error('Aviso de publicidade, frete e preço obrigatório');
  if(/podemos receber comiss[aã]o|total com frete|frete\s*(?:de\s*)?R\$/i.test(content))throw Error('Aviso inválido: não divulgar frete de referência nem frase antiga de comissão');
 }
 const stored=d.analysis.simulation&&!content.startsWith('[SIMULAÇÃO')?'[SIMULAÇÃO — NÃO ENVIAR]\n'+content:content;
 const stmt=version===0?db.prepare('INSERT OR IGNORE INTO editorial_reviews(id,observation_id,group_slug,content,state,reviewer) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),oid,group,stored,state,actor):db.prepare("UPDATE editorial_reviews SET content=?,state=?,reviewer=?,version=version+1,updated_at=datetime('now') WHERE observation_id=? AND group_slug=? AND version=?").bind(stored,state,actor,oid,group,version);
 const r=await db.batch([stmt,db.prepare('INSERT INTO audit_log(id,actor,action,entity) SELECT ?,?,?,? WHERE changes()=1').bind(crypto.randomUUID(),actor,'editorial.'+state,oid+':'+group)]);return r[0].meta.changes===1;
}
export function reviewPage(d){
 const forms=d.communities.map(g=>{const review=d.reviews.find(r=>r.group_slug===g.slug),state=review?.state||'draft',eligible=d.groups.includes(g.slug);return '<details class="card"><summary>'+e(g.name)+' · '+e(state)+(eligible?' · Elegível agora':' · Não elegível agora')+'</summary><form method="post" action="/admin/editorial"><input type="hidden" name="observation" value="'+e(d.o.id)+'"><input type="hidden" name="community" value="'+e(g.slug)+'"><input type="hidden" name="version" value="'+e(review?.version||0)+'"><label>Texto revisável<textarea name="content" rows="10" maxlength="2500" required>'+e(review?.content||d.draft)+'</textarea></label><label>Estado<select name="state">'+['draft','approved','rejected'].map(s=>'<option '+(s===state?'selected':'')+'>'+s+'</option>').join('')+'</select></label><label><input type="checkbox" name="attested"> Conferi fatos, condições, ressalvas, identificação publicitária e destino.</label><button>Salvar revisão</button></form>'+(!d.analysis.simulation&&eligible&&state==='approved'?'<form method="post" action="/admin/assisted/enqueue"><input type="hidden" name="observation" value="'+e(d.o.id)+'"><input type="hidden" name="community" value="'+e(g.slug)+'"><label><input type="checkbox" name="attested" required> Confirmei autorização do envio assistido</label><button>Enfileirar publicação assistida (se habilitada)</button></form>':'')+'</details>';}).join('');
 return page('Revisão editorial — MaisBarato IA','<p><a href="/admin/radar">← Radar</a></p><h1>Revisão editorial</h1><h2>'+e(d.o.title)+'</h2><p class="fine">Score '+d.analysis.score+' · Confiança '+d.analysis.confidence+' · '+e(d.analysis.simulation?'Simulado':'Dados autorizados')+'</p><p class="notice">Aprovação não envia mensagem, não habilita canal e não valida preço futuro. '+(d.href?'Link verificado cadastrado.':'Link autorizado ausente.')+'</p>'+forms,{admin:true});
}
