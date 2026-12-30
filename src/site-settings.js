import {canonicalOrigin,privacyConfig} from './launch.js';
import {integer,escapeHtml as e} from './domain.js';
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
export async function siteSettings(env){
 const row=await first(env.DB,'SELECT * FROM site_settings WHERE id=1');
 if(row)return {...row,configured:true};
 return {public_origin:canonicalOrigin(env.PUBLIC_ORIGIN)||'',controller_name:env.CONTROLLER_NAME||'',privacy_contact:env.PRIVACY_CONTACT||'',published:+(env.PUBLIC_LAUNCH==='true'),version:0,configured:false};
}
export async function publicEnvironment(env){
 const s=await siteSettings(env);
 if(!s.configured)return env;
 return {...env,PUBLIC_ORIGIN:s.public_origin,CONTROLLER_NAME:s.controller_name,PRIVACY_CONTACT:s.privacy_contact,PUBLIC_LAUNCH:s.published?'true':'false'};
}
export async function saveSiteSettings(env,f,actor){
 const version=integer(f.get('version'),0,2147483647,'Versão');
 const origin=canonicalOrigin(f.get('public_origin')),privacy=privacyConfig({CONTROLLER_NAME:f.get('controller_name'),PRIVACY_CONTACT:f.get('privacy_contact')});
 const published=+(f.get('published')==='on');
 if(!origin||!privacy)throw Error('Endereço ou dados de privacidade inválidos');
 if(published&&env.APP_ENV==='production'){
  const g=await first(env.DB,"SELECT COUNT(*) n FROM communities WHERE status='active' AND invite_verified=1 AND admins_confirmed=1");
  if(!g?.n)throw Error('Configure pelo menos uma comunidade própria antes de publicar.');
 }
 const stmt=version===0?env.DB.prepare('INSERT OR IGNORE INTO site_settings(id,public_origin,controller_name,privacy_contact,published) VALUES(1,?,?,?,?)').bind(origin,privacy.controller,privacy.email,published):env.DB.prepare("UPDATE site_settings SET public_origin=?,controller_name=?,privacy_contact=?,published=?,version=version+1,updated_at=datetime('now') WHERE id=1 AND version=?").bind(origin,privacy.controller,privacy.email,published,version);
 const r=await env.DB.batch([stmt,env.DB.prepare("INSERT INTO audit_log(id,actor,action,entity) SELECT ?,?,'site.settings','1' WHERE changes()=1").bind(crypto.randomUUID(),actor)]);
 return r[0].meta.changes===1;
}
export function siteForm(s,origin){
 const field=(name,label,value,type='text')=>'<label>'+label+'<input type="'+type+'" name="'+name+'" value="'+e(value)+'" required></label>';
 return '<section class="card"><h2>Publicação do site</h2><p class="fine">Configure uma vez. Depois poderá trocar o domínio ou pausar a landing sem novo deploy.</p><form method="post" action="/admin/setup/site"><input type="hidden" name="version" value="'+s.version+'"><div class="fields">'+field('public_origin','Endereço público HTTPS',s.public_origin||canonicalOrigin(origin)||'','url')+field('controller_name','Responsável pelo serviço',s.controller_name)+field('privacy_contact','E-mail de privacidade',s.privacy_contact,'email')+'</div><label><input type="checkbox" name="published" '+(s.published?'checked':'')+'> Liberar comunidades públicas (somente produção)</label><button>Salvar configuração</button></form></section>';
}
