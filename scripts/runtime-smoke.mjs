import {spawn} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
const temp=mkdtempSync(join(tmpdir(),'maisbarato-smoke-'));
const cfg=resolve('.wrangler-smoke.json');
const base=JSON.parse(readFileSync('wrangler.jsonc','utf8').replace(/^\s*\/\/.*$/gm,''));

const npx=process.platform==='win32'?'npx.cmd':'npx';
const cmd=['--yes','wrangler@4.173.1'];
const env={...process.env,WRANGLER_SEND_METRICS:'false'};
function child(args){return spawn(npx,[...cmd,...args],{env,stdio:['ignore','inherit','inherit'],detached:process.platform!=='win32'});}
async function done(c){return new Promise((ok,bad)=>{c.once('error',bad);c.once('exit',code=>code===0?ok():bad(Error('Wrangler exit '+code)));});}
async function server(config,authenticated){
 const port=authenticated?8797:8796;
 writeFileSync(cfg,JSON.stringify(config),{flag:'wx'});let c;
 try{
  c=child(['dev','--local','--config',cfg,'--persist-to',temp,'--ip','127.0.0.1','--port',String(port)]);
  const origin='http://127.0.0.1:'+port;let healthy=false;
  for(let i=0;i<90;i++){try{const r=await fetch(origin+'/health',{signal:AbortSignal.timeout(1500)});if(r.ok){healthy=true;break;}}catch{}await new Promise(r=>setTimeout(r,1000));}
  assert.ok(healthy,'Worker health');
  assert.equal((await fetch(origin+'/')).status,200);
  assert.equal((await fetch(origin+'/admin',{redirect:'manual'})).status,303);
  if(authenticated){const auth=await fetch(origin+'/admin/login',{method:'POST',headers:{origin,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({username:'admin',password:'fixture-password-only'}),redirect:'manual'});assert.equal(auth.status,303);const cookie=auth.headers.get('set-cookie').split(';')[0];for(const path of ['/admin','/admin/commercial','/admin/devices','/admin/integrations','/admin/results','/admin/results?d=30'])assert.equal((await fetch(origin+path,{headers:{cookie},redirect:'manual'})).status,200);const o=await fetch(origin+'/o/ffffffffffff?g=x&c=tg',{redirect:'manual'});assert.equal(o.status,302);assert.equal(o.headers.get('location'),'/');}
  assert.equal((await fetch(origin+'/api/devices/claim',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,401);
  if(process.env.MB_BROWSER_SMOKE==='1'){const {browserSmoke}=await import('./browser-smoke.mjs');await browserSmoke(origin,authenticated);}
 }finally{if(c){try{if(process.platform==='win32')c.kill('SIGTERM');else process.kill(-c.pid,'SIGTERM');}catch{}await new Promise(r=>{if(c.exitCode!==null)r();else{c.once('exit',r);setTimeout(r,3000).unref();}});}rmSync(cfg,{force:true});}
}
try{
 writeFileSync(cfg,JSON.stringify(base),{flag:'wx'});
 await done(child(['d1','migrations','apply','DB','--local','--config',cfg,'--persist-to',temp]));
 rmSync(cfg,{force:true});
 await server(base,false);
 await server({...base,vars:{...base.vars,AUTH_MODE:'password',ADMIN_PASSWORD:'fixture-password-only'}},true);
 console.log('Runtime local: migrações, landing, login e rotas administrativas aprovados.');
}finally{rmSync(cfg,{force:true});rmSync(temp,{recursive:true,force:true});}
