import {lomadeeOrganizations,directBrand} from './lomadee-scope.js';
import {verifiedHostUrl} from './providers.js';
import {escapeHtml as e,inWindow,textField,integer} from './domain.js';
import {page} from './views.js';
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
// Campaigns are a source of explicit promotional leads, not proof of final product price.
export function campaignCandidates(body,org,channel,now=new Date()){
 if(!Array.isArray(body?.data)||body.data.length>20)throw Error('Resposta inválida da campanha');
 const result=[],seen=new Set();
 for(const c of body.data){
  if(!c||c.organizationId!==org||c.status!=='onTime'||!['Offer','GenericCoupon','PersonalCoupon'].includes(c.type)||typeof c.id!=='string'||!c.id||seen.has(c.id))continue;
  const start=Date.parse(c.period?.startAt),end=Date.parse(c.period?.endAt);
  if(!Number.isFinite(start)||!Number.isFinite(end)||start>now.getTime()||end<=now.getTime())continue;
  seen.add(c.id);
  // No personal coupons, channel identities or campaign payloads are persisted or logged.
  const matches=Array.isArray(c.channels)?c.channels.filter(x=>x?.availableChannel?.id===channel):[];
  const urls=matches.length===1&&Array.isArray(matches[0].shortUrls)?matches[0].shortUrls:[];
  const href=urls.length===1?verifiedHostUrl(urls[0],'lmdee.link'):null;
  let destination=null;try{const u=new URL(c.url);if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&!u.search&&u.pathname!=='/'&&!directBrand(u.hostname))destination=u.href;}catch{}
  result.push({id:c.id.slice(0,100),name:String(c.name||'Campanha').slice(0,180),type:c.type,offerType:c.offerType==='Spreadsheet'?'Spreadsheet':c.offerType==='Url'?'Url':null,expires:new Date(end).toISOString(),destination,href,needsProductValidation:true});
 }
 return result;
}
export async function readLomadeeCampaigns(env,f,now=new Date(),fetcher=fetch){
 if(env.APP_ENV!=='production'||env.COMMERCIAL_ENABLED!=='true'||env.LOMADEE_CAMPAIGNS_ENABLED!=='true'||!env.LOMADEE_API_KEY)throw Error('Integração desativada');
 const db=env.DB,p=await first(db,"SELECT * FROM provider_policies WHERE provider='lomadee'");
 if(!p?.catalog||!p?.verified_at||!p?.evidence)throw Error('Confirme permissão de catálogo e campanhas');
 if(!inWindow(await first(db,'SELECT * FROM settings WHERE id=1'),now))throw Error('Fora da janela operacional');
 const org=textField(f.get('organization'),1,100,'Marca'),pageNo=integer(f.get('page')||'1',1,100,'Página');
 if(!lomadeeOrganizations(env).has(org)||!env.LOMADEE_CHANNEL_ID)throw Error('Confirme marca vinculada e canal');
 const u=new URL('https://api.lomadee.com.br/affiliate/campaigns');
 for(const [k,v] of Object.entries({organizationId:org,status:'onTime',types:'Offer,GenericCoupon,PersonalCoupon',limit:'10',page:String(pageNo)}))u.searchParams.set(k,v);
 const r=await fetcher(u.href,{headers:{'x-api-key':env.LOMADEE_API_KEY,accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!r.ok){await r.body?.cancel();throw Error('Falha Lomadee HTTP '+r.status);}
 const reader=r.body?.getReader();if(!reader)throw Error('Resposta inválida');let size=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>512000){await reader.cancel();throw Error('Limite de resposta');}chunks.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let i=0;for(const c of chunks){bytes.set(c,i);i+=c.length;}
 const b=JSON.parse(new TextDecoder().decode(bytes));
 return campaignCandidates(b,org,env.LOMADEE_CHANNEL_ID,now);
}
export async function lomadeeCampaignBrands(db){return all(db,"SELECT name,organization_id FROM lomadee_brands WHERE channel_matched=1 ORDER BY name");}
export function campaignPage(rows){
 return page('Campanhas Lomadee','<h1>Campanhas vigentes — oportunidades para conferir</h1><p>Consulta somente leitura; nenhuma publicação ou importação. Campanha não comprova preço final nem estoque.</p>'+rows.map(r=>'<article class="card"><h3>'+e(r.name)+'</h3><p>'+e(r.type)+' · '+e(r.offerType||'')+' · até '+e(r.expires)+'</p>'+(r.destination?'<p><a href="'+e(r.destination)+'" rel="noreferrer">Destino informado pela campanha</a></p>':'')+'<p>'+(r.href?'Existe link para o canal vinculado, sujeito a conferência.':'Link próprio ainda precisa de geração ou conferência.')+'</p><p>Validar produto e condição antes de anunciar.</p></article>').join('')+(rows.length?'':'<p>Nenhuma campanha vigente retornada.</p>')+'<a href="/admin/lomadee">Voltar</a>',{admin:true});
}
