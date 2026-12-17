import {chromium} from 'playwright';
import assert from 'node:assert/strict';
export async function browserSmoke(origin,authenticated){
 const browser=await chromium.launch({headless:true});
 try{
  for(const width of [360,768,1440]){
   const context=await browser.newContext({viewport:{width,height:900}});
   // Only the local Worker is contacted. Intercept synthetic WhatsApp invitation.
   await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin===origin)return route.continue();
    if(url.hostname==='images.pexels.com')return route.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#658d73"/></svg>'});
    if(url.hostname==='chat.whatsapp.com'&&url.protocol==='https:')return route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:'<!doctype html><meta charset="utf-8"><h1>Convite sintético interceptado</h1>'});
    return route.abort();
   });
   const page=await context.newPage();
   const check=async(path)=>{
    const response=await page.goto(origin+path);
    assert.equal(response.status(),200,path);
    assert.ok(await page.locator('main').isVisible(),path);
    const size=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth}));
    assert.ok(size.scroll<=size.width+1,path+' overflow '+JSON.stringify(size));
   };
   await check('/');
   assert.ok(await page.locator('.offer-card').isVisible());
   assert.equal(await page.locator('.tech-hero .tech-strip').count(),1);
   assert.equal(await page.locator('.tech-copy').evaluate(el=>getComputedStyle(el).textAlign),'center');
   assert.ok(await page.getByText('Oferta fictícia para ilustrar a experiência.',{exact:false}).isVisible());
   await page.emulateMedia({reducedMotion:'reduce'});
   assert.equal(await page.locator('.tech-hero .tech-eyebrow,.tech-hero .tech-trust').count(),0);
   const layout=await page.evaluate(()=>({copy:document.querySelector('.tech-copy').getBoundingClientRect().toJSON(),offer:document.querySelector('.offer-scene').getBoundingClientRect().toJSON()}));
   if(width===1440)assert.ok(layout.offer.left>=layout.copy.right-2);else if(width===360)assert.ok(layout.offer.top>=layout.copy.bottom-2);
   assert.equal(await page.locator('.offer-float').evaluate(el=>getComputedStyle(el).animationName),'none');
   if(authenticated){
    await check('/admin/login');await page.locator('[name=password]').fill('fixture-password-only');await page.getByRole('button',{name:'Entrar',exact:true}).click();await page.waitForURL(origin+'/admin');
    for(const path of ['/admin','/admin/radar','/admin/commercial','/admin/setup','/admin/devices','/admin/integrations','/admin/pipeline','/admin/lomadee','/admin/queue'])await check(path);
    if(width===360){
     await page.goto(origin+'/admin');
     const form=page.locator('form[action="/admin/communities/tecnologia"]');
     await form.locator('xpath=ancestor::details[1]').evaluate(el=>el.open=true);
     await form.locator('[name=status]').selectOption('active');
     await form.locator('[name=invite_url]').fill('https://chat.whatsapp.com/fixture-only-1234');
     await form.locator('[name=invite_verified]').check();
     await form.locator('[name=admins_confirmed]').check();
     await form.getByRole('button').click();
     await page.waitForURL(origin+'/admin?saved=1');
     await check('/');
     const photo=page.locator('.category-photo').first();await photo.scrollIntoViewIfNeeded();assert.match(await photo.getAttribute('src'),/images\.pexels\.com\/photos\/11857024/);await page.waitForFunction(()=>document.querySelector('.category-photo')?.naturalWidth>0);
     // Test the local 303 and exact Location without letting Chromium follow an external redirect.
     await page.route(origin+'/entrar/tecnologia',async route=>{const r=await route.fetch({maxRedirects:0});assert.equal(r.status(),303);assert.equal(r.headers().location,'https://chat.whatsapp.com/fixture-only-1234');await route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:'<!doctype html><meta charset="utf-8"><h1>Convite sintético interceptado</h1>'});});
     await page.locator('form[action="/entrar/tecnologia"] button').click();
     assert.equal(await page.locator('h1').innerText(),'Convite sintético interceptado');
    }
   }
   await context.close();
  }
  console.log('Browser Chromium: 360/768/1440 px, rotas e convite sintético sem tráfego externo OK.');
 }finally{await browser.close();}
}
