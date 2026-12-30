# Shopee como fornecedor principal de anúncios (0.47.0)

Decisão do titular (18/12/2026): a Shopee será o maior foco, pelo volume. A integração fica pronta e **desligada** até a Shopee liberar a API de afiliados.

## Como funciona
- `src/shopee.js` usa a Open API oficial de afiliados da Shopee Brasil: `POST https://open-api.affiliate.shopee.com.br/graphql`, cabeçalho `Authorization: SHA256 Credential=<AppId>, Timestamp=<segundos>, Signature=<sha256(AppId+Timestamp+corpo+Secret)>`.
- Busca: `productOfferV2(keyword, sortType:2 = mais vendidos, limit:50)`, 3 buscas em português por ciclo, em rodízio por família de grupos (cozinha, casa, ferramentas, carro, moto, pet, fitness, infantil, roupa infantil, fones, gamer, maquiagem, perfume, tênis, vestido, bolsa, relógio).
- Preço conferido na hora pela API. Só entra produto com preço único (faixa de variações "a partir de" é descartada), desconto da loja (`priceDiscountRate`) entre 20% e 85% e de pelo menos R$ 10, 50+ vendas, nota 4,5+, comissão maior que zero e oferta válida por mais de 30 minutos. O preço "de" é calculado pelo desconto informado pela Shopee.
- Link próprio: `generateShortLink` com o link canônico do produto e sub IDs `maisbaratoia` + segmento (aparecem no relatório de conversões da Shopee). Se falhar, usa o `offerLink` da própria conta.
- Classificação pelo título no grupo certo, cota diária por grupo, nada de repetir produto no mesmo dia. Anúncio vale até 2h (ou até o fim da oferta, se antes).
- Ordem no ciclo: Magalu, **Shopee**, Lomadee, AliExpress. A Shopee usa a cota dos grupos antes da Lomadee e do AliExpress.
- Os anúncios vão para `auto_ads`, aparecem em `/admin/daily-desk` com provedor `shopee` e seguem para o Telegram como os demais. A central mostra "Shopee: ligada/desligada".
- Os 9 grupos originais já aceitam Shopee no filtro de provedor (`lomadee,magalu,shopee`, migração 0027).

## Ativação
1. No Shopee Affiliate (affiliate.shopee.com.br), com a conta aprovada, pedir acesso à Open API (menu Open API) e copiar **AppId** e **Secret**.
2. Cadastrar no GitHub (Settings > Secrets and variables > Actions): `SHOPEE_APP_ID` e `SHOPEE_APP_SECRET`.
3. Rodar o deploy. Sem os dois secrets a Shopee fica desligada; `SHOPEE_ENABLED=false` desliga mesmo com secrets.
4. Conferir no RESUMO do ciclo (`stats.shopee`): `queries`, `examined`, `variants`, `candidates`, `links`, `fallbackLinks`, `errors`, `lastError`.

## Erros da API
`shopee_10020` assinatura/credencial/horário, `shopee_10030` limite de chamadas, `shopee_10035` conta sem acesso à Open API, `shopee_11001` parâmetro. Em 10020, 10030 e 10035 o ciclo para de chamar a Shopee até o próximo ciclo.

## Calibragem
Constantes no topo de `src/shopee.js` (`SHOPEE_MIN_PCT`, `SHOPEE_MIN_CENTS`, `SHOPEE_MIN_SALES`, `SHOPEE_MIN_RATING`, `searches`). Ajustar com base nos primeiros ciclos reais.
