import {canonicalOrigin,privacyConfig,launchReady} from './launch.js';
import {page} from './views.js';
import {loginConfigured} from './auth.js';
import {siteSettings,publicEnvironment,siteForm} from './site-settings.js';
import {escapeHtml as e,publicEligible} from './domain.js';
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
export async function setupData(env){
 const site=await siteSettings(env);env=await publicEnvironment(env);
 const db=env.DB;
 const [s,groups,policies,devices]=await Promise.all([first(db,'SELECT * FROM settings WHERE id=1'),all(db,'SELECT * FROM communities'),all(db,'SELECT * FROM provider_policies ORDER BY provider'),all(db,"SELECT state,last_seen FROM devices WHERE state IN('active','paused')")]);
 const linked=groups.filter(publicEligible).length;
 const checks=[
 ['Banco de dados','Configurações e migrations acessíveis',Boolean(s),'/admin'],
 ['Acesso administrativo','Login simples: usuário admin e senha protegida na Cloudflare',env.AUTH_MODE==='access'?Boolean(env.ACCESS_AUD&&env.ADMIN_EMAILS):loginConfigured(env),null],
 ['Origem pública','Definir PUBLIC_ORIGIN HTTPS (workers.dev ou domínio próprio)',Boolean(canonicalOrigin(env.PUBLIC_ORIGIN)),null],
 ['Privacidade','Definir controlador e contato; revisar aviso antes da abertura',Boolean(privacyConfig(env)),'/privacidade'],
 ['Comunidades','Pelo menos um grupo próprio com convite confirmado e dois admins',linked>0,'/admin#comunidades'],
 ['Programação','Definir dias, janela e orçamento e habilitar a programação quando autorizado',Boolean(s?.enabled),'/admin#config'],
 ['Limite de analytics','Binding configurado; não confirma proteção total contra abuso',Boolean(env.ANALYTICS_LIMIT),null],
 ['Lomadee','Credencial, flags e política de catálogo/histórico registradas; acesso real a validar',Boolean(env.LOMADEE_API_KEY&&env.LOMADEE_ENABLED==='true'&&env.LOMADEE_NEW_ONLY==='true'&&policies.some(p=>p.provider==='lomadee'&&p.catalog&&p.history_allowed&&p.retention_days&&p.verified_at)),'/admin/integrations'],
 ['Lomadee links e pedidos','Escopos shortener:write, channels:read e orders:read, flags independentes; teste real pendente',Boolean(env.LOMADEE_API_KEY&&env.LOMADEE_LINKS_ENABLED==='true'&&env.LOMADEE_ORDERS_ENABLED==='true'&&env.LOMADEE_CHANNEL_ID&&env.LOMADEE_DESTINATION_HOSTS&&policies.some(p=>p.provider==='lomadee'&&p.links&&p.reports&&p.channel_allowed&&p.verified_at)),'/admin/lomadee'],
 ['IA','Binding, modelo, reserva e permissão por provedor; custo real a validar',Boolean(env.AI&&env.AI_MODEL&&env.AI_ENABLED==='true'&&Number(env.AI_RESERVE_CENTS)>0&&policies.some(p=>p.ai_allowed&&p.verified_at)),'/admin/commercial'],
 ['Desktop Agent','Dispositivo ativo registrado; transporte atual é apenas simulação',devices.some(d=>d.state==='active'&&d.last_seen),'/admin/devices'],
 ['Transporte comercial real','Não implementado. Não há autorização comprovada de modalidade nem teste real',false,'/admin/queue']
 ];
 return {site,checks,linked,policies:policies.map(p=>({provider:p.provider,verified:Boolean(p.verified_at&&p.evidence),catalog:Boolean(p.catalog),links:Boolean(p.links),reports:Boolean(p.reports),history:Boolean(p.history_allowed),channel:Boolean(p.channel_allowed)})),published:launchReady(env)};
}
export function setupPage(d,origin=''){
 const cards=d.checks.map(([title,description,ok,href])=>'<article class="card"><div class="row"><h3>'+e(title)+'</h3><span class="pill">'+(ok?'Registrado':'Pendente')+'</span></div><p class="muted">'+e(description)+'</p>'+(href?'<a href="'+e(href)+'">Abrir configuração →</a>':'<p class="fine">Configuração protegida na Cloudflare; não inserir segredos no painel.</p>')+'</article>').join('');
 const providers=d.policies.map(p=>'<article class="card"><h3>'+e(p.provider)+'</h3><p>'+e(p.verified?'Política registrada':'Sem política registrada')+'</p><p class="fine">'+['catalog','links','reports','history','channel'].map(k=>e(({catalog:'Catálogo',links:'Links',reports:'Relatórios',history:'Histórico',channel:'Canal'})[k])+': '+(p[k]?'registrado':'pendente')).join(' · ')+'</p></article>').join('');
 return page('Configuração inicial — MaisBarato IA','<p><a href="/admin">← Painel</a></p><h1>Configuração inicial</h1><p class="notice">Estado da configuração: '+(d.published?'landing liberada':'landing fechada')+'. Registrar um item não significa que a integração real foi testada. Nenhum valor de credencial é exibido.</p>'+siteForm(d.site,origin)+'<details class="card"><summary>Configurações complementares ('+d.checks.filter(x=>x[2]).length+'/'+d.checks.length+' registradas)</summary><div class="grid">'+cards+'</div></details><h2>Programas de afiliação</h2><div class="grid">'+providers+'</div><p><a href="/admin/commercial">Registrar permissões →</a></p>',{admin:true});
}
