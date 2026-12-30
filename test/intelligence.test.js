import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze,matchCommunities,draftText,observationInput} from '../src/intelligence.js';
const now=new Date('2026-12-16T13:00:00Z');
const current={listing_id:'a',provider:'shopee',category:'Casa',title:'Produto teste',observed_at:'2026-12-16T12:00:00.000Z',price_cents:7500,shipping_cents:500,available:1,evidence_kind:'simulation',rating:5,review_count:1000,seller_rating:5,benefit_grade:25,feature_grade:10,coupon:'',expires_at:null,facts:'Material comprovado',caveats:'Não serve para uso externo'};
const prior=['2026-12-01','2026-12-08','2026-12-15'].map(d=>({...current,observed_at:d+'T12:00:00.000Z',price_cents:10500}));
test('histórico compara preço do produto sem frete e separa variantes, fontes e amostras repetidas',()=>{
 const a=analyze(current,[...prior,{...prior[0],listing_id:'b',price_cents:1},{...prior[0],evidence_kind:'manual_authorized',price_cents:1},prior[0]],now);
 assert.equal(a.history.days,3);assert.equal(a.history.median_cents,10500);assert.equal(a.history.historical_low,true);assert.equal(a.score,100);assert.equal(a.confidence,100);assert.equal(a.simulation,true);assert.match(draftText(current,a),/Atenção: Não serve/);
});
test('frete desconhecido não desqualifica; histórico insuficiente e ofertas vencidas não inventam economia',()=>{
 const a=analyze({...current,shipping_cents:null},prior,now);assert.deepEqual(a,analyze(current,prior,now));assert.equal(a.eligible,true);assert.match(draftText(current,a),/abaixo da mediana/);assert.match(draftText(current,a),/Frete calculado pela loja conforme seu CEP/);assert.doesNotMatch(draftText(current,a),/Podemos receber comissão/);
 assert.equal(analyze(current,[prior[0],prior[0],prior[0]],now).history,null);
 assert.equal(analyze({...current,expires_at:'2026-12-16T12:30:00Z'},prior,now).eligible,false);
 assert.equal(analyze(current,prior,new Date('2026-12-17T13:00:00Z')).eligible,false);
});
test('segmentação exige taxonomia, evidência, preço, provedor e janela',()=>{
 const a=analyze(current,prior,now),global={enabled:1,days_mask:127,start_minute:420,end_minute:1320};
 const base={status:'active',invite_verified:1,admins_confirmed:1,invite_url:'https://chat.whatsapp.com/abcdefghijk123',kind:'segment',min_score:90,category_include:'Casa',provider_filter:'shopee'};
 const groups=[{...base,slug:'casa'},{...base,slug:'vazio',category_include:''},{...base,slug:'cupom',requires_coupon:1},{...base,slug:'caro',max_price_cents:5000},{...base,slug:'outro',provider_filter:'amazon'}];
 assert.deepEqual(matchCommunities(current,a,groups,global,now),['casa']);
 assert.deepEqual(matchCommunities(current,a,groups,{...global,enabled:0},now),[]);
});
test('origem e notas editoriais sem evidência rejeitadas',()=>{
 const data={provider:'shopee',external_id:'x',variant:'v1',title:'Produto',category:'Casa',merchant:'Loja',condition:'new',source_ref:'fixture:1',observed_at:'2026-12-16T12:00:00Z',price_cents:'100',shipping_cents:'0',available:'on',evidence_kind:'simulation',benefit_grade:'25'};
 assert.throws(()=>observationInput(new URLSearchParams(data),{now,simulation:true}),/Evidência/);
 assert.throws(()=>observationInput(new URLSearchParams({...data,benefit_evidence:'teste'}),{now,simulation:false}),/Origem/);
});
