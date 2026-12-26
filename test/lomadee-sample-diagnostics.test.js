import test from 'node:test';
import assert from 'node:assert/strict';
import {diagnoseVariant} from '../scripts/lomadee-sample-diagnostics.mjs';
const p={id:'p',organizationId:'org',name:'Panela de pressão 3L',available:true};
const o={id:'v',seller:'Loja',available:true,categories:[],pricing:[{price:421.04}]};
const now=new Date('2026-12-17T15:00:00Z');
test('diagnóstico separa disponibilidade, categoria e unidade sem presumir preço',()=>{
 assert.equal(diagnoseVariant(p,{...o,available:false},'brl',now).reason,'availability_unconfirmed');
 assert.equal(diagnoseVariant({...p,name:'Cupom de desconto'},o,'brl',now).reason,'unclassified_or_nonphysical');
 assert.equal(diagnoseVariant(p,o,undefined,now).reason,'unit_unconfirmed');
 assert.equal(diagnoseVariant(p,{...o,pricing:[]},'brl',now).reason,'invalid_catalog_fields');
 assert.equal(diagnoseVariant(p,{...o,pricing:[{price:0}]},'brl',now).reason,'invalid_price');
});
test('normaliza BRL apenas com unidade confirmada e rejeita centavos fracionários',()=>{
 const r=diagnoseVariant(p,o,'brl',now);
 assert.equal(r.reason,'normalized');
 assert.equal(r.row.price_cents,42104);
 assert.equal(r.row.category_source,'title_rule');
 assert.equal(diagnoseVariant(p,o,'cents',now).reason,'normalization_rejected');
});
