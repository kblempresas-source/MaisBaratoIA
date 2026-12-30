import {appendFileSync} from 'node:fs';
const e=process.env;
for(const key of ['CLOUDFLARE_API_TOKEN','CLOUDFLARE_ACCOUNT_ID','MB_D1_ID','ADMIN_PASSWORD'])if(!e[key])throw Error('Secret ausente: '+key);
if(!/^[a-f0-9]{32}$/i.test(e.CLOUDFLARE_ACCOUNT_ID)||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(e.MB_D1_ID))throw Error('IDs Cloudflare inválidos');
if(e.ADMIN_PASSWORD.length<12||e.ADMIN_PASSWORD.length>256)throw Error('ADMIN_PASSWORD deve ter entre 12 e 256 caracteres');
const root='https://api.cloudflare.com/client/v4/accounts/'+e.CLOUDFLARE_ACCOUNT_ID;
async function get(path){
 const r=await fetch(root+path,{headers:{authorization:'Bearer '+e.CLOUDFLARE_API_TOKEN},redirect:'error',signal:AbortSignal.timeout(20000)});
 const data=await r.json();if(!r.ok||!data.success)throw Error('Cloudflare recusou '+path.split('/')[1]+' (HTTP '+r.status+'). Verifique permissões.');
 return data.result;
}
const db=await get('/d1/database/'+e.MB_D1_ID);
if(db.name!=='maisbarato-ia-db')throw Error('O banco informado não é maisbarato-ia-db. Implantação interrompida.');
const {subdomain}=await get('/workers/subdomain');
if(!/^[a-z0-9][a-z0-9-]{0,62}$/.test(subdomain||''))throw Error('Habilite o subdomínio workers.dev na conta Cloudflare.');
appendFileSync(e.GITHUB_ENV,'MB_DEPLOY_ORIGIN=https://maisbarato-ia.'+subdomain+'.workers.dev\n');
console.log('Banco e subdomínio conferidos. Nenhum dado secreto exibido.');
