import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {assistedOffer,hybridData,integrationMethods} from '../src/hybrid-integrations.js';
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
 assert.equal(integrationMethods().length,5);db.close();
});
