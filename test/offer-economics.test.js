import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateEconomics,catalogSignal,economyLine,economyCurrent} from '../src/offer-economics.js';
import {normalizeLomadee} from '../src/providers.js';
import {analyze} from '../src/intelligence.js';
const now=new Date('2026-12-17T17:00:00Z'),o={id:'o',listing_id:'l',evidence_kind:'manual_authorized',price_cents:8000,list_price_cents:12000,available:1,observed_at:now.toISOString(),coupon:'TESTE'};
test('referência do catálogo é somente sinal e nota subjetiva não libera',()=>{
 assert.equal(catalogSignal(o).saving_cents,4000);
 assert.equal(evaluateEconomics(o,null,null,null,now).best,null);
 assert.equal(analyze({...o,benefit_grade:25,benefit_evidence:'nota subjetiva'},[],now).eligible,false);
});
test('histórico comprovado sem notas complementares libera e exige linha de economia',()=>{
 const prior=['2026-12-01','2026-12-08','2026-12-15'].map(d=>({...o,price_cents:10000,observed_at:d+'T12:00:00Z'}));
 const a=analyze(o,prior,now);assert.equal(a.eligible,true);assert.equal(a.economics.best.kind,'history');assert.equal(a.economics.best.saving_cents,2000);
 assert.equal(economyCurrent(economyLine(a),a),true);assert.equal(economyCurrent('Oferta',a),false);
});
test('cupom exige valor final, referência e validade; empate ou menor preço externo não justifica comparação',()=>{
 const v={observation_id:'o',kind:'coupon',reference_cents:10000,effective_cents:8000,verified_at:now.toISOString(),valid_until:'2026-12-17T18:00:00Z',conditions:'Mesmo produto, cupom aplicado'};
 assert.equal(evaluateEconomics(o,null,null,v,now).best.kind,'coupon');
 for(const invalid of [{...v,effective_cents:8100},{...v,valid_until:now.toISOString()},{...v,observation_id:'other'}])assert.equal(evaluateEconomics(o,null,null,invalid,now).best,null);
 assert.equal(evaluateEconomics({...o,coupon:''},null,null,v,now).best,null);
 assert.equal(evaluateEconomics(o,null,{offers:[{id:'other',price_cents:8000},{id:'high',price_cents:16000}]},null,now).best,null);
 assert.equal(evaluateEconomics(o,null,{offers:[{id:'other',price_cents:7900}]},v,now).reason,'cheaper_equivalent');
});
test('Lomadee prioriza sinal na última posição sem promover a oferta',()=>{
 const data=Array.from({length:50},(_,i)=>({id:'p'+i,organizationId:'org',name:'Panela',available:true,options:[{id:'v',available:true,seller:'Loja',pricing:[{price:80,listPrice:i===49?160:80}]}]}));
 const got=normalizeLomadee({data},now,new Map([['org','brl']]));
 assert.equal(got.length,20);assert.equal(got[0].external_id,'org:p49');assert.equal(got[0].list_price_cents,16000);
 assert.equal(analyze({...got[0],evidence_kind:'manual_authorized',available:1},[],now).eligible,false);
});
