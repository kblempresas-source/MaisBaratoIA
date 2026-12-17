import {escapeHtml as e,textField} from './domain.js';
import {page} from './views.js';
import {assistedOffer} from './hybrid-integrations.js';
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
export function mercadoLivreOffer(f,now=new Date()){
 const form=new URLSearchParams(f);form.set('provider','mercado-livre');
 const source=textField(form.get('source_url'),10,275,'Fonte');
 let u;try{u=new URL(source)}catch{throw Error('URL inválida')}
 if(!['www.mercadolivre.com.br','produto.mercadolivre.com.br'].includes(u.hostname)||!/(?:^|[/-])MLB-?\d+(?:[/-]|$)/i.test(u.pathname))throw Error('URL inválida: use o anúncio individual do Mercado Livre');
 if(form.get('condition')!=='new')throw Error('Condição inválida: selecione produto novo elegível');
 if(form.get('affiliate_eligible')!=='on')throw Error('Confirme elegibilidade no portal de afiliados');
 return assistedOffer(form,now);
}
export async function mercadoLivreData(db){
 const [policy,rows]=await Promise.all([first(db,"SELECT * FROM provider_policies WHERE provider='mercado-livre'"),all(db,`SELECT o.id,l.title,l.variant,o.observed_at,CASE WHEN a.observation_id IS NULL THEN 0 ELSE 1 END linked
 FROM listings l JOIN price_observations o ON o.listing_id=l.id LEFT JOIN affiliate_links a ON a.observation_id=o.id
 WHERE l.provider='mercado-livre' AND o.evidence_kind='manual_authorized' AND o.id=(SELECT p.id FROM price_observations p WHERE p.listing_id=l.id AND p.evidence_kind=o.evidence_kind ORDER BY p.observed_at DESC LIMIT 1) ORDER BY o.observed_at DESC LIMIT 30`)]);
 return {policy,rows};
}
export function mercadoLivrePage(d){
 const p=d.policy||{},ok=Boolean(p.verified_at&&p.evidence);
 const check=(name,ready)=>'<p>'+e(name)+': <strong>'+(ready?'Registrado':'Pendente')+'</strong></p>';
 const field=(name,label,extra='')=>'<label>'+label+'<input name="'+name+'" '+extra+' required></label>';
 const offer='<form method="post" action="/admin/integrations/meli-capture"><div class="fields">'+field('source_url','URL do anúncio individual, sem parâmetros','type="url" maxlength="275"')+field('external_id','Código MLB do produto/anúncio','maxlength="120"')+field('variant','Variante exata','maxlength="120"')+field('title','Título','maxlength="180"')+field('merchant','Vendedor','maxlength="120"')+field('price_brl','Preço em reais','inputmode="decimal"')+'<input type="hidden" name="condition" value="new"><label>Categoria (opcional se reconhecível)<input name="category" maxlength="100"></label><label>Nota de custo-benefício (0–25, opcional)<input type="number" name="benefit_grade" min="0" max="25"></label><label>Evidência da vantagem<textarea name="benefit_evidence" maxlength="400"></textarea></label><label>Características comprovadas<textarea name="facts" maxlength="800"></textarea></label><label>Ressalvas<textarea name="caveats" maxlength="800"></textarea></label></div><label><input type="checkbox" name="available" required> Estoque e preço conferidos agora</label><label><input type="checkbox" name="affiliate_eligible" required> Produto novo elegível no portal de afiliados</label><label><input type="checkbox" name="attested" required> Dados de origem permitida, sem informações pessoais</label><button>Registrar no radar</button></form>';
 const options=d.rows.map(r=>'<option value="'+e(r.id)+'">'+e(r.title+' · '+r.variant+' · '+(r.linked?'link registrado':'sem link'))+'</option>').join('');
 const links=options?'<form method="post" action="/admin/integrations/meli-link"><label>Observação<select name="observation">'+options+'</select></label>'+field('url','Link comissionado original do gerador oficial','type="url" maxlength="1200"')+field('source_ref','Etiqueta usada e referência da conferência','maxlength="300"')+'<label><input type="checkbox" name="attested" required> Conferi o link gerado na minha conta, etiqueta e produto/variante de destino.</label><button>Vincular link</button></form>':'<p>Registre uma oferta real autorizada primeiro.</p>';
 return page('Mercado Livre — MaisBarato IA','<p><a href="/admin/integrations">← Integrações</a> · <a href="/admin/radar">Radar</a></p><h1>Mercado Livre</h1><p class="notice">Integração direta assistida, sem API de afiliados. O login e a geração de links acontecem no portal oficial; não inserir senhas, cookies ou tokens aqui. Nenhum envio é iniciado nesta página.</p><div class="card"><h2>1. Conta, canal e permissões</h2><p><a href="https://www.mercadolivre.com.br/l/afiliados-home" rel="noreferrer">Abrir programa oficial</a> · <a href="https://www.mercadolivre.com.br/l/afiliados-primeiros-passos" rel="noreferrer">Gerar link</a> · <a href="https://www.mercadolivre.com.br/l/afiliados-conheca-seu-publico" rel="noreferrer">Etiquetas e métricas</a></p><p>Etiqueta sugerida: maisbarato-ia (reutilize a existente, se houver). Confira o canal de divulgação e as condições de uso/retencão.</p>'+check('Catálogo e retenção',ok&&p.catalog&&p.history_allowed&&p.retention_days)+check('Links e canal',ok&&p.links&&p.channel_allowed&&p.affiliate_hosts)+check('Relatórios',ok&&p.reports)+'<a href="/admin/commercial">Registrar permissões verificadas →</a></div><details class="card" open><summary>2. Capturar produto elegível</summary>'+offer+'</details><details class="card"><summary>3. Vincular link oficial</summary>'+links+'</details><div class="card"><h2>4. Conferir resultados</h2><p>Observações reais recentes: '+d.rows.length+' · Com link: '+d.rows.filter(r=>r.linked).length+'</p><p>Consulte métricas por etiqueta no portal. Registre apenas comissões comprovadas, sem criar compras de teste artificiais.</p><a href="/admin/commercial">Financeiro e relatórios →</a></div>',{admin:true});
}
