# MaisBarato IA
**A IA pesquisa. Você economiza.** Inteligência de compras TOORU.
## Retomada
Leia primeiro [CONTEXTO-RETOMADA.md](docs/CONTEXTO-RETOMADA.md). [Site](https://maisbarato-ia.kbl-empresas.workers.dev) · [Painel](https://maisbarato-ia.kbl-empresas.workers.dev/admin) · [PR #1](https://github.com/kblempresas-source/MaisBaratoIA/pull/1). Branch feat/bloco-a-fundacao.
Produção 0.21.0 confirmada: SHA 320235b75cc82d8cb58d9abafbd623a0e76aa766, deploy 50056561969, 53/53 Node e smoke remoto aprovados. CI 50056562022: foundation/Windows aprovados; runtime falhou na medição de posição mobile durante animação. Código 0.22.0 SHA ca4d5239f89cf402dbb81852bbbb7bd99e908f9a remove quatro textos do hero e mede layout com reduced-motion antes da asserção; CI/deploy a confirmar.
## Desenvolvimento
Node 22.13+, Python 3.11+, Wrangler 4.173.1. npm run check; npm test; python -m unittest discover -s agent; npm run test:runtime. npm run db:local; npm run dev. Demo offline: python agent/agent_gui.py --demo. Worker/D1 já criados; login admin/senha sem Access obrigatório. Não recriar ambiente. Documentos e próximos passos indexados no contexto de retomada.
