# Estado atual — 16/12/2026

## Bloco A — primeira entrega de código (0.1.0)
- Titular autorizou início do desenvolvimento e manutenção do repositório público até finalização.
- Branch feat/bloco-a-fundacao: Worker com landing server-rendered mobile-first e catálogo de grupos ativos, validação e redirecionamento de convites, eventos agregados, painel protegido por contexto Cloudflare Access, edição/criação de comunidades, cinco provedores pré-cadastrados, configuração de janela e orçamento, auditoria, migrations/seeds e testes Node/SQLite. Sem dados reais, sem dependências runtime, sem efeitos externos.
- Testes e CI devem ser comprovados pelo resultado do GitHub; não presumir sucesso. Homologação Cloudflare, verificação visual, proteção de abuso, privacidade final, RBAC, campanhas/UTMs completas e critérios adicionais do Bloco A ainda pendentes.
- Blocos B, C, D, E não iniciados. Nenhum Worker, D1, cron, IA, agente Windows, integração afiliada ou envio real provisionado nesta entrega.
- Decisões vinculantes v1.2.2: WhatsApp único canal, PC Windows dedicado, dois admins, stack RPA candidata Python/Pywinauto/PyAutoGUI; envio real condicionado à modalidade permitida, simulador default, fallback assistido opcional. Shopee, Mercado Livre, Amazon, Magalu e Lomadee; integração gradual. Divulgação externa manual via landing.
- Próximo passo: conferir CI, concluir gates de A e configurar homologação isolada. Credenciais, convite real, domínio, horário definitivo e permissões Cloudflare são dependências externas; continuar tarefas independentes.
- Sem alteração da visibilidade nem contratação. Nenhuma receita ou venda medida.

## Ciclo de continuidade autorizado
- Titular autorizou execução iterativa sem interrupções para tarefas independentes: ler checkpoint e CI → implementar → testar → revisar → corrigir → registrar evidências → repetir. Consolidar solicitações de credenciais e definições no final; não declarar integração/teste real sem evidência.
- Primeiro CI: run 49821932810, commit 891c0c7839e81618f916913e7eecf8d6f4c718ae, 7/7 testes aprovados (SQLite adaptado, sem runtime Cloudflare).
- Entrega A 0.1.1: gestão de campanhas, URLs institucionais, atribuição por códigos ativos, regras adicionais por comunidade e proteção de escrita de analytics em produção. CI desta revisão ainda deve ser consultado. Próximos ciclos: fechar gates independentes de A, criar motor B com importações autorizadas/simuladas e testes, C com agente e simulador, preparar D/runbooks e E/indicadores. Não provisionar, enviar ou gastar sem configuração e autorização; não alterar visibilidade.

## Continuação presencial na conversa — B 0.2.0
- Agendamento desativado a pedido do titular. Ciclos de implementação na conversa, sem tarefas recorrentes.
- CI da correção A (98540dd09dafbb6f4f8d3ca0d550672c6dcbcd87, run 49822913477): concluído com sucesso. Homologação real de A continua pendente.
- B: migrations de catálogo/observações/analyses, importação manual autorizada (dev/homolog somente simulada), histórico conservador por variante/vendedor/condição e custo total, score/ confiança separados, filtros de elegibilidade por grupo e janela, rascunho editorial e Radar protegido. Análises calculadas sob demanda, tabela preparada para persistência futura. Não há links de afiliados, coleta externa nem IA real. Nova execução CI a conferir.
- Próximas lacunas: ingestão em lotes/adaptadores por provedor, persistência/versionamento de análises e aprovação, orçamento IA e scheduler, C fila/agent/financeiro, D testes runtime/segurança, E indicadores. Não depender de credenciais para partes simuladas. Sem deploy, gastos ou alteração de visibilidade.

## C — fila simulada 0.3.0
- CI B (b5bf4f1e7feaef3c93d431268eb9131475438b9b, run 49824130433): 15 testes, 15 aprovados, 0 falhas, checagem de sintaxe OK.
- C: migration de outbox e eventos, enqueue idempotente por observação/comunidade, lease de execução exclusiva, expiração, cooldown e teto por grupo, confirmação exclusivamente simulada, estado incerto sem reenvio, cancelamento, pausa e revalidação de versões. Interface administrativa integrada ao Radar. Produção bloqueada para simulador. Nenhuma conexão externa. CI desta revisão a conferir.
- Faltam API de dispositivo, agente Windows com transporte simulado, reconciliação/telemetria, finanças, segurança e homologação real. A fila não publica WhatsApp nem confirma venda. B ainda exige adaptadores oficiais, aprovação editorial e geração de links/IA.
