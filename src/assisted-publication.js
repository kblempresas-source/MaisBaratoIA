import {reviewData} from './review.js';
import {economyCurrent} from './offer-economics.js';
import {requireLomadeeOrganization} from './lomadee-scope.js';
import {comparisonCurrent} from './offer-comparison.js';
import {shippingNotice,affiliateNotice} from './intelligence.js';
import {textField,validSlug,publicEligible,inWindow,localParts,escapeHtml as e} from './domain.js';
import {page} from './views.js';
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
const audit=(db,actor,action,id)=>db.prepare('INSERT INTO audit_log(id,actor,action,entity) SELECT ?,?,?,? WHERE changes()=1').bind(crypto.randomUUID(),actor,'assisted.'+action,id);
const enabled=env=>env.APP_ENV==='production'&&env.COMMERCIAL_ENABLED==='true'&&env.ASSISTED_PUBLICATION_ENABLED==='true';
const dayStart=now=>new Date(now.getTime()-localParts(now).minute*60000-now.getUTCSeconds()*1000-now.getUTCMilliseconds()).toISOString();
async function check(env,oid,slug,now){
 if(!enabled(env)||!validSlug(slug))throw Error('Publicação assistida desativada');
 const db=env.DB,d=await reviewData(db,oid,now);
 if(!d||d.analysis.simulation||!d.analysis.eligible||!d.groups.includes(slug)||!d.href)throw Error('Confirme elegibilidade e link autorizado');
 if(d.o.provider==='lomadee')requireLomadeeOrganization(env,d.o.external_id,d.o.merchant);
 const [g,s,p,r]=await Promise.all([first(db,'SELECT * FROM communities WHERE slug=?',slug),first(db,'SELECT * FROM settings WHERE id=1'),first(db,'SELECT * FROM provider_policies WHERE provider=?',d.o.provider),first(db,"SELECT * FROM editorial_reviews WHERE observation_id=? AND group_slug=? AND state='approved'",oid,slug)]);
 if(!g||!publicEligible(g)||!inWindow(s,now)||!p?.catalog||!p.history_allowed||!p.retention_days||!p.links||!p.channel_allowed||!p.verified_at||!p.evidence||!r)throw Error('Confirme permissões e revisão');
 if(!economyCurrent(r.content,d.analysis)||r.content.startsWith('[SIMULAÇÃO')||!r.content.includes(d.href)||!r.content.includes(affiliateNotice)||!r.content.includes(shippingNotice)||!/preço.*(mudar|altera)/i.test(r.content)||!comparisonCurrent(r.content,d.comparison)||(d.o.caveats&&!r.content.includes(d.o.caveats)))throw Error('Revisão inválida ou desatualizada');
 const expires=new Date(Math.min(Date.parse(d.o.observed_at)+6*3600000,Date.parse(d.o.observed_at)+p.retention_days*86400000,d.o.expires_at?Date.parse(d.o.expires_at):Infinity));
 if(expires<=now)throw Error('Oferta expirada');
 return {d,g,s,p,r,expires:expires.toISOString()};
}
// All dispatch is human-assisted; no WhatsApp API or browser automation.
export async function enqueueAssisted(env,f,actor,now=new Date()){
 if(f.get('attested')!=='on')throw Error('Confirme autorização de publicação assistida');
 const oid=textField(f.get('observation'),1,80,'Observação'),slug=f.get('community'),{d,g,s,p,r,expires}=await check(env,oid,slug,now),db=env.DB,id=crypto.randomUUID(),at=now.toISOString();
 const stmt=db.prepare(`INSERT OR IGNORE INTO assisted_publications(id,observation_id,community_slug,community_version,settings_version,policy_version,review_version,link_url,payload,created_at,expires_at,updated_at)
 SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM editorial_reviews WHERE observation_id=? AND group_slug=? AND version=? AND state='approved' AND content=?)
 AND EXISTS(SELECT 1 FROM affiliate_links WHERE observation_id=? AND url=?)
 AND EXISTS(SELECT 1 FROM provider_policies WHERE provider=? AND version=? AND links=1 AND channel_allowed=1)
 AND EXISTS(SELECT 1 FROM communities WHERE slug=? AND version=? AND status='active' AND invite_verified=1 AND admins_confirmed=1)
 AND EXISTS(SELECT 1 FROM settings WHERE id=1 AND version=? AND enabled=1)
 AND NOT EXISTS(SELECT 1 FROM assisted_publications j JOIN price_observations o ON o.id=j.observation_id WHERE j.community_slug=? AND (o.listing_id=? OR EXISTS(SELECT 1 FROM equivalence_keys a JOIN equivalence_keys b ON a.equivalence_key=b.equivalence_key JOIN listings l ON l.id=a.listing_id JOIN listings k ON k.id=b.listing_id WHERE a.listing_id=o.listing_id AND b.listing_id=? AND l.condition=k.condition)) AND (j.status IN('handed_off','uncertain') OR (j.status NOT IN('cancelled','expired') AND j.created_at>=?)))
 AND (SELECT COUNT(*) FROM assisted_publications WHERE community_slug=? AND created_at>=? AND status NOT IN('cancelled','expired'))<?`).bind(id,oid,slug,g.version,s.version,p.version,r.version,d.href,r.content,at,expires,at,oid,slug,r.version,r.content,oid,d.href,d.o.provider,p.version,slug,g.version,s.version,slug,d.o.listing_id,d.o.listing_id,new Date(now.getTime()-g.cooldown_hours*3600000).toISOString(),slug,dayStart(now),g.daily_limit);
 const result=await db.batch([stmt,audit(db,actor,'queued',id)]);return result[0].meta.changes===1?id:null;
}
export async function assistedAction(env,action,f,actor,now=new Date()){
 const db=env.DB,id=textField(f.get('id'),1,80,'Tarefa'),at=now.toISOString();
 if(env.APP_ENV!=='production')throw Error('Publicação assistida indisponível');
 const j=await first(db,'SELECT * FROM assisted_publications WHERE id=?',id);if(!j)return null;
 let stmt;
 if(action==='handoff'){
  if(j.status!=='queued'||f.get('attested')!=='on'||j.expires_at<=at)throw Error('Confirme tarefa e autorização');
  const {d,g,s,p,r}=await check(env,j.observation_id,j.community_slug,now);
  if(j.community_version!==g.version||j.settings_version!==s.version||j.policy_version!==p.version||j.review_version!==r.version||j.payload!==r.content||j.link_url!==d.href)throw Error('Tarefa desatualizada; não enviar');
  stmt=db.prepare(`UPDATE assisted_publications SET status='handed_off',handed_at=?,handed_actor=?,updated_at=? WHERE id=? AND status='queued' AND expires_at>?
   AND EXISTS(SELECT 1 FROM communities WHERE slug=? AND version=? AND status='active' AND invite_verified=1 AND admins_confirmed=1)
   AND EXISTS(SELECT 1 FROM settings WHERE id=1 AND version=? AND enabled=1)
   AND EXISTS(SELECT 1 FROM provider_policies WHERE provider=? AND version=? AND links=1 AND channel_allowed=1)
   AND EXISTS(SELECT 1 FROM editorial_reviews WHERE observation_id=? AND group_slug=? AND version=? AND state='approved' AND content=?)
   AND EXISTS(SELECT 1 FROM affiliate_links WHERE observation_id=? AND url=?)
   AND NOT EXISTS(SELECT 1 FROM price_observations n JOIN price_observations o ON o.id=? WHERE n.listing_id=o.listing_id AND n.evidence_kind=o.evidence_kind AND n.observed_at>o.observed_at)
   AND NOT EXISTS(SELECT 1 FROM assisted_publications x WHERE x.community_slug=? AND x.id<>? AND (x.status IN('handed_off','uncertain') OR (x.status='confirmed' AND x.confirmed_at>?)))`).bind(at,actor,at,id,at,g.slug,g.version,s.version,d.o.provider,p.version,j.observation_id,g.slug,r.version,r.content,j.observation_id,d.href,j.observation_id,g.slug,id,new Date(now.getTime()-g.interval_minutes*60000).toISOString());
 }else if(action==='confirm'){
  if(f.get('attested')!=='on'||j.handed_actor!==actor)throw Error('Confirme recebimento real no grupo');
  const receipt=textField(f.get('receipt_ref'),10,250,'Referência da confirmação');
  stmt=db.prepare("UPDATE assisted_publications SET status='confirmed',receipt_ref=?,confirmed_at=?,updated_at=? WHERE id=? AND status IN('handed_off','uncertain') AND handed_actor=?").bind(receipt,at,at,id,actor);
 }else if(action==='uncertain'){
  stmt=db.prepare("UPDATE assisted_publications SET status='uncertain',updated_at=? WHERE id=? AND status='handed_off'").bind(at,id);
 }else if(action==='cancel'){
  stmt=db.prepare("UPDATE assisted_publications SET status='cancelled',updated_at=? WHERE id=? AND status='queued'").bind(at,id);
 }else throw Error('Ação inválida');
 const result=await db.batch([stmt,audit(db,actor,action,id)]);if(result[0].meta.changes!==1)return null;
 return action==='handoff'?{payload:j.payload,community:j.community_slug}: {ok:true};
}
export async function assistedRows(env){return all(env.DB,"SELECT j.id,j.status,j.created_at,j.expires_at,j.confirmed_at,g.name community,l.title FROM assisted_publications j JOIN communities g ON g.slug=j.community_slug JOIN price_observations o ON o.id=j.observation_id JOIN listings l ON l.id=o.listing_id ORDER BY j.created_at DESC LIMIT 100");}
export function assistedPage(rows,env,handoff=null){
 const form=(action,id,body,label)=>'<form method="post" action="/admin/assisted/'+action+'"><input type="hidden" name="id" value="'+e(id)+'">'+body+'<button>'+label+'</button></form>';
 const check='<label><input type="checkbox" name="attested" required> Confirmo autorização e destino</label>';
 const cards=rows.map(j=>'<article class="card"><h3>'+e(j.title)+'</h3><p>'+e(j.community)+' · '+e(j.status)+' · Expira: '+e(j.expires_at)+'</p>'+(j.status==='queued'?(enabled(env)?form('handoff',j.id,check,'Preparar envio manual'):'')+form('cancel',j.id,'','Cancelar'):['handed_off','uncertain'].includes(j.status)?form('confirm',j.id,'<label>Referência da conferência no grupo (sem dados pessoais)<input name="receipt_ref" minlength="10" maxlength="250" required></label><label><input type="checkbox" name="attested" required> Conferi a mensagem recebida no grupo correto</label>','Registrar confirmação humana')+(j.status==='handed_off'?form('uncertain',j.id,'','Marcar incerto (não reenviar)'):''):'')+'</article>').join('');
 return page('Publicação assistida — MaisBarato IA','<p><a href="/admin/queue">← Fila simulada</a> · <a href="/admin/radar">Radar</a></p><h1>Fila comercial assistida</h1><p class="notice">'+(enabled(env)?'Habilitada para operação manual autorizada.':'Desativada para novas entregas.')+' Nenhuma mensagem é enviada pelo sistema. Confirmação é declaração humana, não recibo automático.</p>'+(handoff?'<article class="card"><h2>Copiar somente para o grupo '+e(handoff.community)+'</h2><textarea readonly rows="12">'+e(handoff.payload)+'</textarea><p>Confira preço e estoque antes de enviar pelo WhatsApp. Em caso de dúvida, marque incerto; não repita o envio.</p></article>':'')+(cards||'<p>Nenhuma tarefa comercial.</p>'),{admin:true});
}
