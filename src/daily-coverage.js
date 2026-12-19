import {publicEligible,localParts} from './domain.js';
import {verifiedHostUrl} from './providers.js';
const all=async(db,s,...p)=>(await db.prepare(s).bind(...p).all()).results;
export const launchGroups=['casa-utilidades','automotivo','moda-estilo','mundo-infantil','esporte-fitness','mundo-pet','ofertas-imperdiveis','achadinhos-50','premium'];
export async function dailyCoverage(db,rows,now=new Date()){
 const start=new Date(now.getTime()-localParts(now).minute*60000-now.getUTCSeconds()*1000-now.getUTCMilliseconds()).toISOString(),at=now.toISOString();
 const [groups,jobs,links,policies,reviews]=await Promise.all([
 all(db,"SELECT * FROM communities WHERE status='active' ORDER BY sort_order"),
 all(db,"SELECT j.*,o.listing_id FROM assisted_publications j JOIN price_observations o ON o.id=j.observation_id WHERE j.created_at>=? OR j.confirmed_at>=? OR j.status IN ('queued','handed_off','uncertain')",start,start),
 all(db,"SELECT observation_id,url FROM affiliate_links"),
 all(db,"SELECT * FROM provider_policies WHERE provider IN ('magalu','lomadee')"),
 all(db,"SELECT observation_id,group_slug,state FROM editorial_reviews")]);
 const linkMap=new Map(links.map(x=>[x.observation_id,x.url])),policyMap=new Map(policies.map(x=>[x.provider,x])),reviewMap=new Map(reviews.map(x=>[x.observation_id+':'+x.group_slug,x.state]));
 return groups.filter(publicEligible).map(g=>{
  const target=Math.min(2,g.daily_limit);
  const own=jobs.filter(j=>j.community_slug===g.slug);
  const confirmed=own.filter(j=>j.status==='confirmed'&&j.confirmed_at>=start&&j.confirmed_at<=at).length;
  const pending=own.filter(j=>j.status==='queued'&&j.expires_at>at&&j.created_at>=start).length;
  const uncertain=own.filter(j=>['handed_off','uncertain'].includes(j.status)).length;
  const seen=new Set(own.filter(j=>j.status==='confirmed'&&j.confirmed_at>=start||['queued','handed_off','uncertain'].includes(j.status)).map(j=>j.listing_id));
  const candidates=[];
  for(const row of rows){
   if(row.analysis.simulation||!row.analysis.eligible||!row.groups.includes(g.slug)||!['magalu','lomadee'].includes(row.o.provider)||seen.has(row.o.listing_id)||reviewMap.get(row.o.id+':'+g.slug)==='rejected')continue;
   seen.add(row.o.listing_id);
   const p=policyMap.get(row.o.provider),href=p?.catalog&&p.history_allowed&&p.retention_days&&p.links&&p.channel_allowed&&p.verified_at&&p.evidence&&verifiedHostUrl(linkMap.get(row.o.id),p.affiliate_hosts||'');
   candidates.push({id:row.o.id,title:row.o.title,provider:row.o.provider,linked:!!href,approved:!!href&&reviewMap.get(row.o.id+':'+g.slug)==='approved'});
  }
  return {slug:g.slug,name:g.name,launch:launchGroups.includes(g.slug),target,max:g.daily_limit,confirmed,pending,uncertain,missing:Math.max(0,target-confirmed),candidates:candidates.slice(0,Math.max(0,g.daily_limit-confirmed-pending))};
 });
}
