# Entrega e condições de ativação — 0.15.0
Versão de código 0.15.0 · commit d120175c358e91fec9cfe92b3a9863af56ba3d80 · [CI 49835361828](https://github.com/kblempresas-source/MaisBaratoIA/actions/runs/49835361828). CI integral aprovado (foundation, runtime local e Windows). A versão 0.14.0 teve CI integral aprovado (49834220506).

## Implementado localmente
A: landing, gestão de 18 presets, campanhas, analytics agregadas, configurações e Access/RBAC. B: catálogo, importação, histórico, score, comparação, IA baseada em evidência, busca Lomadee, prioridades. C: revisão, fila e agente exclusivamente simulados, DPAPI e GUI Windows, financeiro, importação de relatórios, candidato de link e consulta/conciliação Lomadee condicionados. D: CI, runtime local, scripts de configuração única, verificador de backup e gates. E: demanda, calendário, métricas básicas e estimativas. Nenhum ambiente remoto, credencial real, envio ou receita confirmada.

## Código/validação ainda independente quando possível
- Integrar automação editorial/comercial de ponta a ponta dentro da simulação, melhorar seleção de destinos e personalização segura; revisar concorrência, retenção, segurança e custo por operação.
- Completar adaptadores e relatórios quando houver contratos/esquemas oficiais acessíveis; integração Lomadee atual ainda necessita confirmar formato real, correspondência de canal, unidade e estados. Sincronização periódica e conciliação de conflitos ainda incompletas.
- Refinamento visual e ensaio de navegador móvel/desktop; testes de atualização de migrations, restauração, segurança, desempenho e falhas. Backup recorrente e recuperação operacionais não comprovados.
- RPA real é código não entregue; depende de modalidade autorizada. Simulador Tkinter não equivale à interação com WhatsApp. Não criar bypass.

## Configurações externas (concentrar no final, salvo bloqueio efetivo)
1. Conta Cloudflare, Worker/D1 únicos, subdomínio workers.dev, Access/MFA, credenciais protegidas, limites e orçamento. Domínio próprio opcional inicialmente.
2. Identificação empresarial e contato de privacidade; aviso revisado; convites reais dos grupos próprios, dois admins, segmentos e regras.
3. Contas e permissões de Shopee, Mercado Livre, Amazon, Magalu e Lomadee; API/escopo, retenção, uso em IA, links, relatórios e WhatsApp. Não assumir API disponível. Lomadee: canal, hosts, unidade e mapeamentos verificados.
4. Modelo e orçamento de IA, janela operacional e política comercial; confirmar custos e condições de uso.
5. Instalar e parear agente no PC, testar energia, rede e sessão Windows, comprovar modalidade de transporte permitida; validar operação real somente depois de implementação e autorização.
6. Aprovar implantação, smoke remoto, backup/restore, privacidade, piloto e métricas reais antes de ativar comercialmente.

Não é uma release pronta. Sem gastos ou agendamento de desenvolvimento. Próximas atividades devem partir de ESTADO-ATUAL.md e do HEAD real.

0.16.0: ciclo integrado de rascunhos e fila em laboratório implementado; permanece pendente automação comercial real e validação visual/segurança. Evidências em ESTADO-ATUAL.md.

0.17.0: navegação responsiva e testes de browser local adicionados; conferir resultado do CI. Auditoria geral, migração com dados existentes e recuperação operacional ainda pendentes.

## Decisão vigente 16/12/2026 — operação rápida (0.18.0)
O titular solicitou login básico, sem etapas extras de segurança. Login padrão: usuário fixo admin, ADMIN_PASSWORD como secret (mínimo 12 caracteres, sem senha padrão), sessão de sete dias e botão Sair. Nenhum cadastro de usuários, MFA ou Cloudflare Access obrigatório. Access/RBAC anterior fica opcional apenas quando AUTH_MODE=access explicitamente configurado, para compatibilidade, não é requisito de implantação. Proteções essenciais automáticas: HTTPS em produção, cookie HttpOnly/Secure/SameSite, sessão revogável, proteção de origem e limitação de tentativas reutilizando ANALYTICS_LIMIT já previsto. Definir senha uma única vez via painel Cloudflare ou wrangler secret put ADMIN_PASSWORD --config wrangler.production.jsonc; não enviar senha por chat/Git. Para desenvolvimento local usar .dev.vars ignorado. A decisão substitui requisitos anteriores de Access/MFA e evita verificações manuais redundantes; não altera permissões externas de afiliados e WhatsApp. Não realizar novo ciclo de auditoria extensa como pré-requisito para piloto; testes automatizados essenciais continuam.

## Operação rápida — 0.19.0
Login único admin/senha, Access e MFA não obrigatórios. Configuração de produção padrão Worker maisbarato-ia, D1 maisbarato-ia-db e rate namespace 18374029 (alterável caso conflite). Gerador exige somente MB_D1_ID real quando nomes padrão são usados. Após acesso Cloudflare autorizado: criar D1, gerar config, aplicar migrations com npm run db:production, publicar com npm run deploy:production, definir ADMIN_PASSWORD como secret. Não executar remotamente sem autorização. /admin/setup centraliza endereço público, responsável, contato de privacidade e abertura/pausa da landing em D1, sem redeploy. Ativação exige pelo menos uma comunidade confirmada; integrações externas e transporte continuam independentes, não habilitados. Domínio posterior: vincular ao mesmo Worker e atualizar endereço público pelo painel. Não criar homologação nem novas auditorias extensas como condição do piloto. Verificação essencial automatizada permanece.

## Produção inicial — 17/12/2026, 07:14 MS
Worker maisbarato-ia publicado em https://maisbarato-ia.kbl-empresas.workers.dev (painel /admin). Código 0.19.0, SHA implantado ed79d8d465d2d19e5bd2ed78a77486270f7d7fa5, versão Cloudflare a312359e-7fdc-4cfa-8858-977d18795557. Run https://github.com/kblempresas-source/MaisBaratoIA/actions/runs/50039741410 concluído com sucesso: destino D1 conferido, 15 migrações, deploy com secret de senha e smoke real /health, landing, login, painel, configuração, logout e bloqueio de sessão encerrada aprovados. Usuário admin; senha definida pelo titular, nunca registrada em Git. Main não alterada; branch de trabalho publicada. Landing institucional disponível, comunidades públicas e integrações comerciais desativadas inicialmente; nenhum envio real. Próximo passo: titular acessar painel, cadastrar dados públicos e grupos próprios, configurar publicação; integrar provedores elegíveis e transporte permitido. Não provisionar outro Worker/D1, não reexecutar implantação inicial apenas para atualizar documentos. Custo real da conta não consultado.
