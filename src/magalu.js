import {escapeHtml as e,textField} from './domain.js';
import {page} from './views.js';
import {assistedOffer} from './hybrid-integrations.js';
// Public storefront supplied by the owner, not a secret or proof of approval.
export const magaluStore='https://www.magazinevoce.com.br/magazinein_1589922/';
export const magaluGenerator='https://ia.magalu.com.br/static/link.html';
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
export function magaluProductUrl(raw){
 try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.hostname==='www.magazinevoce.com.br'&&u.pathname.startsWith(new URL(magaluStore).pathname)&&/\/p\/[a-z0-9]+(?:\/|$)/i.test(u.pathname)?u.href:null;}catch{return null;}
}
// Keep the original official short link; a public product URL is separate evidence.
export function magaluCode(raw){
 try{const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.port||!['www.magazineluiza.com.br','www.magazinevoce.com.br'].includes(u.hostname)||u.hostname==='www.magazinevoce.com.br'&&!u.pathname.startsWith(new URL(magaluStore).pathname))return null;
 const parts=u.pathname.split('/');const i=parts.indexOf('p');return i>=0&&/^[a-z0-9]+$/i.test(parts[i+1]||'')?parts[i+1].toLowerCase():null;}catch{return null;}
}
export function magaluLinkForObservation(raw,destination,code){
 if(typeof raw!=='string'||raw.length>1200||!code)return null;
 const direct=magaluProductUrl(raw);if(direct)return magaluCode(direct)===code.toLowerCase()?raw:null;
 try{const u=new URL(raw);if(u.protocol!=='https:'||u.hostname!=='magazineluiza.onelink.me'||u.username||u.password||u.port||u.search||u.hash)return null;
 const parts=u.pathname.split('/');if(parts.length!==3||parts[1]!=='589508454'||! /^[a-zA-Z0-9]{6,40}$/.test(parts[2]))return null;
 return magaluCode(destination)===code.toLowerCase()?raw:null;}catch{return null;}
}
export function magaluOffer(f,now=new Date()){
 const form=new URLSearchParams(f);form.set('provider','magalu');
 const source=form.get('source_url');
 if(!magaluCode(source))throw Error('Fonte inválida: use o produto oficial Magalu ou da nossa loja');
 if(form.get('condition')!=='new'||form.get('affiliate_eligible')!=='on')throw Error('Confirme produto novo elegível');
 const item=assistedOffer(form,now);
 const code=magaluCode(source);
 if(!code||item.external_id.toLowerCase()!==code.toLowerCase())throw Error('Código divergente do produto');
 return item;
}
export async function magaluData(db){
 const [policy,rows]=await Promise.all([first(db,"SELECT * FROM provider_policies WHERE provider='magalu'"),all(db,`SELECT o.id,l.title,l.variant,l.external_id,CASE WHEN a.observation_id IS NULL THEN 0 ELSE 1 END linked
 FROM listings l JOIN price_observations o ON o.listing_id=l.id LEFT JOIN affiliate_links a ON a.observation_id=o.id
 WHERE l.provider='magalu' AND o.evidence_kind='manual_authorized' AND o.id=(SELECT p.id FROM price_observations p WHERE p.listing_id=l.id AND p.evidence_kind=o.evidence_kind ORDER BY p.observed_at DESC LIMIT 1) ORDER BY o.observed_at DESC LIMIT 30`)]);
 return {policy,rows};
}
export function magaluPage(d){
 const p=d.policy||{},ok=Boolean(p.verified_at&&p.evidence);
 const intake='<details class="card"><summary>Importar seleção promocional em lote</summary><p>Formato padronizado MaisBarato IA: até 10 linhas de planilha, sem cabeçalho, com 9 colunas separadas por TAB. Não é o formato nativo de exportação do Magalu.</p><p class="fine">URL oficial | título | variante | vendedor | categoria (opcional se reconhecível) | preço atual em reais | referência anunciada em reais | identificação explícita da promoção | condições.</p><form method="post" action="/admin/integrations/magalu-intake"><label>Referência da seleção oficial (campanha, data e origem, sem dados pessoais)<input name="source_ref" required maxlength="200"></label><label>Linhas copiadas da planilha<textarea name="rows" required maxlength="24000" rows="6"></textarea></label><label><input type="checkbox" name="attested"> Conferi origem autorizada, produto novo, preço, promoção, estoque e condições de todos os itens.</label><button name="mode" value="preview">Validar formato e prévia</button> <button name="mode" value="import" '+(d.intakeEnabled?'':'disabled')+'>Importar ofertas conferidas</button></form><p class="fine">'+(d.intakeEnabled?'Importação sujeita à política comercial.':'Importação comercial desativada; prévia disponível.')+' Nenhuma chamada externa ou geração de links.</p></details>';
 const candidates=d.candidates||[],known=new Set(candidates.map(c=>c.observation_id));
 const batchRows=d.rows.filter(r=>!r.linked&&!known.has(r.id)).map(r=>'<label><input type="checkbox" name="observations" value="'+e(r.id)+'"> '+e(r.title+' · '+r.variant)+'</label>').join('');
 const batch='<div class="card"><h2>Listas oficiais e geração em lote</h2><p><a href="https://www.magazinevoce.com.br/blog/artigo/como-usar-os-codigos-de-produto" rel="noreferrer">Guia oficial de códigos e canais Magalu</a></p><form method="post" action="/admin/integrations/magalu-codes"><label>Cole até 100 códigos ou URLs oficiais, separados por espaço ou linha<textarea name="codes" required maxlength="8000"></textarea></label><label><input type="checkbox" name="attested" required> Lista de origem oficial autorizada</label><button>Triar códigos</button></form><p class="fine">A triagem identifica observações existentes; novos produtos ainda precisam de captura e conferência. Não gera links para preço normal.</p><form method="post" action="/admin/integrations/magalu-batch">'+(batchRows||'<p>Sem observações disponíveis.</p>')+'<label><input type="checkbox" name="attested" required> Confirmo origem e oportunidades autorizadas</label><button '+(d.batchEnabled&&batchRows?'':'disabled')+'>Gerar até 10 links por lote</button></form><p>'+ (d.batchEnabled?'Geração habilitada, sujeita a elegibilidade e política.':'Geração automática desativada.')+'</p>'+candidates.map(c=>'<div class="card"><p>'+e(c.code)+' · '+e(c.state)+'</p>'+(c.url?'<p><a href="'+e(c.url)+'" rel="noreferrer">Link candidato</a> · <a href="'+e(c.destination)+'" rel="noreferrer">Destino oficial</a></p><form method="post" action="/admin/integrations/magalu-confirm"><input type="hidden" name="observation" value="'+e(c.observation_id)+'"><label><input type="checkbox" name="attested" required> Conferi destino, variante e condições</label><button '+(d.batchEnabled?'':'disabled')+'>Confirmar vínculo</button></form>':'<p>Não repetir solicitação incerta automaticamente.</p>')+'</div>').join('')+'</div>';
 const field=(name,label,extra='')=>'<label>'+label+'<input name="'+name+'" '+extra+' required></label>';
 const options=d.rows.map(r=>'<option value="'+e(r.id)+'">'+e(r.title+' · '+r.variant+' · '+(r.linked?'link registrado':'sem link'))+'</option>').join('');
 const offer='<form method="post" action="/admin/integrations/magalu-capture"><div class="fields">'+field('source_url','URL pública do produto Magalu, sem parâmetros','type="url" maxlength="275"')+field('external_id','Código do produto','maxlength="120"')+field('title','Produto','maxlength="180"')+field('variant','Variante exata','maxlength="120"')+field('merchant','Vendedor','maxlength="120"')+field('price_brl','Preço atual em reais','inputmode="decimal"')+'<input type="hidden" name="condition" value="new"><label>Categoria (opcional se reconhecível)<input name="category" maxlength="100"></label><label>Cupom (opcional)<input name="coupon" maxlength="80"></label><label>Condições e ressalvas<textarea name="caveats" maxlength="800"></textarea></label></div><label><input type="checkbox" name="available" required> Preço e estoque conferidos</label><label><input type="checkbox" name="affiliate_eligible" required> Produto elegível para nossa loja</label><label><input type="checkbox" name="attested" required> Fonte permitida e informações conferidas</label><button>Registrar no radar</button></form>';
 const links=options?'<form method="post" action="/admin/integrations/magalu-link"><label>Observação<select name="observation">'+options+'</select></label>'+field('url','Link oficial original (OneLink ou produto da nossa loja)','type="url" maxlength="1200"')+'<label>URL pública de destino (obrigatória para OneLink)<input name="destination" type="url" maxlength="275"></label>'+field('source_ref','Referência da geração oficial','maxlength="300"')+'<label><input type="checkbox" name="attested" required> Conferi no app o link gerado pela minha conta, código, variante e destino.</label><button>Vincular link</button></form>':'<p>Nenhuma observação real registrada.</p>';
 return page('Magalu — MaisBarato IA','<p><a href="/admin/integrations">← Integrações</a> · <a href="/admin/radar">Radar</a></p><h1>Magalu — integração direta</h1><div class="card"><h2>Loja informada pelo titular</h2><p><a href="'+magaluStore+'" rel="noreferrer">'+magaluStore+'</a></p><p>Endereço público acessível. OneLink aceito com conferência de destino e geração na conta. Comissão depende de venda elegível.</p><p><a href="'+magaluGenerator+'" rel="noreferrer">Gerador oficial (validar disponibilidade)</a> · <a href="https://www.magazinevoce.com.br/blog/artigo/como-usar-os-codigos-de-produto" rel="noreferrer">Códigos e grupos oficiais</a></p><p>Catálogo/retencão: '+(ok&&p.catalog&&p.history_allowed&&p.retention_days?'Registrado':'Pendente')+' · Links/canal: '+(ok&&p.links&&p.channel_allowed&&p.affiliate_hosts?'Registrado':'Pendente')+'</p><a href="/admin/commercial">Permissões →</a></div><p class="notice">Não solicitar senha, cookies ou dados de clientes. Usar material promocional autorizado, não alterar artes oficiais, respeitar consentimento e condições da oferta. Nenhum envio automático.</p><details class="card" open><summary>Capturar produto Magalu</summary>'+offer+'</details><details class="card"><summary>Vincular link comissionado oficial</summary>'+links+'</details>'+intake+batch+'<p>Para aprovar a oportunidade, use o radar: promoção explícita, comparação ou histórico. Não basta preço normal.</p>',{admin:true});
}
