# Operação — versão 0.15.0
Versão de código 0.15.0 · commit d120175c358e91fec9cfe92b3a9863af56ba3d80 · [CI 49835361828](https://github.com/kblempresas-source/MaisBaratoIA/actions/runs/49835361828). CI integral aprovado (foundation, runtime local e Windows). A versão 0.14.0 teve CI integral aprovado (49834220506).

## Desenvolvimento local e CI
- Node 22.13+, Python 3.11+; Wrangler 4.173.1 fixado em package.json. `npm run check`, `npm test`, `python -m unittest discover -s agent`, `npm run test:runtime`. CI: foundation, runtime Wrangler local, Windows Agent.
- `npm run db:local` e `npm run dev`. D1 local com UUID placeholder e dados sintéticos, sem publicação de URL. Não usar config local para deploy. Access local simulado apenas para ensaio isolado.
- Repositório público, sem dados privados. Branch de trabalho e PR #1; main não recebeu o código. Atualizar estado e verificar CI a cada entrega coerente.

## Painel
/admin/setup centraliza gates; /admin comunidades, campanhas, métricas e programação; /admin/radar histórico/score; /admin/editorial revisão; /admin/queue simulação; /admin/priority estimativas; /admin/integrations importação e comparação; /admin/lomadee API e conciliação; /admin/commercial financeiro/desejos/calendário/permissões; /admin/hunt buscas; /admin/devices agente. Visitas/cliques são eventos agregados, não usuários únicos nem adesões. 18 presets e cinco provedores não representam vínculos reais.
Cloudflare Access nativo (ctx.access.aud/getIdentity) e allowlists admin/operator/read; acesso real ainda a testar. Sem bypass público. Rate limiter de analytics necessário em produção; sem binding a navegação continua, mas não grava eventos.

## Operação comercial
Landing disponível; abertura de comunidades depende de PUBLIC_LAUNCH, origem HTTPS e dados de privacidade. Programação America/Campo_Grande; regras individuais, limites de grupos, política de provedor e retenção. Cron comercial desativado inicialmente; manutenção de retenção pode ocorrer fora da janela quando trigger habilitado. Nenhuma coleta real até autorização, credenciais e flags. Scheduler implementado para Lomadee; demais importações autorizadas, não coleta automática. IA é opcional, reserva prévia e conciliação de custo, sem garantia de teto externo.
Lomadee: veja PROVEDORES.md. Links candidatos não viram vínculo automaticamente; pedidos conciliados apenas com unidade e mapeamento explícito por marca. Recebimento permanece dependente de extrato oficial. Relatórios padronizados importáveis até 30 eventos; não assumir sincronização externa periódica completa.

## Desktop Agent
Ver ../agent/README.md. CLI/GUI exclusivamente simulado local, sem WhatsApp, sem navegador/mouse/clipboard. Pareamento temporário e token revogável; DPAPI opcional Windows; inicialização no login; não usar auto-login ou senha em script. Lease de 120 segundos, revisão versionada, sem retry incerto, pausa global/grupo/dispositivo. Nenhum transporte real em produção. Validar sessão, rede e modalidade permitida antes de qualquer evolução de transporte.

## Implantação, dados e incidentes
Um Worker/D1 remoto, workers.dev primeiro, domínio próprio posterior. Ver IMPLANTACAO.md; sem homologação separada, sem deploy automático. Credenciais via secrets protegidos. Export/restore de backup somente em ambiente local isolado; `npm run verify:backup -- caminho.sql` testa SQL confiável. Backup periódico e RPO/RTO ainda precisam ser validados. Em falha, pausar operação, preservar evidências e evitar reenvio; não contornar restrições de plataforma. Nenhum gasto contratado. Configurações finais: PENDENCIAS-FINAIS.md.

## Ciclo comercial 0.16.0
/admin/pipeline (admin) reúne candidatos sintéticos elegíveis, rascunhos e estado de fila. Executar ciclo cria até dez rascunhos novos ou enfileira revisões aprovadas. Tom controlado (direto/técnico) e perfil do grupo mudam título, não fatos, ressalvas ou avisos. Revisão manual ainda obrigatória; rejeições preservadas. Apenas dev/test, nenhuma mensagem real; não instalar cron remoto para esse simulador.

## UX e segurança 0.17.0
Navegação compartilhada em todas as páginas admin. Chromium no CI usa Playwright 1.66.0 somente em teste, 360/768/1440 px e convite sintético interceptado. CSP permite o host exato chat.whatsapp.com apenas na landing para compatibilidade com redirects de formulário; admin mantém form-action self. Referrer same-origin evita referrer externo e preserva Origin nos formulários. POST exige Origin exato e Fetch Metadata same-origin quando presente. API exige Bearer exato. Nenhuma alteração no bloqueio de transporte real. Teste de browser não substitui validação real de convites ou auditoria completa.

## Decisão vigente 16/12/2026 — operação rápida (0.18.0)
O titular solicitou login básico, sem etapas extras de segurança. Login padrão: usuário fixo admin, ADMIN_PASSWORD como secret (mínimo 12 caracteres, sem senha padrão), sessão de sete dias e botão Sair. Nenhum cadastro de usuários, MFA ou Cloudflare Access obrigatório. Access/RBAC anterior fica opcional apenas quando AUTH_MODE=access explicitamente configurado, para compatibilidade, não é requisito de implantação. Proteções essenciais automáticas: HTTPS em produção, cookie HttpOnly/Secure/SameSite, sessão revogável, proteção de origem e limitação de tentativas reutilizando ANALYTICS_LIMIT já previsto. Definir senha uma única vez via painel Cloudflare ou wrangler secret put ADMIN_PASSWORD --config wrangler.production.jsonc; não enviar senha por chat/Git. Para desenvolvimento local usar .dev.vars ignorado. A decisão substitui requisitos anteriores de Access/MFA e evita verificações manuais redundantes; não altera permissões externas de afiliados e WhatsApp. Não realizar novo ciclo de auditoria extensa como pré-requisito para piloto; testes automatizados essenciais continuam.

## Operação rápida — 0.19.0
Login único admin/senha, Access e MFA não obrigatórios. Configuração de produção padrão Worker maisbarato-ia, D1 maisbarato-ia-db e rate namespace 18374029 (alterável caso conflite). Gerador exige somente MB_D1_ID real quando nomes padrão são usados. Após acesso Cloudflare autorizado: criar D1, gerar config, aplicar migrations com npm run db:production, publicar com npm run deploy:production, definir ADMIN_PASSWORD como secret. Não executar remotamente sem autorização. /admin/setup centraliza endereço público, responsável, contato de privacidade e abertura/pausa da landing em D1, sem redeploy. Ativação exige pelo menos uma comunidade confirmada; integrações externas e transporte continuam independentes, não habilitados. Domínio posterior: vincular ao mesmo Worker e atualizar endereço público pelo painel. Não criar homologação nem novas auditorias extensas como condição do piloto. Verificação essencial automatizada permanece.

## Landing 0.20.0
Visual tecnológico escuro exclusivo da página pública, vitrine 3D em SVG/CSS e exemplo fictício explícito; animações respeitam redução de movimento. Grupos reais continuam controlados pelo painel. Nenhuma oferta ou envio real é inferido. Atualizações do Worker reutilizam D1 e secrets.

## Landing 0.21.0
Hero centralizado, faixa de benefícios interna e fotos por categoria com licença Pexels e fonte em IMAGENS-LANDING.md. Grupos e links permanecem no D1, sem alteração. Mensagens temporárias de 24h foram configuradas pelo titular no WhatsApp; validade e histórico continuam independentes no sistema.
