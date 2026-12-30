import {createHash} from 'node:crypto';
// Read-only selection. Never log IDs, URLs, credentials, raw responses, or account details.
const key=process.env.LOMADEE_API_KEY;if(!key)throw Error('Secret ausente');
async function get(path,params={}){
 const u=new URL(path,'https://api.lomadee.com.br');for(const [k,v] of Object.entries(params))u.searchParams.set(k,String(v));
 const r=await fetch(u,{headers:{'x-api-key':key,accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(15000)});
 console.log(path+' HTTP '+r.status);if(!r.ok){await r.body?.cancel();return null;}
 const reader=r.body.getReader(),chunks=[];let size=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>1500000){await reader.cancel();return null;}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
 const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));return Array.isArray(body?.data)?body:null;
}
const clean=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const exclude=b=>[b.name,b.slug,b.site].some(s=>/(shopee|mercadolivre|mercadolibre|amazon|magalu|magazineluiza|magazinevoce)/.test(clean(s)));
const channels=await get('/affiliate/channels');const active=channels?.data.filter(x=>x.active===true)??[];const exact=active.filter(x=>clean(x.name)==='maisbaratoiawhatsapp');const digest=x=>createHash('sha256').update(String(x??'')).digest('hex');const verified=active.filter(x=>digest(x.id)==='0ba5202f8722c0e4e88d6efeb3d6c95d3e7284842ab589cbcc95245a6658426b');console.log('Canal coincide com identificador da tela: '+verified.length);const ch=verified.length===1?verified:exact.length===1?exact:active.length===1?active:[]; console.log('Canais ativos retornados: '+active.length+'; correspondência nominal: '+exact.length+'; seleção apenas diagnóstica: '+ch.length);
console.log('Canal ativo candidato (identidade não confirmada se nome divergir): '+ch.length);
if(ch.length!==1)process.exit(1);
const seen=new Set(),rows=[];let pages=0,total=null,complete=false;
for(let page=1;page<=8;page++){
 const body=await get('/affiliate/brands',{page,limit:20});if(!body)break;
 pages++;total=body.pagination?.total??null;
 for(const b of body.data){if(typeof b.id!=='string'||seen.has(b.id))continue;seen.add(b.id);if(b.network?.active!==true||exclude(b))continue;
 const entries=Array.isArray(b.channels)?b.channels:[];const match=entries.filter(c=>c.availableChannel?.id===ch[0].id||c.id===ch[0].id);
 // Channel match alone is not authorization; inspect message without emitting text or links.
 rows.push({name:String(b.name??'').replace(/[\r\n\x00-\x1f]/g,' ').slice(0,90),segment:String(b.segment??'').replace(/[\r\n\x00-\x1f]/g,' ').slice(0,75),matched:match.length>0,entryCount:entries.length,withRestriction:entries.filter(c=>typeof c.message==='string'&&c.message.trim()).length,commission:typeof b.commission?.value==='number'&&Number.isFinite(b.commission.value)?b.commission.value:null,hasShortUrl:match.some(c=>Array.isArray(c.shortUrls)&&c.shortUrls.length>0),hasMessage:match.some(c=>typeof c.message==='string'&&c.message.trim().length>0)});
 }
 if(body.data.length<20||page>=Number(body.pagination?.totalPages??Infinity)){complete=true;break;}
}
console.log('Páginas consultadas: '+pages+'; marcas vistas: '+seen.size+'; total informado: '+(Number.isInteger(total)?total:'desconhecido')+'; completo: '+complete);
console.log('Complementares com rede ativa: '+rows.length+'; correspondência canal: '+rows.filter(r=>r.matched).length+'; com link retornado: '+rows.filter(r=>r.hasShortUrl).length);
console.log('Marcas com canais informados: '+rows.filter(r=>r.entryCount>0).length+'; com mensagem de restrição: '+rows.filter(r=>r.withRestriction>0).length);
for(const r of rows.slice(0,124))console.log('MARCA '+JSON.stringify(r));
if(!pages)process.exitCode=1;
