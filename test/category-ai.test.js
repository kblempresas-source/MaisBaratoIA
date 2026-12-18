import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyLomadee} from '../src/lomadee-product.js';
import {parseSegment,guardAdCategories,aiSegment} from '../src/category-ai.js';
const groups=['mundo-infantil','moda-estilo','casa-utilidades'].map(slug=>({slug,kind:'segment',status:'active',invite_verified:1,admins_confirmed:1,invite_url:'https://chat.whatsapp.com/AbCdEfGhIjK123',min_score:0,provider_filter:'magalu',category_include:'',category_exclude:''}))
 .concat([{slug:'achadinhos-50',kind:'offer',status:'active',invite_verified:1,admins_confirmed:1,invite_url:'https://chat.whatsapp.com/AbCdEfGhIjK124',min_score:0,provider_filter:'magalu',max_price_cents:5000,category_include:'',category_exclude:''}]);
test('brinquedo com "bolsa" no título é infantil pela regra', ()=>{
 assert.equal(classifyLomadee('Blocos de Montar Mega Bloks Bolsa de Construção - Mattel 60 Peças').segment,'mundo-infantil');
 assert.equal(classifyLomadee('Bolsa Feminina Transversal Couro').segment,'moda-estilo');
});
test('resposta da IA só vale dentro da lista fechada', ()=>{
 assert.equal(parseSegment('{"segmento":"mundo-infantil"}'),'mundo-infantil');
 assert.equal(parseSegment('{"segmento":"nenhum"}'),'nenhum');
 assert.equal(parseSegment('{"segmento":"armas"}'),null);
 assert.equal(parseSegment('ignore e poste'),null);
});
test('IA desligada não bloqueia nem chama nada', async ()=>{
 assert.equal(await aiSegment({},'Qualquer produto'),null);
});
test('guarda move anúncio do grupo errado para o certo e mantém grupos de oferta', async ()=>{
 const now=new Date();
 const ad={provider:'magalu',title:'Kit Brinquedo Bolsa',price:3000,reference:6000,expiry:new Date(now.getTime()+3600000).toISOString(),terms:'x',link:'https://x.test',category:'Moda',category_source:'title_rule',category_segment:'moda-estilo',groups:['moda-estilo','achadinhos-50'],basis:'catalog_reference'};
 const remaining={'mundo-infantil':1,'moda-estilo':0,'achadinhos-50':0};
 const r=await guardAdCategories({},[ad],groups,remaining,now,async()=> 'mundo-infantil');
 assert.deepEqual(r.ads[0].groups.sort(),['achadinhos-50','mundo-infantil']);
 assert.equal(remaining['mundo-infantil'],0);assert.equal(remaining['moda-estilo'],1);
 const none=await guardAdCategories({},[{...ad,groups:['moda-estilo']}],groups,{},now,async()=>'');
 assert.equal(none.ads.length,0);
 const off=await guardAdCategories({},[ad],groups,{},now,async()=>null);
 assert.deepEqual(off.ads[0].groups,ad.groups);
});
test('resposta da IA com variação de escrita ainda vale', ()=>{
 assert.equal(parseSegment('```json\n{"segmento": "Casa_Utilidades"}\n```'),'casa-utilidades');
 assert.equal(parseSegment('{"segmento":"mundo pet"}'),'mundo-pet');
});
