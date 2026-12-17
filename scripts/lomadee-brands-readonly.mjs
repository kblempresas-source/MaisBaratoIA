// Diagnostic only. No secrets, channel IDs, links, raw data, or account identifiers in logs.
const key=process.env.LOMADEE_API_KEY;if(!key)throw Error('Secret ausente');
async function get(path,params={}){
 const u=new URL(path,'https://api.lomadee.com.br');for(const [k,v] of Object.entries(params))u.searchParams.set(k,String(v));
 const r=await fetch(u,{headers:{'x-api-key':key,accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(15000)});
 console.log(path+' HTTP '+r.status);if(!r.ok){await r.body?.cancel();return null;}
 const reader=r.body.getReader(),chunks=[];let size=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>512000){await reader.cancel();return null;}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
 const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));return Array.isArray(body?.data)?body:null;
}
const channels=await get('/affiliate/channels');
const brands=await get('/affiliate/brands',{search:'Shopee',page:1,limit:20});
if(!channels||!brands){process.exitCode=1;}else{
 const active=new Set(channels.data.filter(c=>c.active===true).map(c=>c.id));
 const matches=brands.data.filter(b=>typeof b.name==='string'&&b.name.toLowerCase().includes('shopee'));
 console.log('Shopee correspondências: '+matches.length);
 console.log('Shopee redes ativas: '+matches.filter(b=>b.network?.active===true).length);
 console.log('Shopee compatibilidade canal ativo: '+matches.filter(b=>Array.isArray(b.channels)&&b.channels.some(c=>active.has(c.availableChannel?.id))).length);
 for(const b of matches.slice(0,2)){
 if(typeof b.id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(b.id))continue;
 const campaigns=await get('/affiliate/campaigns',{organizationId:b.id,status:'onTime',page:1,limit:10});
 if(campaigns){console.log('Campanhas Shopee vigentes (amostra): '+campaigns.data.length);console.log('Campanhas Shopee com canal ativo (amostra): '+campaigns.data.filter(x=>Array.isArray(x.channels)&&x.channels.some(c=>active.has(c.availableChannel?.id))).length);}
 else{console.log('Campanhas: schema ou acesso não confirmado');}
 }
 console.log('Canal cadastrado como WhatsApp pelo nome: '+channels.data.filter(c=>c.active===true&&typeof c.name==='string'&&/whats\s*app/i.test(c.name)).length);
}
