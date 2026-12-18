# AliExpress como fornecedor de anúncios (0.46.0)

> **Em pausa (18/12/2026, 16h30):** o titular parou o cadastro porque o perfil de desenvolvedor no Open Platform não ficou como Affiliates (ver Ativação). O código continua publicado e desligado, porque não há secrets. Para retomar, siga a Ativação com uma conta nova.

Decisão do titular (18/12/2026): enquanto a Shopee não libera API, o AliExpress entra como fornecedor automático de anúncios.

## Regra obrigatória: só produtos do Brasil
Decisão do titular (18/12/2026): no AliExpress publicamos **somente produtos enviados do Brasil** (armazém local, selo "Do Brasil" / "Produtos Locais" no Portals). **Nunca importação.**
- O código descarta todo produto sem sinal explícito de origem Brasil na resposta da API (`shipsFromBrazil` em `src/aliexpress.js`, campos `ship_from_country` e equivalentes). Sem esse sinal, nada é publicado.
- A API pública de afiliados não documenta filtro de origem. Ao ligar as chaves, conferir no RESUMO do ciclo `stats.aliexpress.fields` (nomes dos campos que a API devolve) e `stats.aliexpress.notFromBrazil`. Se não houver campo de origem, a AliExpress segue sem publicar até achar uma fonte oficial com essa informação (ex.: promoção de produtos locais ou exportação "Vindo de: Brasil" do Portals).
- Não afrouxar esta regra sem nova decisão do titular.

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
   - **Atenção (FAQ oficial do Open Platform, conferido 18/12/2026):** o tipo de colaborador do perfil de desenvolvedor não pode ser trocado depois de aprovado, e só o tipo "Affiliates" usa a Affiliate API. A 1ª conta do titular ficou como Dropshipping (Affiliates API aparece "Unmet"). Solução oficial: novo e-mail e nova conta AliExpress, cadastrar essa conta no Portals, entrar no Open Platform clicando no logo AliExpress com a nova conta e escolher "Dropshipping/Affiliates Developer > **Affiliates Individual**". App Key, App Secret e Tracking ID vêm todos dessa nova conta.
3. Em Portals, criar um Tracking ID (ex.: `maisbarato`).
4. Cadastrar no GitHub (Settings > Secrets and variables > Actions): `ALIEXPRESS_APP_KEY`, `ALIEXPRESS_APP_SECRET`, `ALIEXPRESS_TRACKING_ID`.
5. Rodar o deploy. Sem os três secrets o AliExpress fica desligado; `ALIEXPRESS_ENABLED=false` desliga mesmo com secrets.
6. Conferir no RESUMO do ciclo (`stats.aliexpress`): `queries`, `candidates`, `links`, `errors`, `lastError`.
