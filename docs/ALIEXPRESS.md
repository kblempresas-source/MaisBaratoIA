# AliExpress como fornecedor de anúncios (0.46.0)

Decisão do titular (18/12/2026): enquanto a Shopee não libera API, o AliExpress entra como fornecedor automático de anúncios.

## Como funciona
- `src/aliexpress.js` chama a API oficial de afiliados (`aliexpress.affiliate.hotproduct.query`, gateway `https://api-sg.aliexpress.com/sync`, assinatura HMAC-SHA256) com `target_currency=BRL`, `target_language=PT`, `ship_to_country=BR` e o nosso `tracking_id`.
- A cada ciclo do garimpo (2h) faz 2 buscas em português, em rodízio por família de grupos (cozinha, casa, ferramentas, carro, pet, fitness, infantil, gamer, fones, beleza, relógio, bolsa).
- Regras mantidas: preço em reais conferido na hora pela API, desconto de pelo menos 20% e R$ 10 sobre o preço original da loja (descontos acima de 85% são descartados), produto com 20+ vendas e avaliação de 90%+, link de afiliado próprio (`s.click.aliexpress.com`, gerado com o nosso tracking ID), classificação pelo título no grupo certo, cota diária por grupo e nada de repetir produto no mesmo dia.
- Os anúncios vão para a mesma tabela `auto_ads`, aparecem em `/admin/daily-desk` com provedor `aliexpress` e seguem para Telegram como os demais.
- Roda depois de Magalu e Lomadee, usando a cota que sobrar em cada grupo.
- Grupos com filtro de provedor preenchido só recebem os provedores marcados; deixe o filtro vazio para receber AliExpress.

## Ativação
1. Criar conta no AliExpress Portals (portals.aliexpress.com) e obter aprovação.
2. Em Portals: Ferramentas > API, solicitar acesso; no Open Platform (openservice.aliexpress.com) criar o app do tipo Affiliates e copiar App Key e App Secret.
3. Em Portals, criar um Tracking ID (ex.: `maisbarato`).
4. Cadastrar no GitHub (Settings > Secrets and variables > Actions): `ALIEXPRESS_APP_KEY`, `ALIEXPRESS_APP_SECRET`, `ALIEXPRESS_TRACKING_ID`.
5. Rodar o deploy. Sem os três secrets o AliExpress fica desligado; `ALIEXPRESS_ENABLED=false` desliga mesmo com secrets.
6. Conferir no RESUMO do ciclo (`stats.aliexpress`): `queries`, `candidates`, `links`, `errors`, `lastError`.
