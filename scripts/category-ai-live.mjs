// Read-only: logs in and asks production's category AI about sample titles. Sends nothing.
import assert from 'node:assert/strict';
const e=process.env,origin='https://maisbarato-ia.kbl-empresas.workers.dev';
const call=(p,o={})=>fetch(origin+p,{...o,redirect:'manual',signal:AbortSignal.timeout(30000)});
console.log('HEALTH '+JSON.stringify(await (await call('/health')).json()));
const login=await call('/admin/login',{method:'POST',headers:{origin,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({username:'admin',password:e.ADMIN_PASSWORD})});assert.equal(login.status,303,'Login falhou');
const cookie=login.headers.get('set-cookie')?.split(';')[0];
const titles=['Blocos de Montar Mega Bloks Bolsa de Construção - Mattel 60 Peças','Porta Perfume com Boneca Fairy Garden - Fun Divirta-se','Chaveiro Pelúcia Capivara com Fone Vermelho - BBR Toys','Bolsa Feminina Transversal Couro Sintético','Escorredor de Louças Brinox Suprema 16 Pratos em Aço Inox','Tênis Infantil Menino Velcro','Tapete Higiênico para Cães 30 unidades','Camiseta Básica Masculina Algodão','Mochila Escolar Infantil Rodinhas Frozen','Funko Pop Harry Potter','Faca para Açougue Brinox Precision 12 pol','Kit 3 Bermudas Masculinas Tactel','Garrafa Térmica Inox 1L','Pneu Aro 14 Pirelli'];
try{for(const t of titles){const r=await call('/admin/category-ai-check?t='+encodeURIComponent(t),{headers:{cookie}});console.log('IA '+r.status+' '+await r.text());}}
finally{await call('/admin/logout',{method:'POST',headers:{origin,cookie,'content-type':'application/x-www-form-urlencoded'},body:''});}
// run 2026-12-18T18:35:32
