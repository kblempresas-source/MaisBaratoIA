import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHmac} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {signParams,aliexpressCandidates,huntAliexpress,aliexpressConfig,affiliateLink,productUrl,aliCents} from '../src/aliexpress.js';
import {autoAdCycle,autoAdRows} from '../src/auto-ad-store.js';
function fixture(){
 const sqlite=new DatabaseSync(':memory:');
 for(const file of readdirSync(new URL('../migrations/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8'));
 const prepare=sql=>({bind(...args){return {first:async()=>sqlite.prepare(sql).get(...args)??null,all:async()=>({results:sqlite.prepare(sql).all(...args)}),run:async()=>({meta:{changes:sqlite.prepare(sql).run(...args).changes}})};}});
 const DB={prepare,async batch(stmts){sqlite.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());sqlite.exec('COMMIT');return out;}catch(e){sqlite.exec('ROLLBACK');throw e;}}};
 return {sqlite,env:{DB,APP_ENV:'production',AUTO_HUNT_ENABLED:'true',ALIEXPRESS_APP_KEY:'500123',ALIEXPRESS_APP_SECRET:'fixture-secret',ALIEXPRESS_TRACKING_ID:'maisbarato'}};
}
const now=new Date('2026-12-18T14:00:00Z');
const item=(over={})=>({product_id:1005001234567,product_title:'Kit 3 Panelas Antiaderente Cozinha',target_sale_price:'59.90',target_sale_price_currency:'BRL',target_original_price:'119.80',target_original_price_currency:'BRL',promotion_link:'https://s.click.aliexpress.com/e/_fixture',product_detail_url:'https://www.aliexpress.com/item/1005001234567.html',lastest_volume:500,evaluate_rate:'96.5%',first_level_category_name:'Home & Garden',second_level_category_name:'Kitchen',ship_from_country:'BR',...over});
const body=products=>({aliexpress_affiliate_hotproduct_query_response:{resp_result:{resp_code:200,result:{products:{product:products}}}}});
function activate(f,slugs){f.sqlite.prepare(`UPDATE communities SET status='active',invite_verified=1,admins_confirmed=1,invite_url='https://chat.whatsapp.com/fixture-only-1234',min_score=75 WHERE slug IN (${slugs.map(()=>'?').join(',')})`).run(...slugs);return f.sqlite.prepare("SELECT * FROM communities WHERE status='active'").all();}

