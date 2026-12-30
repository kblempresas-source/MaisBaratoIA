import {claimSimulation,finishSimulation} from './outbox.js';
import {textField,inWindow} from './domain.js';
const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const run=(db,s,...p)=>db.prepare(s).bind(...p).run();
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
const secret=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),x=>x.toString(16).padStart(2,'0')).join('');
const isSecret=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const validId=v=>typeof v==='string'&&/^[a-f0-9-]{36}$/.test(v);
const allowed=env=>['dev','test'].includes(env.APP_ENV);
export async function createPairing(db,name,actor,now=new Date()){
 name=textField(name,2,80,'Nome');const id=crypto.randomUUID(),code=secret(),digest=await hash(code),expires=new Date(now.getTime()+15*60000).toISOString();
 await db.batch([db.prepare("INSERT INTO devices(id,name,pair_hash,pair_expires) VALUES(?,?,?,?)").bind(id,name,digest,expires),db.prepare('INSERT INTO audit_log(id,actor,action,entity) VALUES(?,?,?,?)').bind(crypto.randomUUID(),actor,'device.pair.create',id)]);
 return {id,code,expires};
}
export async function pairDevice(db,code,now=new Date()){
 if(!isSecret(code))return null;const digest=await hash(code),at=now.toISOString();
 const d=await first(db,"SELECT id FROM devices WHERE pair_hash=? AND state='pending' AND pair_expires>?",digest,at);if(!d)return null;
 const token=secret(),tokenHash=await hash(token);
 const r=await run(db,"UPDATE devices SET state='active',token_hash=?,pair_hash=NULL,pair_expires=NULL,last_seen=? WHERE id=? AND state='pending' AND pair_hash=? AND pair_expires>?",tokenHash,at,d.id,digest,at);
 return r.meta.changes===1?{id:d.id,token,transport:'simulation'}:null;
}
export async function deviceState(db,id,state,actor){
 if(!validId(id)||!['active','paused','revoked'].includes(state))return false;
 const r=await db.batch([db.prepare("UPDATE devices SET state=?,token_hash=CASE WHEN ?='revoked' THEN NULL ELSE token_hash END,pair_hash=CASE WHEN ?='revoked' THEN NULL ELSE pair_hash END WHERE id=? AND state IN('active','paused') AND token_hash IS NOT NULL").bind(state,state,state,id),db.prepare('INSERT INTO audit_log(id,actor,action,entity) SELECT ?,?,?,? WHERE changes()=1').bind(crypto.randomUUID(),actor,'device.'+state,id)]);return r[0].meta.changes===1;
}
export async function listDevices(db){return all(db,'SELECT id,name,state,last_seen,agent_version,pair_expires FROM devices ORDER BY created_at DESC LIMIT 100');}
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
async function body(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))throw Error('format');
 const r=req.body?.getReader();if(!r)throw Error('empty');let n=0,parts=[];
 try{while(true){const {done,value}=await r.read();if(done)break;n+=value.byteLength;if(n>4096){await r.cancel();throw Error('limit');}parts.push(value);}}finally{r.releaseLock();}
 const bytes=new Uint8Array(n);let off=0;for(const p of parts){bytes.set(p,off);off+=p.length;}const v=JSON.parse(new TextDecoder().decode(bytes));if(!v||typeof v!=='object'||Array.isArray(v))throw Error('format');return v;
}
export async function deviceAPI(req,env,path,now=new Date()){
 if(!allowed(env))return json({error:'simulation_disabled'},403);
 if(req.method!=='POST')return json({error:'method'},405);
 if(!['/api/devices/pair','/api/devices/heartbeat','/api/devices/claim','/api/devices/finish'].includes(path))return json({error:'not_found'},404);
 const db=env.DB;let b;try{b=await body(req);}catch{return json({error:'invalid_body'},400);}
 if(path==='/api/devices/pair'){
  const p=await pairDevice(db,b.code,now);return p?json(p):json({error:'invalid_pairing'},401);
 }
 const token=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.get('authorization')||'')?.[1];
 if(!isSecret(token))return json({error:'unauthorized'},401);
 const d=await first(db,"SELECT id,state FROM devices WHERE token_hash=? AND state IN('active','paused')",await hash(token));
 if(!d)return json({error:'unauthorized'},401);
 if(path==='/api/devices/heartbeat'){
  const version=typeof b.version==='string'&&/^[0-9.]{1,20}$/.test(b.version)?b.version:'unknown';
  await run(db,"UPDATE devices SET last_seen=?,agent_version=? WHERE id=? AND state IN('active','paused')",now.toISOString(),version,d.id);
  const s=await first(db,'SELECT * FROM settings WHERE id=1');return json({transport:'simulation',enabled:d.state==='active'&&inWindow(s,now),poll_seconds:60});
 }
 if(d.state!=='active')return json({error:'paused'},409);
 if(path==='/api/devices/claim'){const j=await claimSimulation(db,env.APP_ENV,now,d.id);return json({job:j});}
 if(path==='/api/devices/finish'){
  if(!validId(b.id)||!validId(b.lease_token)||b.result!=='simulated')return json({error:'invalid_result'},400);
  const ok=await finishSimulation(db,b,env.APP_ENV,now,d.id);return json({confirmed:ok},ok?200:409);
 }
 return json({error:'not_found'},404);
}
