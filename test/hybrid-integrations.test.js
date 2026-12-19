import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {assistedOffer,hybridData,integrationMethods,resolveLomadeeRegistry} from '../src/hybrid-integrations.js';
const base={provider:'mercado-livre',attested:'on',available:'on',source_url:'https://www.mercadolivre.com.br/produto/p/MLB123',price_brl:'99,90',condition:'new',external_id:'MLB123',variant:'azul',title:'Produto teste',category:'Casa',merchant:'Loja'};
const input=patch=>new URLSearchParams({...base,...patch});
test('captura assistida sem API converte reais explicitamente e registra origem',()=>{
 const o=assistedOffer(input({}),new Date('2026-12-17T15:00:00Z'));
 assert.equal(o.price_cents,9990);assert.match(o.source_ref,/^portal_assistido: https:/);
 assert.equal(o.available,true);assert.equal(o.provider,'mercado-livre');assert.equal(o.rating,undefined);
});
test('captura rejeita ausência de confirmação, moeda ambígua e URL com credencial ou parâmetro',()=>{
 for(const patch of [{attested:''},{available:''},{price_brl:'1.234,56'},{price_brl:'0'},{source_url:'https://user:pass@example.test/p'},{source_url:'https://example.test/p?token=x'},{provider:'outro'}])assert.throws(()=>assistedOffer(input(patch)));
});
test('cadastro das 12 marcas é idempotente e não autoriza coleta comercial',async()=>{
 const db=new DatabaseSync(':memory:');const sql=readFileSync(new URL('../migrations/0018_hybrid_integrations.sql',import.meta.url),'utf8');
 db.exec(sql);db.exec(sql);
 const DB={prepare:s=>({bind:()=>({all:async()=>({results:db.prepare(s).all()})})})};
 const d=await hybridData({DB});assert.equal(d.brands.length,12);assert.equal(d.brands.filter(x=>x.sampleUnit==='brl').length,3);
 assert.equal(d.brands.filter(x=>x.scopeApproved||x.channelMatched||x.unitConfigured).length,0);
 assert.equal(integrationMethods().length,7);db.close();
});

test('cadastro vinculado configura 12 IDs e três unidades sem ligar flags',async()=>{
 const rows=Array.from({length:12},(_,i)=>({organization_id:'org-'+i,channel_id:'channel-test',sample_unit:i<3?'brl':null}));
 const env={DB:{prepare:()=>({bind:()=>({all:async()=>({results:rows})})})},COMMERCIAL_ENABLED:'false'};
 const r=await resolveLomadeeRegistry(env);assert.equal(r.LOMADEE_APPROVED_ORGANIZATIONS.split(',').length,12);assert.equal(Object.keys(JSON.parse(r.LOMADEE_PRICE_UNITS)).length,3);assert.equal(r.LOMADEE_CHANNEL_ID,'channel-test');assert.equal(r.COMMERCIAL_ENABLED,'false');assert.equal(r.LOMADEE_ENABLED,undefined);
 const override=await resolveLomadeeRegistry({...env,LOMADEE_APPROVED_ORGANIZATIONS:'org-0'});assert.deepEqual(JSON.parse(override.LOMADEE_PRICE_UNITS),{'org-0':'brl'});
 rows[11].channel_id='different';assert.equal(await resolveLomadeeRegistry(env),env);
});
test('captura de portal classifica produto reconhecível sem categoria e exige evidência para nota',()=>{
 const o=assistedOffer(input({title:'Panela de pressão 3L',category:'',benefit_grade:'20',benefit_evidence:'Comparação comprovada de mesma variante'}));assert.equal(o.category,'Casa');assert.equal(o.category_segment,'casa-utilidades');assert.equal(o.benefit_grade,20);
 assert.throws(()=>assistedOffer(input({benefit_grade:'20',benefit_evidence:''})));
});
