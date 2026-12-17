// Read-only probe. Never log credentials, channel IDs, product details or raw responses.
import {normalizeLomadee} from '../src/providers.js';
import {appendFileSync} from 'node:fs';
const apiKey=process.env.LOMADEE_API_KEY;
if(!apiKey||apiKey.length>512){console.error('LOMADEE_API_KEY ausente ou inválida');process.exit(1);}
async function get(label,path){
 try{
  const r=await fetch(new URL(path,'https://api.lomadee.com.br'),{headers:{'x-api-key':apiKey,accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(15000)});
  console.log(label+' HTTP '+r.status);
  if(!r.ok){await r.body?.cancel();return null;}
  const reader=r.body.getReader();let size=0;const chunks=[];
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>512000){await reader.cancel();return null;}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
  const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!Array.isArray(body?.data))return null;return body;
 }catch{console.log(label+' falha de rede ou schema');return null;}
}
const channels=await get('Canais','/affiliate/channels');
const products=await get('Catálogo','/affiliate/products?limit=10&isAvailable=true');
let summary='Lomadee — diagnóstico somente leitura\n';
if(channels){summary+='Canais retornados: '+channels.data.length+'; ativos: '+channels.data.filter(x=>x?.active===true).length+'\n';}
if(products){summary+='Produtos retornados: '+products.data.length+'; variantes normalizáveis: '+normalizeLomadee(products).length+'\n';}
console.log(summary);if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary);
if(!channels||!products)process.exitCode=1;
