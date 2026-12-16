import {page} from './views.js';
import {escapeHtml as e} from './domain.js';
export function devicePage(rows,enabled,pair=null){
 const content=pair?'<div class="notice"><strong>Código de pareamento de uso único (15 minutos)</strong><p>Copie agora. Não será exibido novamente.</p><input readonly value="'+e(pair.code)+'"></div>':'';
 const form=enabled?'<form action="/admin/devices/create" method="post"><label>Nome do computador<input name="name" maxlength="80" required></label><button>Criar pareamento</button></form>':'<p>Simulador desativado no ambiente remoto. Teste o agente localmente.</p>';
 const rowsHtml=rows.map(d=>'<div class="card"><h3>'+e(d.name)+'</h3><p>'+e(d.state)+' · Última comunicação: '+e(d.last_seen||'Nunca')+' · Versão: '+e(d.agent_version||'—')+'</p>'+(['active','paused'].includes(d.state)?['active','paused','revoked'].map(s=>'<form action="/admin/devices/state" method="post"><input type="hidden" name="id" value="'+e(d.id)+'"><input type="hidden" name="state" value="'+s+'"><button>'+({active:'Retomar',paused:'Pausar',revoked:'Revogar'}[s])+'</button></form>').join(''):'')+'</div>').join('');
 return page('Desktop Agent — MaisBarato IA','<p><a href="/admin">← Painel</a></p><h1>Desktop Agent</h1><p class="notice">Transporte simulado, sem conexão ao WhatsApp. Nenhuma mensagem real. Agente 0.14.0: modo gráfico local opcional.</p>'+content+form+'<h2>Dispositivos cadastrados</h2>'+(rowsHtml||'<p>Nenhum dispositivo.</p>'),{admin:true});
}
