const first=(db,s,...p)=>db.prepare(s).bind(...p).first();
const run=(db,s,...p)=>db.prepare(s).bind(...p).run();
const enc=new TextEncoder();
const hex=v=>Array.from(new Uint8Array(v),x=>x.toString(16).padStart(2,'0')).join('');
const secret=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const valid=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const ttl=7*86400;
export const loginConfigured=env=>typeof env.ADMIN_PASSWORD==='string'&&env.ADMIN_PASSWORD.length>=12&&env.ADMIN_PASSWORD.length<=256;
const digest=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s)));
async function equal(a,b){
 const x=await digest(a),y=await digest(b);let diff=0;for(let i=0;i<x.length;i++)diff|=x[i]^y[i];return diff===0;
}
async function tokenHash(env,token){
 const key=await crypto.subtle.importKey('raw',enc.encode(env.ADMIN_PASSWORD),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return hex(await crypto.subtle.sign('HMAC',key,enc.encode('maisbarato-admin-session:'+token)));
}
const secure=req=>new URL(req.url).protocol==='https:';
const local=req=>{const u=new URL(req.url);return u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname);};
const allowed=(env,req)=>secure(req)||(['dev','test'].includes(env.APP_ENV)&&local(req));
const name=req=>secure(req)?'__Host-mb_session':'mb_local_session';
function tokenFrom(req){
 const key=name(req),pairs=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(key+'='));
 return pairs.length===1&&valid(pairs[0].slice(key.length+1))?pairs[0].slice(key.length+1):null;
}
function cookie(req,token,seconds){return name(req)+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+seconds+(secure(req)?'; Secure':'');}
export async function login(env,req,f,now=new Date()){
 if(!allowed(env,req)||!loginConfigured(env))return {status:503};
 // Reuse the existing edge rate limiter with a distinct key; no additional product or account setup.
 if(env.APP_ENV==='production'){
  try{const ip=req.headers.get('CF-Connecting-IP');if(!ip||!env.ANALYTICS_LIMIT)return {status:503};if(!(await env.ANALYTICS_LIMIT.limit({key:'login:'+ip})).success)return {status:429};}catch{return {status:503};}
 }
 const password=f.get('password');
 if(f.get('username')!=='admin'||typeof password!=='string'||password.length>256||!await equal(password,env.ADMIN_PASSWORD))return {status:401};
 const token=secret(),hash=await tokenHash(env,token),at=now.toISOString(),expiry=new Date(now.getTime()+ttl*1000).toISOString(),old=tokenFrom(req);
 const statements=[env.DB.prepare('DELETE FROM admin_sessions WHERE expires_at<=?').bind(at)];
 if(old)statements.push(env.DB.prepare('DELETE FROM admin_sessions WHERE token_hash=?').bind(await tokenHash(env,old)));
 statements.push(env.DB.prepare('INSERT INTO admin_sessions(token_hash,expires_at,created_at) VALUES(?,?,?)').bind(hash,expiry,at));
 await env.DB.batch(statements);
 return {status:303,cookie:cookie(req,token,ttl)};
}
export async function sessionIdentity(env,req,now=new Date()){
 if(!allowed(env,req)||!loginConfigured(env))return null;
 const token=tokenFrom(req);if(!token)return null;
 const row=await first(env.DB,'SELECT token_hash FROM admin_sessions WHERE token_hash=? AND expires_at>?',await tokenHash(env,token),now.toISOString());
 return row?{email:'admin',role:'admin'}:null;
}
export async function logout(env,req){
 const token=tokenFrom(req);
 if(token&&loginConfigured(env))await run(env.DB,'DELETE FROM admin_sessions WHERE token_hash=?',await tokenHash(env,token));
 return cookie(req,'',0);
}
