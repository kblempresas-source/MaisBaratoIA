import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {shopeeSignature,shopeeCandidates,huntShopee,shopeeConfig,affiliateLink,productUrl,shopeeCents,API} from '../src/shopee.js';
import {autoAdCycle,autoAdRows,autoAdPanel} from '../src/auto-ad-store.js';
function fixture(){
 const sqlite=new DatabaseSync(':memory:');
 for(const file of readdirSync(new URL('../migrations/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8'));
 const prepare=sql=>({bind(...args){return {first:async()=>sqlite.prepare(sql).get(...args)??null,all:async()=>({results:sqlite.prepare(sql).all(...args)}),run:async()=>({meta:{changes:sqlite.prepare(sql).run(...args).changes}})};}});
 const DB={prepare,async batch(stmts){sqlite.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());sqlite.exec('COMMIT');return out;}catch(e){sqlite.exec('ROLLBACK');throw e;}}};
 return {sqlite,env:{DB,APP_ENV:'production',AUTO_HUNT_ENABLED:'true',SHOPEE_APP_ID:'18123456789',SHOPEE_APP_SECRET:'fixture-secret-value'}};
}
const now=new Date('2026-12-18T14:00:00Z');
const item=(over={})=>({itemId:22345678901,shopId:123456789,productName:'Kit 3 Panelas Antiaderente Cozinha',priceMin:'59.9',priceMax:'59.9',priceDiscountRate:50,sales:1200,ratingStar:'4.8',commissionRate:'0.08',productLink:'https://shopee.com.br/product/123456789/22345678901',offerLink:'https://s.shopee.com.br/offerFixture',periodEndTime:0,...over});
const body=nodes=>({data:{productOfferV2:{nodes,pageInfo:{page:1,limit:50,hasNextPage:false}}}});
function activate(f,slugs,filter=''){f.sqlite.prepare(`UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url='https://chat.whatsapp.com/fixture-only-1234',min_score=75,provider_filter=? WHERE slug IN (${slugs.map(()=>'?').join(',')})`).run(filter,...slugs);return f.sqlite.prepare("SELECT * FROM communities WHERE status='active'").all();}
function shopeeServer(nodes,{shortLink='https://s.shopee.com.br/minhaLoja1'}={}){
 const calls=[];
 const fetcher=async(url,opts)=>{
  assert.equal(url,API);assert.equal(opts.method,'POST');
  const m=opts.headers.authorization.match(/^SHA256 Credential=(\d+), Timestamp=(\d+), Signature=([0-9a-f]{64})$/);assert.ok(m,'cabeçalho de assinatura');
  assert.equal(m[3],createHash('sha256').update(m[1]+m[2]+opts.body+'fixture-secret-value').digest('hex'));
  assert.equal(m[2],String(Math.floor(now.getTime()/1000)));
  const q=JSON.parse(opts.body).query;calls.push(q);
  if(q.startsWith('mutation'))return shortLink?Response.json({data:{generateShortLink:{shortLink}}}):Response.json({errors:[{message:'x',extensions:{code:11001}}]});
  return Response.json(body(nodes));
 };
 return {fetcher,calls};
}