test('AliExpress: assinatura HMAC-SHA256 igual à de referência',async()=>{
 const p={method:'aliexpress.affiliate.hotproduct.query',app_key:'500123',timestamp:'1',keywords:'casa',sign_method:'sha256'};
 const base=Object.keys(p).sort().map(k=>k+p[k]).join('');
 assert.equal(await signParams(p,'s3cr3t-key'),createHmac('sha256','s3cr3t-key').update(base).digest('hex').toUpperCase());
});
test('AliExpress: só ativa com app key, secret e tracking ID válidos',()=>{
 assert.ok(aliexpressConfig(fixture().env));
 assert.equal(aliexpressConfig({ALIEXPRESS_APP_KEY:'500123',ALIEXPRESS_APP_SECRET:'fixture-secret'}),null);
 assert.equal(aliexpressConfig({...fixture().env,ALIEXPRESS_ENABLED:'false'}),null);
});
test('AliExpress: preço BRL conferido, desconto real, link próprio e grupo classificado',()=>{
 const rows=aliexpressCandidates(body([item(),item({product_id:2,product_detail_url:'https://www.aliexpress.com/item/2.html'}),
  item({product_id:1005000000002,product_detail_url:'https://www.aliexpress.com/item/1005000000002.html',target_sale_price:'110.00'}),
  item({product_id:1005000000003,product_detail_url:'https://www.aliexpress.com/item/1005000000003.html',promotion_link:'https://evil.example/x'}),
  item({product_id:1005000000004,product_detail_url:'https://www.aliexpress.com/item/1005000000004.html',target_sale_price_currency:'USD'}),
  item({product_id:1005000000005,product_detail_url:'https://www.aliexpress.com/item/1005000000005.html',lastest_volume:0}),
  item({product_id:1005000000006,product_detail_url:'https://www.aliexpress.com/item/1005000000006.html',target_sale_price:'5.00'})]),now);
 assert.equal(rows.length,1);
 assert.equal(rows[0].price,5990);assert.equal(rows[0].reference,11980);assert.equal(rows[0].category_segment,'casa-utilidades');
 assert.equal(rows[0].url,'https://www.aliexpress.com/item/1005001234567.html');
 assert.equal(affiliateLink('https://s.click.aliexpress.com.evil.test/e/x'),null);
 assert.equal(productUrl('https://www.aliexpress.com/item/99.html','1005'),null);
 assert.equal(aliCents('12,50'),null);assert.equal(aliCents('12.5'),1250);
});
test('AliExpress: garimpo respeita cota do grupo e o ciclo grava anúncio no painel',async()=>{
 const f=fixture(),groups=activate(f,['casa-utilidades']);
 const calls=[];const fetcher=async(url,opts)=>{const u=new URL(url);calls.push(u);assert.equal(opts.method,'POST');assert.equal(u.searchParams.get('ship_to_country'),'BR');assert.equal(u.searchParams.get('target_currency'),'BRL');assert.equal(u.searchParams.get('tracking_id'),'maisbarato');assert.match(u.searchParams.get('sign'),/^[0-9A-F]{64}$/);return Response.json(body([item()]));};
 const r=await huntAliexpress({env:f.env,groups,remaining:{'casa-utilidades':1},now,fetcher});
 assert.equal(r.ads.length,1);assert.deepEqual(r.ads[0].groups,['casa-utilidades']);
 assert.match(r.ads[0].draft,/De R\$\s119,80 por R\$\s59,90 \(50% OFF\)/);assert.match(r.ads[0].draft,/Publicidade · Link de afiliado\.\nhttps:\/\/s\.click\.aliexpress\.com\/e\/_fixture$/);
 assert.equal((await huntAliexpress({env:f.env,groups,remaining:{'casa-utilidades':0},now,fetcher})).stats.state,'quota_full');
 const cycle=await autoAdCycle(f.env,now,fetcher,async()=>{});
 assert.equal(cycle.state,'done');assert.equal(cycle.count,1);assert.equal(cycle.stats.aliexpress.links,1);
 const rows=await autoAdRows(f.env.DB,now);assert.equal(rows.length,1);assert.equal(rows[0].provider,'aliexpress');
 // Same product is not announced twice on the same day.
 const manual=await autoAdCycle(f.env,now,fetcher,async()=>{},false,false,true);assert.equal(manual.count,0);
});
test('AliExpress: erro da API não derruba o ciclo',async()=>{
 const f=fixture();activate(f,['casa-utilidades']);
 const cycle=await autoAdCycle(f.env,now,async()=>Response.json({error_response:{code:'InvalidApiPath',msg:'x'}}),async()=>{});
 assert.equal(cycle.state,'done');assert.equal(cycle.count,0);assert.equal(cycle.stats.aliexpress.errors,2);assert.equal(cycle.stats.aliexpress.lastError,'aliexpress_InvalidApiPath');
});
test('AliExpress: grupos principais com filtro lomadee,magalu,shopee passam a receber AliExpress',async()=>{
 const f=fixture();activate(f,['casa-utilidades','mundo-pet']);
 f.sqlite.exec("UPDATE communities SET provider_filter='lomadee,magalu,shopee' WHERE slug='casa-utilidades'");
 f.sqlite.exec("UPDATE communities SET provider_filter='lomadee' WHERE slug='mundo-pet'");
 f.sqlite.exec(readFileSync(new URL('../migrations/0034_aliexpress_provider.sql',import.meta.url),'utf8'));
 const filter=slug=>f.sqlite.prepare('SELECT provider_filter p FROM communities WHERE slug=?').get(slug).p;
 assert.equal(filter('casa-utilidades'),'aliexpress,lomadee,magalu,shopee');assert.equal(filter('mundo-pet'),'lomadee');
 assert.equal(f.sqlite.prepare("SELECT COUNT(*) n FROM providers WHERE slug='aliexpress'").get().n,1);
 const groups=f.sqlite.prepare("SELECT * FROM communities WHERE status='active'").all();
 const r=await huntAliexpress({env:f.env,groups,remaining:{'casa-utilidades':1},now,fetcher:async()=>Response.json(body([item()]))});
 assert.deepEqual(r.ads[0]?.groups,['casa-utilidades']);
});
test('AliExpress: só produtos enviados do Brasil, nunca importação (regra do titular)',()=>{
 const one=over=>aliexpressCandidates(body([item(over)]),now).length;
 assert.equal(one({}),1);assert.equal(one({ship_from_country:'Brasil'}),1);
 assert.equal(one({ship_from_country:'CN'}),0);assert.equal(one({ship_from_country:undefined}),0);assert.equal(one({ship_from_country:''}),0);
});
