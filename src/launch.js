export function canonicalOrigin(raw){
 if(typeof raw!=='string'||raw.length>253)return null;
 try{const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||u.pathname!=='/'||!u.hostname.includes('.'))return null;return u.origin;}catch{return null;}
}
export function privacyConfig(env){
 const controller=String(env.CONTROLLER_NAME||'').trim(),email=String(env.PRIVACY_CONTACT||'').trim();
 return controller.length>=3&&controller.length<=160&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)&&email.length<=150?{controller,email}:null;
}
export function launchReady(env){return env.APP_ENV==='production'&&env.PUBLIC_LAUNCH==='true'&&Boolean(canonicalOrigin(env.PUBLIC_ORIGIN))&&Boolean(privacyConfig(env));}