test('Shopee: assinatura SHA256 de AppId + Timestamp + corpo + Secret',async()=>{
 assert.equal(await shopeeSignature('123','1577836800','{"query":"{x}"}','s3cr3t'),createHash('sha256').update('1231577836800{"query":"{x}"}s3cr3t').digest('hex'));
});
test('Shopee: só ativa com app ID e secret válidos, e pode ser desligada',()=>{
 assert.ok(shopeeConfig(fixture().env));
 assert.equal(shopeeConfig({SHOPEE_APP_ID:'18123456789'}),null);
 assert.equal(shopeeConfig({SHOPEE_APP_ID:'abc',SHOPEE_APP_SECRET:'fixture-secret-value'}),null);
 assert.equal(shopeeConfig({...fixture().env,SHOPEE_ENABLED:'false'}),null);
});
test('Shopee: preço único, desconto real, vendas, nota, comissão e grupo classificado',()=>{
 const rows=shopeeCandidates(body([item(),item(),
  item({itemId:3,productLink:'https://shopee.com.br/product/123456789/3',priceMax:'89.9'}),
  item({itemId:4,productLink:'https://shopee.com.br/product/123456789/4',priceDiscountRate:10}),
  item({itemId:5,productLink:'https://shopee.com.br/product/123456789/5',sales:3}),
  item({itemId:6,productLink:'https://shopee.com.br/product/123456789/6',ratingStar:'3.9'}),
  item({itemId:7,productLink:'https://shopee.com.br/product/123456789/7',commissionRate:'0'}),
  item({itemId:8,productLink:'https://evil.example/product/123456789/8'}),
  item({itemId:9,productLink:'https://shopee.com.br/product/123456789/9',priceMin:'9.9',priceMax:'9.9'}),
  item({itemId:10,productLink:'https://shopee.com.br/product/123456789/10',periodEndTime:Math.floor(now.getTime()/1000)+600}),
  item({itemId:11,productLink:'https://shopee.com.br/Panela-i.123456789.11',productName:'Curso online de culinária'})]),now);
 assert.equal(rows.length,1);assert.equal(rows.stats.variants,1);
 assert.equal(rows[0].price,5990);assert.equal(rows[0].reference,11980);assert.equal(rows[0].category_segment,'casa-utilidades');
 assert.equal(rows[0].url,'https://shopee.com.br/product/123456789/22345678901');
 assert.equal(productUrl('https://shopee.com.br/Kit-Panelas-i.123.456','123','456'),'https://shopee.com.br/product/123/456');
 assert.equal(productUrl('https://shopee.com.br/product/123/456','123','999'),null);
 assert.equal(affiliateLink('https://s.shopee.com.br.evil.test/x'),null);assert.equal(affiliateLink('http://s.shopee.com.br/x'),null);
 assert.equal(shopeeCents('12,50'),null);assert.equal(shopeeCents('12.5'),1250);
});
test('Shopee: garimpo gera link próprio com sub ID, respeita cota e o ciclo grava no painel',async()=>{
 const f=fixture(),groups=activate(f,['casa-utilidades'],'lomadee,magalu,shopee');
 const {fetcher,calls}=shopeeServer([item()]);
 const r=await huntShopee({env:f.env,groups,remaining:{'casa-utilidades':1},now,fetcher});
 assert.equal(r.ads.length,1);assert.deepEqual(r.ads[0].groups,['casa-utilidades']);assert.equal(r.ads[0].link,'https://s.shopee.com.br/minhaLoja1');
 assert.match(calls.at(-1),/generateShortLink\(input:\{originUrl:"https:\/\/shopee\.com\.br\/product\/123456789\/22345678901",subIds:\["maisbaratoia","casautilidades"\]\}\)/);
 assert.match(calls[0],/productOfferV2\(keyword:"[^"]+",sortType:2,page:1,limit:50\)/);
 assert.match(r.ads[0].draft,/De R\$\s119,80 por R\$\s59,90 \(50% OFF\)/);assert.match(r.ads[0].draft,/Publicidade · Link de afiliado\.\nhttps:\/\/s\.shopee\.com\.br\/minhaLoja1$/);
 assert.equal(r.ads[0].offerLink,undefined);
 assert.equal((await huntShopee({env:f.env,groups,remaining:{'casa-utilidades':0},now,fetcher})).stats.state,'quota_full');
 const cycle=await autoAdCycle(f.env,now,fetcher,async()=>{});
 assert.equal(cycle.state,'done');assert.equal(cycle.count,1);assert.equal(cycle.stats.shopee.links,1);
 const rows=await autoAdRows(f.env.DB,now);assert.equal(rows.length,1);assert.equal(rows[0].provider,'shopee');
 const manual=await autoAdCycle(f.env,now,fetcher,async()=>{},false,false,true);assert.equal(manual.count,0);
 assert.match(autoAdPanel(rows,groups,true,false,{shopee:true,aliexpress:false}),/Shopee: ligada/);
});
test('Shopee: sem link curto usa o link de oferta da própria conta',async()=>{
 const f=fixture(),groups=activate(f,['casa-utilidades']);
 const {fetcher}=shopeeServer([item()],{shortLink:null});
 const r=await huntShopee({env:f.env,groups,remaining:{'casa-utilidades':1},now,fetcher});
 assert.equal(r.ads[0].link,'https://s.shopee.com.br/offerFixture');assert.equal(r.stats.fallbackLinks,1);assert.equal(r.stats.errors,1);
});
test('Shopee: sem chaves fica desligada e erro da API não derruba o ciclo',async()=>{
 const off=fixture();delete off.env.SHOPEE_APP_ID;off.env.LOMADEE_API_KEY='';
 assert.equal((await autoAdCycle(off.env,now,async()=>{throw Error('não deveria chamar');},async()=>{})).state,'disabled');
 const f=fixture();activate(f,['casa-utilidades']);let n=0;
 const cycle=await autoAdCycle(f.env,now,async()=>{n++;return Response.json({errors:[{message:'no access',extensions:{code:10035}}]});},async()=>{});
 assert.equal(cycle.state,'done');assert.equal(cycle.count,0);assert.equal(cycle.stats.shopee.errors,1);assert.equal(cycle.stats.shopee.lastError,'shopee_10035');assert.equal(n,1);
});
