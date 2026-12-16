# Estado atual — 16/12/2026

## Checkpoint vigente — 0.17.0
Código 0.17.0 na branch de desenvolvimento, CI desta revisão a conferir. Versão 0.16.0 integralmente aprovada: https://github.com/kblempresas-source/MaisBaratoIA/actions/runs/49836348091 . Navegação administrativa compartilhada, layout responsivo e acessibilidade, CSP específica para redirecionamento de convites na landing, CSRF com Fetch Metadata, autenticação Bearer estrita, bloqueio de identificadores reservados e remoção de homolog do transporte. Smoke Chromium local com três larguras e convite sintético interceptado adicionado ao CI (dependência somente de teste). Próximo: verificar browser CI, auditoria adicional e testes de recuperação/migração. Nenhuma implantação ou envio real.

## Checkpoint anterior consolidado — 16/12/2026
Versão de código 0.15.0 · commit d120175c358e91fec9cfe92b3a9863af56ba3d80 · [CI 49835361828](https://github.com/kblempresas-source/MaisBaratoIA/actions/runs/49835361828). CI integral aprovado (foundation, runtime local e Windows). A versão 0.14.0 teve CI integral aprovado (49834220506).
Branch `feat/bloco-a-fundacao` · PR #1 draft; main não recebeu essas entregas. Documentação consolidada 1.2.4 (README, AGENTS, prompt, especificação, arquitetura, operação, implantação, provedores, decisões, pendências e agente). Histórico abaixo preservado; versões e propostas antigas não prevalecem. Consulte DECISOES.md e PENDENCIAS-FINAIS.md antes de retomar.
**Próximo desenvolvimento:** pipeline comercial integrado em simulação, priorização e personalização editorial sem alegações livres, conciliação de conflitos e busca/relatórios sob permissões, hardening, UX e testes de atualização/backup. Não começar de novo. Não há agendamento de desenvolvimento, deploy remoto, homologação separada ou gastos; nenhuma credencial real solicitada neste ciclo. Transporte real não implementado. O agente está na versão própria 0.14.0.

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

## Decisão vinculante v1.2.3 — ambiente único e domínio (16/12/2026)
O titular decidiu não manter ambiente Cloudflare de homologação separado. Esta decisão prevalece sobre referências anteriores a homolog, staging e D1 duplicado. Manter desenvolvimento local, CI com dados sintéticos, testes de integração no runtime local, revisão de segurança, backup e smoke tests. Implantar um único Worker e D1 quando a configuração Cloudflare estiver disponível, inicialmente em workers.dev (nome/subdomínio reais a definir), com efeitos comerciais desativados até validação; não criar segundo ambiente remoto. Antes de liberar público, validar Access exclusivamente nas rotas administrativas, proteção de APIs de dispositivo, privacidade, limites de custo e ausência de acesso por rotas alternativas; desativar previews públicos. Depois vincular domínio próprio ao mesmo Worker e banco, atualizar URL canônica, campanhas, allowlists, política Access e configuração do agente, validar HTTPS e redirecionamento/remoção segura da rota antiga. Não exigir compra de domínio para desenvolver. Evitar hardcode de host, não alterar visibilidade pública do GitHub, não provisionar ou contratar sem autorização. A retirada de homologação não remove testes nem gates do Bloco D. Usar dados sintéticos apenas local/CI; não executar testes destrutivos no banco real. As cinco fases e a estratégia WhatsApp permanecem. Referências oficiais: https://developers.cloudflare.com/workers/configuration/routing/workers-dev/ ; https://developers.cloudflare.com/workers/configuration/routing/custom-domains/ ; https://developers.cloudflare.com/workers/configuration/cloudflare-access/.

- Próximas entregas independentes: concluir regras/editorial e importação, adaptadores e orçamento IA, autenticação e agente local simulado, finanças e métricas, segurança, testes runtime local, scripts de implantação única e checklist de configuração. Desenvolvimento presencial, sem agendamento. A versão 0.3.0 continua parcialmente implementada; nenhum recurso remoto provisionado.

## 0.4.0 — financeiro, crescimento e controles comerciais
- CI da revisão documental v1.2.3 run 49826412244 concluído com sucesso. Adicionados registros de comissão por eventos de estado, despesas e saldo, demanda manual, calendário, política por provedor, base de revisão editorial e reserva de orçamento IA. Sem API externa, sem faturamento real automatizado; reservas são internas, não teto de fatura. Revisão editorial ainda sem interface própria. CI da entrega a verificar. Próximo: agente simulado, API de dispositivo, adaptadores de importação e checklist de deploy único.

## 0.5.0 — API de dispositivo e agente local
- Pareamento aleatório de uso único e expiração, credenciais armazenadas como hash, heartbeat, revogação/pausa, lease vinculada a dispositivo, endpoints com limite de corpo e transporte exclusivamente simulado. Agente Python padrão, teste unitário, bloqueio de redirecionamento e HTTP não local. Não controla WhatsApp, não executa RPA real, não persiste credencial e não inicia com Windows ainda. CI desta revisão a conferir.

## 0.6.0 — provedores, comparação e IA controlada
- CI 0.5.0 run 49827635822 aprovado, incluiu testes Python. Cinco adaptadores de importação padronizada, cliente de consulta de catálogo Lomadee por endpoint oficial (desativado, sem teste real), exigência de autorização de retenção antes de persistir dados reais, registro de link oficial e host permitido, equivalência confirmada e comparação por total recente. IA Workers AI opcional, reserva prévia e resposta limitada a ordenar evidências verificadas; sem chamadas reais e sem aprovação automática. Cadastro de provedores não equivale a integração final. Mercado Livre declara API de afiliados indisponível; Amazon restringe rastreamento de preço e cache; não criar API fictícia ou habilitar coleta sem aprovação. Shopee, Magalu e Amazon ainda dependem de contrato/esquema e permissões específicas. Sem implantação.

## 0.7.0 — preparação de operação e validação de runtime
- CI 0.6.0 run 49828312452 aprovado. Adicionados proteção DPAPI, instalação/remoção de inicialização no login Windows, testes Windows, smoke do runtime Wrangler local, geração de config de ambiente único e runbook de implantação. PUBLIC_LAUNCH protege a abertura comercial enquanto faltam configurações. Sem credenciais ou deploy. Conferir CI runtime novo; tarefas Windows reais e Access remoto não testados. Permanecem pendentes conectores completos, scheduler, IA mais ampla, revisão editorial e transporte real, segurança e validação final.

## 0.8.0 — scheduler e políticas de retenção
- CI 0.7.0: job foundation e Windows passaram; runtime aplicou oito migrations e verificou rota pública/negação admin, falhou segunda instância por conflito de porta; correção em 49e03afc56936ea8aeea24fde0f26e1d7492559c. Verificar CI posterior. Scheduler de busca Lomadee com lock, janela e opt-in desativado, manutenção de retenção, campos de política, conciliação manual de reserva IA e tela Garimpo. Sem cron implantado, sem API ativa. Permissões e prazo de retenção reais devem ser comprovados.

## 0.9.0 — revisão editorial, acesso e lançamento
- Smoke corrigido em 49e03afc56936ea8aeea24fde0f26e1d7492559c: CI run 49829015090 aprovado. Adicionados papéis admin/operator/read, revisão por comunidade e validações de aprovação, regras de retenção para histórico consultado, origem canônica, sitemap, favicon e bloqueio de CTA até privacidade configurada, verificador de backup SQL local. CI final a conferir. Ainda não há ambiente Cloudflare real, credenciais, API validada com conta, transporte real nem vendas; não chamar release de pronta para produção.

## Checkpoint verificado — 0.9.0
- Commit de código c8c7cbf74f7139b6ba18c4d2a7db9e845013a5a7, CI 49829727777 concluído com sucesso: foundation 33/33 Node, 5 casos Python (1 específico de Windows ignorado no Linux), Windows 5/5, runtime Wrangler local com nove migrations e smoke aprovado. https://github.com/kblempresas-source/MaisBaratoIA/actions/runs/49829727777
- Versões 0.4.0 a 0.9.0 implementadas nesta execução, PR #1 segue draft. Não confundir cobertura local/CI com implantação real. Nenhuma infraestrutura contratada, conta acessada ou mensagem enviada; repositório permanece público.
- Limitações de implementação: conectores de coleta e comissões dos demais programas ainda não completos, geração de links por API não entregue, RPA real não entregue, IA limitada a rascunho baseado em evidências, indicadores reais não medidos. Não tratar essas lacunas como mera configuração. As validações externas exigem contratos/esquemas autorizados, contas e ambiente do titular. Próximo trabalho deve partir deste checkpoint, sem repetir o que já passou no CI. Não criar agendamento de desenvolvimento.

## 0.10.0 — revisão vinculada à fila
- Fila simulada exige revisão aprovada, usa conteúdo revisado e versão fixa; revogação/edição invalida claim e confirmação. Migration cancela fila legada sem revisão, leases legados ficam incertos. Ação em lote enfileira até 10 revisões, sem efeitos reais. Teste integrado revisão→fila→API de dispositivo→confirmação simulada; CI a conferir. Sem agendamento de desenvolvimento ou provisionamento.

## 0.11.0 — configuração inicial e importação de comissões
- Tela /admin/setup com status dos vínculos e gates, sem exibição de secrets; importação de relatório padronizado com validação, deduplicação e conflitos preservados; permissão de relatórios obrigatória em produção. CI a conferir. Importação por API e transporte real permanecem pendentes.

## 0.12.0 — priorização comercial
- CI 0.11.0 run 49831611772 concluído com sucesso. Termos de comissão por observação, base, taxa, teto, evidência, prazo, revisão e controle de versão; estimativa bruta por venda sem inferir conversão ou rentabilidade líquida. Ranking preserva elegibilidade, score e confiança antes de critérios comerciais. Demandas compatíveis e painel protegido. Termos reais exigem permissões. Migration 0011, CI a conferir.

## 0.13.0 — Lomadee links e pedidos
- CI 0.12.0 run 49832187618 aprovado. Cliente REST oficial de pedidos, canais e encurtador; criação de candidato por canal, reserva de tentativa, bloqueio de duplicidade/ambiguidade, snapshots de pedidos e tela de consulta, flags desativadas. Schema de encurtamento consultado via espelho OpenAPI, página oficial indisponível. Testes mock e migration 0012; CI a verificar. Não confundir snapshots com comissões recebidas; falta validar unidade, estados, formato do canal e resposta com conta real. Não houve envio ou consulta real.

## 0.14.0 — simulador gráfico local do agente
- CI 0.13.0 run 49832921386 concluído com sucesso. Agente GUI Tkinter com modo demo offline e modo conectado local via DPAPI, validação estrita de destino e conteúdo na janela própria, lease, pausa local e integração com a confirmação simulada. API inclui slug de comunidade, sem convite ou credencial. Script de inicialização opcional gráfica e testes de divergência, expiração e janela própria Windows. CI desta versão a conferir. Não controla aplicativos de terceiros, nem implementa RPA real; envio comercial continua bloqueado. Sem deploy ou custos.

## 0.15.0 — conciliação Lomadee
- CI 0.14.0 run 49834220506 aprovado integralmente. Regras explícitas por marca, estados exatos e unidade comprovada; conciliação após consulta ou manual de snapshot, opt-in desligado por padrão; eventos financeiros idempotentes, conflitos preservados, sem inferir recebimento. Migration 0013. CI 0.15.0 a verificar. Nenhuma chamada externa, implantação ou gasto realizado.

## 0.16.0 — ciclo comercial integrado em laboratório
- CI documental 1.2.4 run 49835903953 aprovado. Novo /admin/pipeline integra ranking, candidatos sintéticos, rascunho personalizado por perfil/tom controlado e enfileiramento de revisões aprovadas. Sem aprovação automática, sem reescrever rejeições, produção bloqueada; lotes limitados, versões e observação vigente verificadas, teste integrado até confirmação simulada. CI desta revisão a conferir. Nenhuma coleta/entrega real.
