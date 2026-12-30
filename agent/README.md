# Desktop Agent — simulador 0.14.0 (sistema 0.15.0)
Python 3.11+, biblioteca padrão, Windows para DPAPI. Nenhuma conexão ao WhatsApp, controle de aplicativos de terceiros, mouse, clipboard ou envio real. Transporte remoto em produção permanece bloqueado.

## Demonstração offline
Na pasta agent: `python agent_gui.py --demo`. Abre janela própria de teste, sem rede, com destino fictício e conteúdo de laboratório.

## Fluxo conectado local
Inicie Worker local, habilite janela operacional de teste, crie grupo e observação sintéticos e revisão aprovada, enfileire e crie pareamento no painel. Execute `python agent.py http://localhost:8787 --pair --save --once` no Windows. Digite código temporário. Token/origem protegidos por DPAPI no LOCALAPPDATA do usuário. Sem --save, fica em memória. `python agent.py --saved --once` testa credencial persistida; `python agent_gui.py` usa essa credencial. Não execute CLI e GUI simultaneamente com mesmo dispositivo. HTTPS obrigatório fora do loopback; não expor Worker de desenvolvimento.

## Inicialização e remoção
`powershell -File .\install-startup.ps1` (CLI) ou `powershell -File .\install-startup.ps1 -Graphical` (GUI) como mesmo usuário, sem administrador. Inicia após login, não antes. Não configurar auto-login. `uninstall-startup.ps1` remove tarefa; revogue dispositivo no painel e use `python agent.py --clear` para credencial local.
## Segurança e testes
A GUI verifica destino, texto e lease antes de confirmar simulação. Pausa local evita novas tarefas, confirmação já iniciada pode terminar; pausa/revogação do servidor prevalece. Falhas ambíguas não geram retry automático; expiração torna incerto. `python -m unittest discover -s agent` na raiz. CI Windows inclui DPAPI, janela própria e sintaxe PowerShell. Instalação no PC real, sessão/energia/rede e transporte comercial permitido ainda precisam ser validados. Não equiparar simulador gráfico a RPA real.
