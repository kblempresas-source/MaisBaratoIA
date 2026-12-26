import {writeFileSync,existsSync} from 'node:fs';
const e=process.env;
const required=(k,pattern)=>{const v=e[k]||'';if(!pattern.test(v))throw Error('Configure '+k);return v;};
const worker=e.MB_WORKER_NAME?required('MB_WORKER_NAME',/^[a-z][a-z0-9-]{2,50}$/):'maisbarato-ia';
const dbName=e.MB_D1_NAME?required('MB_D1_NAME',/^[a-z][a-z0-9-]{2,60}$/):'maisbarato-ia-db';
const dbId=required('MB_D1_ID',/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i);
if(dbId==='00000000-0000-4000-8000-000000000001')throw Error('D1 de produção não pode ser o placeholder local');
const limit=e.MB_RATE_NAMESPACE?required('MB_RATE_NAMESPACE',/^\d{1,10}$/):'18374029';
const config={name:worker,main:'src/worker.js',compatibility_date:'2026-12-01',workers_dev:true,preview_urls:false,vars:{APP_ENV:'production',AUTH_MODE:'password',PUBLIC_LAUNCH:'false',COMMERCIAL_ENABLED:'false',LOMADEE_ENABLED:'false',LOMADEE_NEW_ONLY:'false',LOMADEE_LINKS_ENABLED:'false',LOMADEE_ORDERS_ENABLED:'false',LOMADEE_RECONCILE_ENABLED:'false',AI_ENABLED:'false'},d1_databases:[{binding:'DB',database_name:dbName,database_id:dbId,migrations_dir:'migrations'}],ratelimits:[{name:'ANALYTICS_LIMIT',namespace_id:limit,simple:{limit:20,period:60}}]};
if(e.MB_UPDATE_EXISTING==='1'){config.vars={APP_ENV:'production',AUTH_MODE:'password',AUTO_HUNT_ENABLED:'true',MAGALU_RESEARCH_ENABLED:'true'};config.triggers={crons:['0,15,30,45 11-23,0 * * *']};config.ai={binding:'AI'};config.keep_vars=true;}
const path='wrangler.production.jsonc';if(existsSync(path))throw Error('Configuração já existe; faça revisão manual para não sobrescrever');
writeFileSync(path,JSON.stringify(config,null,2)+'\n',{flag:'wx',mode:0o600});
console.log('Configuração gerada (não versionar). Nenhum deploy realizado; envio e integrações comerciais antigas preservados; garimpo automático de anúncios temporários habilitado apenas em atualização de produção. Defina ADMIN_PASSWORD como secret após criar o Worker.');
