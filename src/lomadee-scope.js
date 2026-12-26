// A separate, explicit organization allowlist for the complementary network.
const clean=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
export const directBrand=x=>/(shopee|mercadolivre|mercadolibre|amazon|magalu|magazineluiza|magazinevoce)/.test(clean(x));
const idPattern=/^[a-zA-Z0-9_-]{1,100}$/;
export function lomadeeOrganizations(env){
 const raw=String(env?.LOMADEE_APPROVED_ORGANIZATIONS??'').trim();if(!raw)return new Set();
 const ids=raw.split(',').map(x=>x.trim());if(ids.length>100||ids.some(x=>!idPattern.test(x)||directBrand(x)))throw Error('Confirme organizações complementares válidas');
 return new Set(ids);
}
export function requireLomadeeOrganization(env,externalId,merchant){
 const org=String(externalId??'').split(':')[0];
 if(!lomadeeOrganizations(env).has(org)||directBrand(merchant)||directBrand(org))throw Error('Confirme organização complementar autorizada');
 return org;
}
export function complementaryBrand(b){
 return typeof b?.id==='string'&&idPattern.test(b.id)&&typeof b.name==='string'&&b.name.trim().length>0&&b.network?.active===true&&![b.name,b.slug,b.site,b.id].some(directBrand);
}
export function channelMatch(brand,channelId){
 return Array.isArray(brand?.channels)?brand.channels.filter(c=>c?.id===channelId||c?.availableChannel?.id===channelId):[];
}

// Monetary units must be confirmed explicitly per organization, not inferred from a decimal alone.
export function lomadeePriceUnits(env){
 const raw=String(env?.LOMADEE_PRICE_UNITS??'').trim();const units=new Map();if(!raw)return units;
 let obj;try{obj=JSON.parse(raw);}catch{throw Error('Confirme unidades monetárias Lomadee válidas');}
 if(!obj||typeof obj!=='object'||Array.isArray(obj)||Object.keys(obj).length>100)throw Error('Confirme unidades monetárias Lomadee válidas');
 for(const [id,unit] of Object.entries(obj)){if(!idPattern.test(id)||directBrand(id)||!['brl','cents'].includes(unit))throw Error('Confirme unidades monetárias Lomadee válidas');units.set(id,unit);}
 return units;
}
export function lomadeePriceCents(value,unit){
 if(typeof value!=='number'||!Number.isFinite(value)||value<=0)return null;
 const scaled=unit==='brl'?value*100:unit==='cents'?value:NaN;
 const cents=Math.round(scaled);return Number.isSafeInteger(cents)&&cents>=1&&cents<=100000000&&Math.abs(scaled-cents)<(unit==='brl'?0.000001:0.000000001)?cents:null;
}
