import {escapeHtml as e,textField,integer} from './domain.js';
import {page} from './views.js';
import {minimumSaving} from './offer-economics.js';
import {affiliateNotice} from './intelligence.js';
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export function hotmartLink(raw){
 if(typeof raw!=='string'||raw.length>1000||raw!==raw.trim())return null;
 try{const u=new URL(raw);if(u.protocol!=='https:'||u.hostname!=='go.hotmart.com'||u.username||u.password||u.port||u.hash||!/^\/[a-zA-Z0-9_-]{5,80}\/?$/.test(u.pathname))return null;return raw;}catch{return null;}
}
function publicSource(raw){
 try{const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||u.search||!['hotmart.com','www.hotmart.com','pay.hotmart.com'].includes(u.hostname)||u.pathname==='/')throw Error();return u.href;}catch{throw Error('Fonte Hotmart inválida: informe página pública oficial sem parâmetros');}
}
const plain=(v,min,max,label)=>{const s=textField(v,min,max,label);if(/[\r\n]|https?:\/\/|www\./i.test(s))throw Error(label+' inválido');return s;};
const amount=(v,label)=>{
 const s=String(v??'').trim();if(!/^\d{1,7}(?:[,.]\d{1,2})?$/.test(s))throw Error(label+' inválido: informe reais');
 const [a,b='']=s.replace(',','.').split('.');const n=Number(a)*100+Number(b.padEnd(2,'0'));if(n<1||n>100000000)throw Error(label+' inválido');return n;
};
export function digitalCandidate(f,now=new Date()){
 const g=k=>f.get(k);
 const title=plain(g('title'),3,180,'Produto'),producer=plain(g('producer'),2,120,'Produtor');
 const format=g('format');if(!['Curso online','E-book','Planilha ou template','Ferramenta digital','Material educativo'].includes(format))throw Error('Formato inválido');
 const code=plain(g('offer_code'),3,100,'Código da oferta');if(!/^[a-z0-9_-]+$/i.test(code))throw Error('Código inválido');
 const access=plain(g('access'),5,240,'Condições de acesso'),conditions=plain(g('conditions'),5,240,'Condições de pagamento');
 const refund=integer(g('refund_days'),7,365,'Prazo de garantia');
 // First pilot supports only one-time payments; avoid advertising subscriptions as a total price.
 if(g('payment_mode')!=='one_time')throw Error('Confirme pagamento único sem renovação automática');
 const price=amount(g('price_brl'),'Preço final'),ref=amount(g('reference_brl'),'Preço de referência');
 const pct=Math.floor((ref-price)/ref*1000)/10;
 if(ref-price<minimumSaving.cents||pct<minimumSaving.pct)throw Error('Promoção abaixo do limite mínimo');
 const label=plain(g('promotion'),5,100,'Promoção');
 if(!/promo|oferta|desconto|cupom|liquida|off/i.test(label))throw Error('Confirme promoção explícita do produtor');
 const evidence=plain(g('evidence'),20,500,'Evidência de promoção e qualidade');
 const source=publicSource(g('source_url')),link=hotmartLink(g('hotlink'));
 if(!link)throw Error('Hotlink inválido: utilize o link original go.hotmart.com da sua afiliação');
 // Screening, not a comprehensive quality or legal assessment.
 const claim=[title,access,conditions,label].join(' ');
 if(/renda f[aá]cil|enriquecimento r[aá]pido|lucro garantido|resultado(?:s)? garantido(?:s)?|emagrecimento milagroso|cura garantida/i.test(claim))throw Error('Promessa comercial inválida');
 return {title,producer,format,code,access,conditions,refund,price,ref,pct,label,evidence,source,link,checked_at:now.toISOString()};
}
export function digitalDraft(c){
 return [c.title,c.format+' · '+c.producer,'Preço total: '+money(c.price),'Promoção informada pelo produtor: '+c.pct.toFixed(1).replace('.',',')+'% sobre '+money(c.ref)+'.',c.label,'Pagamento único: '+c.conditions,'Acesso: '+c.access,'Prazo de garantia informado: '+c.refund+' dias.','Produto digital. Preço e condições podem mudar.',affiliateNotice,c.link].join('\n');
}
export async function hotmartData(db,now=new Date()){
 const p=await first(db,"SELECT * FROM provider_policies WHERE provider='hotmart'");
 const allowed=!!(p?.catalog&&p.history_allowed&&p.retention_days&&p.links&&p.channel_allowed&&p.verified_at&&p.evidence&&String(p.affiliate_hosts||'').split(',').map(x=>x.trim()).includes('go.hotmart.com'));
 const rows=allowed?await all(db,"SELECT * FROM hotmart_candidates WHERE expires_at>? AND checked_at>? ORDER BY checked_at DESC LIMIT 30",now.toISOString(),new Date(now.getTime()-p.retention_days*86400000).toISOString()):[];
 return {allowed,rows};
}
export async function saveDigitalCandidate(env,f,actor,now=new Date()){
 if(env.APP_ENV!=='production'||env.COMMERCIAL_ENABLED!=='true'||env.HOTMART_ENABLED!=='true')throw Error('Integração desativada');
 if(f.get('attested')!=='on')throw Error('Confirme afiliação aprovada, link próprio, preço, qualidade, garantia e acesso');
 const c=digitalCandidate(f,now),db=env.DB,p=await first(db,"SELECT * FROM provider_policies WHERE provider='hotmart'");
 if(!p?.catalog||!p.history_allowed||!p.retention_days||!p.links||!p.channel_allowed||!p.verified_at||!p.evidence||!String(p.affiliate_hosts||'').split(',').map(x=>x.trim()).includes('go.hotmart.com'))throw Error('Confirme permissões Hotmart e domínio go.hotmart.com');
 const expires=new Date(now.getTime()+Math.min(6*3600000,p.retention_days*86400000)).toISOString();
 const id=crypto.randomUUID();
 await db.batch([db.prepare("INSERT INTO hotmart_candidates(id,offer_code,title,producer,format,price_cents,reference_cents,promotion,access_terms,payment_terms,refund_days,source_url,hotlink,evidence,checked_at,expires_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(offer_code) DO UPDATE SET title=excluded.title,producer=excluded.producer,format=excluded.format,price_cents=excluded.price_cents,reference_cents=excluded.reference_cents,promotion=excluded.promotion,access_terms=excluded.access_terms,payment_terms=excluded.payment_terms,refund_days=excluded.refund_days,source_url=excluded.source_url,hotlink=excluded.hotlink,evidence=excluded.evidence,checked_at=excluded.checked_at,expires_at=excluded.expires_at").bind(id,c.code,c.title,c.producer,c.format,c.price,c.ref,c.label,c.access,c.conditions,c.refund,c.source,c.link,c.evidence,c.checked_at,expires),db.prepare("INSERT INTO audit_log(id,actor,action,entity) VALUES(?,?,'hotmart.candidate.capture',?)").bind(crypto.randomUUID(),actor,c.code)]);
 return {draft:digitalDraft(c)};
}
export function hotmartPage(d,enabled){
 const input=(k,label,type='text')=>'<label>'+label+'<input name="'+k+'" type="'+type+'" required></label>';
 const field=(k,label)=>'<label>'+label+'<textarea name="'+k+'" required maxlength="500"></textarea></label>';
 const form='<form method="post" action="/admin/integrations/hotmart-candidate"><div class="fields">'+input('title','Produto')+input('producer','Produtor')+input('offer_code','Código original da oferta')+'<label>Formato<select name="format">'+['Curso online','E-book','Planilha ou template','Ferramenta digital','Material educativo'].map(x=>'<option>'+e(x)+'</option>').join('')+'</select></label>'+input('source_url','Página pública oficial de evidência','url')+input('hotlink','Hotlink próprio original','url')+input('price_brl','Preço total atual em reais')+input('reference_brl','Preço de referência anunciado')+input('promotion','Promoção explícita')+input('refund_days','Dias de garantia confirmados','number')+'<label>Pagamento<select name="payment_mode"><option value="">Selecione</option><option value="one_time">Único, sem renovação</option></select></label>'+field('access','Acesso e duração')+field('conditions','Condições de pagamento')+field('evidence','Evidência de promoção e qualidade (sem dados pessoais)')+'</div><label><input type="checkbox" name="attested"> Confirmo afiliação aprovada, link próprio, qualidade, preço, acesso e garantia.</label><button name="mode" value="preview">Validar e gerar prévia</button> <button name="mode" value="save" '+(enabled&&d.allowed?'':'disabled')+'>Registrar candidato</button></form>';
 const rows=d.rows.map(r=>'<p>'+e(r.title)+' · '+e(money(r.price_cents))+' · validade interna '+e(r.expires_at)+'</p>').join('');
 return page('Hotmart — MaisBarato IA','<p><a href="/admin/integrations">← Integrações</a></p><h1>Hotmart — produtos digitais</h1><p><a href="https://app.hotmart.com/" rel="noreferrer">Portal de afiliados</a> · <a href="https://developers.hotmart.com/docs/pt-BR/" rel="noreferrer">API oficial</a> · <a href="/admin/commercial">Permissões</a></p><p class="notice">Prévia assistida; não consulta marketplace, não comprova atribuição ou qualidade automaticamente e não publica. Primeira fase: pagamento único e Hotlink próprio. Assinaturas ficam para etapa posterior.</p><div class="card">'+form+'</div><h2>Candidatos recentes</h2>'+(rows||'<p>Nenhum candidato válido registrado.</p>')+'<p>Registro comercial '+(enabled&&d.allowed?'habilitado':'desativado')+'. Fila digital ainda não integrada.</p>',{admin:true});
}
