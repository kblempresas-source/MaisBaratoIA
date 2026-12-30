import assert from 'node:assert/strict';
import {appendFileSync} from 'node:fs';
const origin=process.env.MB_DEPLOY_ORIGIN;
assert.match(origin||'',/^https:\/\/maisbarato-ia\.[a-z0-9-]+\.workers\.dev$/);
const call=(path,opts={})=>fetch(origin+path,{...opts,redirect:'manual',signal:AbortSignal.timeout(15000)});
let health;
for(let n=0;n<8;n++){
 try{const r=await call('/health');if(r.ok){health=await r.json();if(health.ok&&health.version==='0.49.2'&&health.magaluResearch===true)break;}}catch{}
 await new Promise(r=>setTimeout(r,3000));
}
assert.ok(health?.ok,'Health check falhou');assert.equal(health.version,'0.49.2');assert.equal(health.categoryAI,true,'Binding Workers AI ausente no Worker');assert.equal(health.magaluResearch,true,'Flag Magalu ausente no Worker');
// Health version alone cannot distinguish successive visual hotfixes.
const scrollHint=/<div class="scroll-hint"><span>Deslize para ver mais<\/span>/;
let landing,html='';
for(let n=0;n<15;n++){
 try{
  landing=await call('/',{headers:{'cache-control':'no-cache'}});
  html=await landing.text();
  if(landing.status===200&&scrollHint.test(html))break;
 }catch{}
 if(n<14)await new Promise(r=>setTimeout(r,3000));
}
assert.equal(landing?.status,200,'Landing indisponível');
assert.ok(scrollHint.test(html),'Balão de rolagem não encontrado na landing após publicação');
assert.doesNotMatch(html,/class="offer-scene"|Oferta fictícia|<div class="tech-strip">|<section class="tech-hero">|Seu próximo achado|Escolha sua comunidade ideal|Busque uma categoria|<form class="search"/);assert.match(html,/id="comunidades"/);assert.match(html,/id="como-funciona"/);assert.doesNotMatch(html,/<div class="tech-eyebrow">|<div class="tech-trust">/);assert.match(landing.headers.get('content-security-policy'),/images\.pexels\.com/);
const gate=await call('/admin');assert.equal(gate.status,303);assert.equal(gate.headers.get('location'),'/admin/login');
const signed=await call('/admin/login',{method:'POST',headers:{origin,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({username:'admin',password:process.env.ADMIN_PASSWORD})});
assert.equal(signed.status,303,'Login remoto falhou');const cookie=signed.headers.get('set-cookie')?.split(';')[0];assert.ok(cookie,'Sessão ausente');
const admin=await call('/admin',{headers:{cookie}});assert.equal(admin.status,200);const adminHtml=await admin.text();assert.match(adminHtml,/Fé &amp; Espiritualidade/);assert.match(adminHtml,/Cursos &amp; Produtos Digitais/);assert.match(adminHtml,/Hotmart/);
assert.equal((await call('/admin/setup',{headers:{cookie}})).status,200);
assert.equal((await call('/admin/assisted',{headers:{cookie}})).status,200);
const radar=await call('/admin/radar',{headers:{cookie}});assert.equal(radar.status,200);assert.match(await radar.text(),/Economia comprovada/);
const magalu=await call('/admin/magalu',{headers:{cookie}});assert.equal(magalu.status,200);const magaluHtml=await magalu.text();assert.match(magaluHtml,/magazinein_1589922/);assert.match(magaluHtml,/Listas oficiais e geração em lote/);assert.match(magaluHtml,/Importar seleção promocional em lote/);
const hotmart=await call('/admin/hotmart',{headers:{cookie}});assert.equal(hotmart.status,200);assert.match(await hotmart.text(),/Hotmart — produtos digitais/);
const lom=await call('/admin/lomadee',{headers:{cookie}});assert.equal(lom.status,200);assert.match(await lom.text(),/Consultar ofertas e cupons oficiais/);
const pr=await call('/admin/priority',{headers:{cookie}});assert.equal(pr.status,200);assert.match(await pr.text(),/Abastecimento diário dos grupos/);
const desk=await call('/admin/daily-desk',{headers:{cookie}});assert.equal(desk.status,200);const deskHtml=await desk.text();assert.match(deskHtml,/Preparar ofertas em lote/);assert.match(deskHtml,/Anúncios preparados automaticamente/);assert.ok(/Magalu: pesquisa web ou fonte autorizada configurada/.test(deskHtml),'Flag Magalu ausente no painel');
const meli=await call('/admin/mercado-livre',{headers:{cookie}});assert.equal(meli.status,200);assert.match(await meli.text(),/Capturar produto elegível/);
const integrations=await call('/admin/integrations',{headers:{cookie}});assert.equal(integrations.status,200);assert.match(await integrations.text(),/Marcas Lomadee \(12\)/);
const out=await call('/admin/logout',{method:'POST',headers:{origin,cookie,'content-type':'application/x-www-form-urlencoded'},body:''});assert.equal(out.status,303);
assert.equal((await call('/admin',{headers:{cookie}})).status,303);
console.log('Publicação verificada: '+origin+' | versão '+health.version);
appendFileSync(process.env.GITHUB_STEP_SUMMARY,'## MaisBarato IA publicado\n\n- Site: '+origin+'\n- Painel: '+origin+'/admin\n- Versão: '+health.version+'\n- Login remoto: aprovado\n- Dados e configurações existentes preservados; pesquisa Magalu habilitada, envio desativado.\n');
