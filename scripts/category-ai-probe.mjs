// Probe (read-only): asks the Workers AI category model about sample titles. No D1 writes.
import {categoryPrompt,parseSegment,CATEGORY_MODEL} from '../src/category-ai.js';
const e=process.env;
const titles=[['Blocos de Montar Mega Bloks Bolsa de Construção - Mattel 60 Peças','Infantil'],['Porta Perfume com Boneca Fairy Garden - Fun Divirta-se',''],['Chaveiro Pelúcia Capivara com Fone Vermelho - BBR Toys',''],['Bolsa Feminina Transversal Couro Sintético',''],['Escorredor de Louças Brinox Suprema 16 Pratos em Aço Inox',''],['Tênis Infantil Menino Velcro',''],['Tapete Higiênico para Cães 30 unidades',''],['Camiseta Básica Masculina Algodão',''],['Mochila Escolar Infantil Rodinhas Frozen',''],['Funko Pop Harry Potter',''],['Faca para Açougue Brinox Precision 12"','']];
let ok=0;
for(const [t,h] of titles){
 const r=await fetch('https://api.cloudflare.com/client/v4/accounts/'+e.CLOUDFLARE_ACCOUNT_ID+'/ai/run/'+CATEGORY_MODEL,{method:'POST',headers:{authorization:'Bearer '+e.CLOUDFLARE_API_TOKEN,'content-type':'application/json'},body:JSON.stringify({messages:categoryPrompt(t,h),temperature:0,max_tokens:24})});
 const d=await r.json().catch(()=>({}));
 if(!d.success){console.log('ERRO',r.status,JSON.stringify(d.errors||'').slice(0,300));continue;}
 ok++;console.log(JSON.stringify({titulo:t,segmento:parseSegment(d.result?.response),bruto:String(typeof d.result?.response==='string'?d.result.response:JSON.stringify(d.result?.response)).slice(0,120)}));
}
console.log('RESPOSTAS',ok,'de',titles.length);
