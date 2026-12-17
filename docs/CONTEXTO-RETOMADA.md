# MaisBarato IA — contexto de retomada

## Diagnóstico de marcas Lomadee — 17/12/2026
[Run 50069881032](https://github.com/kblempresas-source/MaisBaratoIA/actions/runs/50069881032) concluído; consultas somente leitura canais e marcas HTTP 200. Uma correspondência Shopee, rede ativa, zero correspondências entre canais da marca e canal ativo cadastrado; zero canais ativos com WhatsApp no nome. Consulta campanhas HTTP 504, não interpretar como ausência ou proibição. Titular deve confirmar/cadastrar canal WhatsApp em Meus canais, tipo Redes Sociais conforme guia oficial https://www.lomadee.com.br/pt-br/blog/como-ser-um-afiliado-lomadee-guia-completo-para-comecar-do-zero ; verificar condições específicas da marca, retenção e custos. Nenhuma geração de link, coleta persistida, ativação comercial ou novo deploy. API direta Shopee segue aguardando aprovação.


## Lomadee — conexão real validada, 17/12/2026 09:56 MS
[Deploy 50069368964](https://github.com/kblempresas-source/MaisBaratoIA/actions/runs/50069368964), SHA d4e024467353f5afe4ecbd6d5a6b525ccb954fab: API canais e catálogo HTTP 200; 1 canal retornado e ativo; amostra de 10 produtos, 10 variantes normalizáveis. Secret LOMADEE_API_KEY vinculado ao Worker, versão Cloudflare edbe3b26-f877-4fd7-a580-5a210a9c3ced; /health 0.22.0 e smoke remoto aprovados, 54/54 testes Node. Diagnóstico executado no runner, não é coleta pelo Worker. Nenhum produto persistido, link gerado ou envio. Flags comerciais permanecem desativadas. Próximo: identificar canal/campanhas elegíveis e permissões comerciais, validar retenção e custo antes da coleta. Shopee aguarda aprovação de API. Não solicitar novamente chave Lomadee.


## Checkpoint comercial — 17/12/2026
17/12/2026: titular informou solicitação de API Shopee pendente de resposta; conta Lomadee criada e secret LOMADEE_API_KEY cadastrado no GitHub. Diagnóstico somente leitura de canais e catálogo, sem armazenamento de dados brutos; publicação do secret no Worker condicionada ao sucesso. Não ativar coleta, cron, links, pedidos, IA ou envio até política e configuração comercial. Próximo: conferir resultado do workflow, canal ativo, marcas/campanhas, retenção e autorização.
Revisão 1.2.5 · 17/12/2026 · TOORU
Leia este arquivo primeiro em novo chat ou outra IA. Verifique HEAD, CI e produção ao vivo. Este resumo, DECISOES.md e ESTADO-ATUAL.md prevalecem sobre especificações históricas.

## Estado atual
- Repositório https://github.com/kblempresas-source/MaisBaratoIA ; branch feat/bloco-a-fundacao ; PR #1. Main não representa produção. Repo público por decisão do titular; nunca versionar dados privados, convites ou secrets.
- Site https://maisbarato-ia.kbl-empresas.workers.dev ; painel /admin, configuração /admin/setup, health /health. Worker maisbarato-ia e D1 maisbarato-ia-db únicos, 15 migrations aplicadas. Sem homologação remota.
- Produção 0.22.0 confirmada em 17/12/2026 às 08:55 MS: SHA ca4d5239f89cf402dbb81852bbbb7bd99e908f9a, Cloudflare versão 475072e4-3979-416f-9256-a7de7e455ca1, [deploy 50057802932](https://github.com/kblempresas-source/MaisBaratoIA/actions/runs/50057802932) sucesso, 54/54 Node e smoke remoto aprovados. [CI 50057802753](https://github.com/kblempresas-source/MaisBaratoIA/actions/runs/50057802753) integralmente aprovado, inclusive Chromium e Windows. A falha de medição mobile da 0.21.0 foi resolvida no teste com reduced-motion antes da asserção.
- Login admin/senha definida pelo titular; sessão 7 dias, sem Access/MFA obrigatório. Secrets GitHub CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, MB_D1_ID, ADMIN_PASSWORD já configurados. Não pedir valores novamente.
- Domínio pretendido maisbaratoia.com.br; vínculo e DNS não confirmados. Configuração pública editável no painel.
- Landing dark/verde, texto centralizado, radar esquerdo, oferta 3D fictícia à direita, faixa integrada, fotos Pexels para 18 temas. 0.22.0 remove do hero “Inteligência para suas compras”, “Acesso gratuito”, “Sem cadastro”, “Você escolhe o tema”. Preservar CTA, título, faixa e oferta. Fontes em IMAGENS-LANDING.md; carregamento individual real ainda não comprovado.
- Titular informou nove grupos criados e convites cadastrados, temporárias 24h em todos: Premium, Achadinhos até R$ 50, Ofertas Imperdíveis, Esporte & Fitness, Mundo Pet, Mundo Infantil, Moda & Estilo, Automotivo, Casa & Utilidades. Não pedir links novamente. Publicação, status ativo e segundo admin ainda não verificados.

## Modelo de negócio e decisões
A IA pesquisa. Você economiza. Curadoria gratuita, monetização por comissões, sem checkout próprio. Agentes selecionam ofertas prontas, não ferramenta de busca para visitante. WhatsApp único canal, grupos próprios opt-in, dois admins por grupo, divulgação institucional manual em grupos de terceiros. Não enviar ofertas a grupos alheios. Temporárias não substituem validade/histórico/cooldown internos. Não inventar preços, histórico, descontos ou comissões. Cinco provedores: Shopee, Mercado Livre, Amazon, Magalu, Lomadee se gratuita/viável. Titular possui contas Shopee/ML segundo relato anterior. Outros status a confirmar. API, canal, retenção, IA e relatórios exigem autorização. Sem contratação sem aprovação; referência inicial R$100/mês, não compromisso. Janela editável 07–22 America/Campo_Grande; propostas 3 ofertas/dia/grupo, 60min intervalo, 72h cooldown; regras reais do painel prevalecem. Piloto 30 dias desde primeiro envio real.

## Código entregue versus operação
JS ESM/SSR Worker, D1, Node 22.13+, Wrangler 4.173.1, Python 3.11+ Windows DPAPI/Tkinter. Landing, campanhas, analytics agregados, catálogo/histórico/score, confiança e comissão separadas, comparação, revisão editorial, fila simulada, prioridades, desejos/calendário/financeiro, importação de relatórios, IA opcional baseada em evidências, Lomadee catálogo/links candidatos/pedidos/conciliação por regras e agente simulado. Painéis /admin/radar, /admin/editorial, /admin/pipeline, /admin/queue, /admin/priority, /admin/integrations, /admin/lomadee, /admin/commercial, /admin/hunt, /admin/devices, /admin/setup.
Shopee/ML/Amazon/Magalu: importação padronizada, API real não entregue. Lomadee: cliente implementado, conta/escopos/custos/respostas/unidade/estados reais a validar. Não infere recebimentos. Agente só simula em janela própria/CLI, não controla WhatsApp. Transporte real não implementado; não é mera flag. Nenhuma venda, consulta de afiliados ou envio real comprovados. Não contornar restrições.

## Próximo passo
1. Conferir HEAD e /health ao retomar; 0.22.0 já publicada e validada. Não repetir implantação inicial.
2. Confirmar visibilidade dos nove grupos e publicação em /admin/setup, sem expor convites; domínio próprio no mesmo Worker quando solicitado.
3. Iniciar Shopee/ML por via oficial com contas existentes; verificar contratos atuais, não inventar endpoints. Se API indisponível, importação/link oficial permitido; Lomadee alternativa condicionada.
4. Completar ciclo real e transporte permitido, instalação do agente quando aplicável, primeiro envio real verificado sem duplicidade. Piloto só após isso.
5. Medir aquisição, adesões verificáveis, comissões e custos. Melhorias não bloqueadoras: relatórios periódicos, conflitos, desempenho e recuperação.

## Continuidade
Titular prefere ChatGPT, sem Claude/agendamento de desenvolvimento; outra IA somente por decisão dele. Respostas objetivas: entrega, testes, pendência, intervenção. “Prossiga” = executar passo viável, não repetir plano. Não pedir informação fornecida. Priorizar operação rápida, login básico, testes essenciais automáticos, não auditorias repetitivas. Não prometer trabalho assíncrono. GitHub fonte de verdade; preservar D1, variáveis, secrets, bindings, dados, branch; não force-push, merge main ou mudar visibilidade sem decisão.
Testes npm run check, npm test, python -m unittest discover -s agent, npm run test:runtime. Workflow .github/workflows/deploy-initial.yml (Publicação MaisBarato IA) atualiza mesmo Worker com --keep-vars, preflight, migrations e smoke; dispara ao alterar o próprio workflow na branch ou dispatch quando disponível. Não publicar só documentação. Alinhar package.json, /health e scripts/deploy-smoke.mjs em nova versão. Atualizar contexto e estado após entregas.

## Referências
[Estado](ESTADO-ATUAL.md) · [Decisões](DECISOES.md) · [Pendências](PENDENCIAS-FINAIS.md) · [Operação](OPERACAO.md) · [Implantação](IMPLANTACAO.md) · [Provedores](PROVEDORES.md) · [Imagens](IMAGENS-LANDING.md) · [Arquitetura](ARQUITETURA-HIBRIDA-E-OPERACAO.md) · [Especificação](ESPECIFICACAO-MESTRE.md) · [Prompt](../PROMPT-MESTRE.md) · [Agente](../agent/README.md).
