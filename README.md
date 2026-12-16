# MaisBarato IA
**A IA pesquisa. Você economiza.** Uma solução TOORU de inteligência de compras monetizada por afiliados.

## Estado atual
Versão de código 0.15.0 · commit d120175c358e91fec9cfe92b3a9863af56ba3d80 · [CI 49835361828](https://github.com/kblempresas-source/MaisBaratoIA/actions/runs/49835361828). CI integral aprovado (foundation, runtime local e Windows). A versão 0.14.0 teve CI integral aprovado (49834220506).
Branch de desenvolvimento `feat/bloco-a-fundacao`, [PR #1](https://github.com/kblempresas-source/MaisBaratoIA/pull/1) ainda em desenvolvimento. Main não recebeu essas entregas. Nenhum deploy remoto ou envio WhatsApp real.

## Desenvolvimento local
Node.js 22.13+, Python 3.11+ (Windows para DPAPI), npm. Execute `npm run check`, `npm test`, `python -m unittest discover -s agent`, `npm run test:runtime`. Para usar localmente: `npm run db:local`, `npm run dev`. Wrangler 4.173.1 fixado. `python agent/agent_gui.py --demo` abre simulador offline.

## Documentação de referência
- [Estado atual e evidências](docs/ESTADO-ATUAL.md)
- [Decisões vigentes](docs/DECISOES.md)
- [Prompt mestre](PROMPT-MESTRE.md) e [instruções de desenvolvimento](AGENTS.md)
- [Especificação mestre](docs/ESPECIFICACAO-MESTRE.md)
- [Arquitetura híbrida](docs/ARQUITETURA-HIBRIDA-E-OPERACAO.md)
- [Operação local](docs/OPERACAO.md) e [agente Windows](agent/README.md)
- [Provedores e permissões](docs/PROVEDORES.md)
- [Implantação única](docs/IMPLANTACAO.md)
- [Pendências reais e configuração final](docs/PENDENCIAS-FINAIS.md)

## Regras
GitHub é a fonte de verdade. Desenvolvimento direto pelo ChatGPT, sem automação agendada de desenvolvimento. Um Worker/D1 remoto, inicialmente workers.dev, domínio próprio posterior. WhatsApp único canal, grupos próprios opt-in, transporte atual somente simulado. Nenhum serviço pago, integração real, deploy ou publicação sem autorização. Repo público por decisão do titular: não commitar secrets, convites privados nem dados reais.
