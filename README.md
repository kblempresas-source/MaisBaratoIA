# MaisBarato IA
**A IA pesquisa. Você economiza.** Inteligência de compras TOORU.
## Retomada
Leia primeiro [CONTEXTO-RETOMADA.md](docs/CONTEXTO-RETOMADA.md). [Site](https://maisbarato-ia.kbl-empresas.workers.dev) · [Painel](https://maisbarato-ia.kbl-empresas.workers.dev/admin) · [PR #1](https://github.com/kblempresas-source/MaisBaratoIA/pull/1). Branch feat/bloco-a-fundacao.
Produção 0.22.0 confirmada em 17/12/2026 às 08:55 MS: SHA ca4d5239f89cf402dbb81852bbbb7bd99e908f9a, Cloudflare versão 475072e4-3979-416f-9256-a7de7e455ca1, [deploy 50057802932](https://github.com/kblempresas-source/MaisBaratoIA/actions/runs/50057802932) sucesso, 54/54 Node e smoke remoto aprovados. [CI 50057802753](https://github.com/kblempresas-source/MaisBaratoIA/actions/runs/50057802753) integralmente aprovado, inclusive Chromium e Windows. A falha de medição mobile da 0.21.0 foi resolvida no teste com reduced-motion antes da asserção.
## Desenvolvimento
Node 22.13+, Python 3.11+, Wrangler 4.173.1. npm run check; npm test; python -m unittest discover -s agent; npm run test:runtime. npm run db:local; npm run dev. Demo offline: python agent/agent_gui.py --demo. Worker/D1 já criados; login admin/senha sem Access obrigatório. Não recriar ambiente. Documentos e próximos passos indexados no contexto de retomada.
