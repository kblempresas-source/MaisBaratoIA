# MaisBarato IA
**A IA pesquisa. Você economiza.** Uma solução TOORU de inteligência de compras monetizada por afiliados.

## Estado atual
Versão de código 0.17.0 em desenvolvimento; CI da 0.16.0 [integralmente aprovado](https://github.com/kblempresas-source/MaisBaratoIA/actions/runs/49836348091). Consulte o checkpoint vigente em docs/ESTADO-ATUAL.md.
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

## Decisão vigente 16/12/2026 — operação rápida (0.18.0)
O titular solicitou login básico, sem etapas extras de segurança. Login padrão: usuário fixo admin, ADMIN_PASSWORD como secret (mínimo 12 caracteres, sem senha padrão), sessão de sete dias e botão Sair. Nenhum cadastro de usuários, MFA ou Cloudflare Access obrigatório. Access/RBAC anterior fica opcional apenas quando AUTH_MODE=access explicitamente configurado, para compatibilidade, não é requisito de implantação. Proteções essenciais automáticas: HTTPS em produção, cookie HttpOnly/Secure/SameSite, sessão revogável, proteção de origem e limitação de tentativas reutilizando ANALYTICS_LIMIT já previsto. Definir senha uma única vez via painel Cloudflare ou wrangler secret put ADMIN_PASSWORD --config wrangler.production.jsonc; não enviar senha por chat/Git. Para desenvolvimento local usar .dev.vars ignorado. A decisão substitui requisitos anteriores de Access/MFA e evita verificações manuais redundantes; não altera permissões externas de afiliados e WhatsApp. Não realizar novo ciclo de auditoria extensa como pré-requisito para piloto; testes automatizados essenciais continuam.

## Operação rápida — 0.19.0
Login único admin/senha, Access e MFA não obrigatórios. Configuração de produção padrão Worker maisbarato-ia, D1 maisbarato-ia-db e rate namespace 18374029 (alterável caso conflite). Gerador exige somente MB_D1_ID real quando nomes padrão são usados. Após acesso Cloudflare autorizado: criar D1, gerar config, aplicar migrations com npm run db:production, publicar com npm run deploy:production, definir ADMIN_PASSWORD como secret. Não executar remotamente sem autorização. /admin/setup centraliza endereço público, responsável, contato de privacidade e abertura/pausa da landing em D1, sem redeploy. Ativação exige pelo menos uma comunidade confirmada; integrações externas e transporte continuam independentes, não habilitados. Domínio posterior: vincular ao mesmo Worker e atualizar endereço público pelo painel. Não criar homologação nem novas auditorias extensas como condição do piloto. Verificação essencial automatizada permanece.

Implantação inicial (17/12/2026): workflow .github/workflows/deploy-initial.yml; resultado e URL no GitHub Actions. CI 0.19.0 aprovado. A publicação inicial não ativa operação comercial.

## Produção inicial — 17/12/2026, 07:14 MS
Worker maisbarato-ia publicado em https://maisbarato-ia.kbl-empresas.workers.dev (painel /admin). Código 0.19.0, SHA implantado ed79d8d465d2d19e5bd2ed78a77486270f7d7fa5, versão Cloudflare a312359e-7fdc-4cfa-8858-977d18795557. Run https://github.com/kblempresas-source/MaisBaratoIA/actions/runs/50039741410 concluído com sucesso: destino D1 conferido, 15 migrações, deploy com secret de senha e smoke real /health, landing, login, painel, configuração, logout e bloqueio de sessão encerrada aprovados. Usuário admin; senha definida pelo titular, nunca registrada em Git. Main não alterada; branch de trabalho publicada. Landing institucional disponível, comunidades públicas e integrações comerciais desativadas inicialmente; nenhum envio real. Próximo passo: titular acessar painel, cadastrar dados públicos e grupos próprios, configurar publicação; integrar provedores elegíveis e transporte permitido. Não provisionar outro Worker/D1, não reexecutar implantação inicial apenas para atualizar documentos. Custo real da conta não consultado.
