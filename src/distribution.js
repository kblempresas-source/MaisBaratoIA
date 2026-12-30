// "Enviar anúncios agora": garimpo manual + envio imediato em todos os canais de distribuição ativos.
// Canal novo (ex.: WhatsApp quando o transporte real existir) entra em CHANNELS com a mesma assinatura.
import {autoAdCycle} from './auto-ad-store.js';
import {telegramDispatch} from './telegram.js';
export const CHANNELS=[
 {key:'telegram',name:'Telegram',send:(env,now,fetcher)=>telegramDispatch(env,now,fetcher,undefined,20,true,1)},
 {key:'whatsapp',name:'WhatsApp',send:async()=>({state:'not_available'})}
];
const label={done:'ok',disabled:'desligado',not_available:'transporte ainda não ativo',no_destinations:'sem destinos ativos',quiet_hours:'fora do horário',already_run:'já executado neste minuto',failed:'falhou'};
export async function distributeNow(env,now=new Date(),fetcher=fetch,channels=CHANNELS){
 const cycle=await autoAdCycle(env,now,fetcher,undefined,false,false,true);
 const sent={};
 for(const c of channels){try{sent[c.key]=await c.send(env,now,fetcher);}catch{sent[c.key]={state:'failed'};}}
 return {cycle,sent};
}
export function distributionSummary({cycle,sent},channels=CHANNELS){
 const parts=['Garimpo: '+(label[cycle.state]||cycle.state)+' · novos anúncios '+(cycle.count||0)+(cycle.stats?.renewed?' · renovados '+cycle.stats.renewed:'')+(cycle.stats&&!cycle.stats.openSlots?' · limite diário dos grupos atingido':'')];
 for(const c of channels){const r=sent[c.key]||{};parts.push(c.name+': '+(label[r.state]||r.state)+(r.state==='done'?' · enviados '+r.sent+(r.failed?' · falhas '+r.failed:''):''));}
 return parts.join(' — ');
}
export const sendNowForm='<form method="post" action="/admin/send-now" class="send-now"><button>Enviar anúncios agora</button><p class="muted">Garimpa Magalu e Lomadee e envia na hora para todos os canais ativos (Telegram; WhatsApp quando o envio estiver ligado), a qualquer horário. Cada clique gera e envia no máximo 1 anúncio novo por grupo, fora do limite diário, sem repetir produtos do dia. Pode levar até 2 minutos.</p></form>';
