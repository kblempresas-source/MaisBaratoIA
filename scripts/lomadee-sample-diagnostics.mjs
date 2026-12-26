// Diagnostic only: disjoint outcomes; never authorizes publication.
import {normalizeLomadee} from '../src/providers.js';
import {classifyLomadee} from '../src/lomadee-product.js';

export function diagnoseVariant(product, option, unit, now=new Date()){
  if(product?.available!==true||option?.available!==true)return {reason:'availability_unconfirmed'};
  const classification=classifyLomadee(product.name,Array.isArray(option.categories)?option.categories:[]);
  if(!classification)return {reason:'unclassified_or_nonphysical'};
  const base={classification};
  if(typeof product.name!=='string'||typeof product.organizationId!=='string'||!product.id||!option.id||typeof option.seller!=='string'||!option.seller||!Array.isArray(option.pricing)||option.pricing.length!==1)
    return {...base,reason:'invalid_catalog_fields'};
  const price=option.pricing[0]?.price;
  if(typeof price!=='number'||!Number.isFinite(price)||price<=0)return {...base,reason:'invalid_price'};
  if(!['brl','cents'].includes(unit))return {...base,reason:'unit_unconfirmed'};
  const rows=normalizeLomadee({data:[{...product,options:[option]}]},now,new Map([[product.organizationId,unit]]));
  return rows.length===1?{...base,reason:'normalized',row:rows[0]}:{...base,reason:'normalization_rejected'};
}
