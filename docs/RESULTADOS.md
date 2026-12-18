# Resultados: envios e cliques por grupo, fornecedor e anúncio (0.47.0)

**Onde:** painel `/admin/results` (menu Operação › Resultados), com período Hoje, 7 dias ou 30 dias (dias no horário de MS).

## Como mede
- Todo anúncio enviado pelo bot do Telegram leva no botão "Ver oferta" (e na prévia) o link `/o/<código>?g=<grupo>&c=tg`. O código são os 12 primeiros caracteres do hash do produto (`auto_ads.product_hash`).
- O Worker responde com 302 na hora para o link de afiliado gravado em `ad_links` (mesmo destino de antes). Código desconhecido vai para a landing; não há redirecionamento aberto.
- Conta 1 clique em `ad_stats_daily` (dia, código, grupo, canal). Não conta HEAD, robôs de prévia (TelegramBot, WhatsApp, crawlers) nem pré-carregamento; usa o mesmo limitador da landing (`ANALYTICS_LIMIT`, 20/min por IP, IP não é guardado).
- Cada envio com sucesso soma 1 em `sends` na mesma tabela. Retenção: 180 dias (`ad_links` pela última atualização).
- Sem origem pública (`site_settings.public_origin` ou `PUBLIC_ORIGIN`) o envio segue com o link direto, sem medição. Falha ao gravar o link também não bloqueia o envio.
- Entradas em grupos pela landing continuam em `analytics_daily` (`community_click`, `<grupo>@telegram` para Telegram) e aparecem na tabela Por grupo.

## Limites
- Mensagens enviadas antes da 0.47.0 apontam direto para a loja; os cliques delas não são contados (o painel mostra quantos envios estão nessa situação).
- Clique não é venda. Vendas e comissões ficam nos relatórios de cada fornecedor (Lomadee, Magalu, AliExpress).
- WhatsApp: quando houver transporte, usar `trackedLink(db,origin,ad,grupo,'wa')` de `src/results.js` no envio e `countSend` após sucesso.

## Conferência em produção
Workflow só leitura `results-check.yml` + `scripts/results-check.mjs` (dispara por push na branch de trabalho que os contém): imprime origem pública, landing, envios por grupo, links rastreados e cliques por anúncio.
