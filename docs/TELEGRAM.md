# Telegram — envio automático dos anúncios

**Decisão do titular, 18/12/2026:** o Telegram passa a ser um canal de distribuição ao lado do WhatsApp, com envio automático dos mesmos anúncios gerados pelo garimpo (`auto_ads`, visíveis em `/admin/daily-desk`). O WhatsApp continua sem envio automático.

## Por que o Telegram é automatizável
A [Bot API](https://core.telegram.org/bots/api) é oficial e gratuita. Um bot que é administrador de um grupo ou canal pode publicar texto e links com `sendMessage`, sem aprovação de modelos de mensagem. O bot só publica nos grupos e canais do próprio projeto; não lê nem coleta canais de terceiros (a restrição a scraping do Telegram continua valendo).

## Como funciona
- Código: `src/telegram.js`; migração `0031_telegram.sql` (tabelas `telegram_chats` e `telegram_sends`); painel `/admin/telegram`.
- A cada execução do cron (a cada 15 min, 8h–20h MS), depois do ciclo de anúncios, `telegramDispatch` envia cada anúncio vigente a cada grupo/canal do Telegram ligado à mesma comunidade e marcado como ativo.
- **Categoria por grupo:** cada grupo/canal do Telegram fica ligado a uma única comunidade e só recebe anúncios cuja lista de comunidades (definida no garimpo por `matchCommunities`, com as categorias incluídas/excluídas, fornecedor e faixa de preço de cada comunidade) inclui essa comunidade. Comunidade pausada não recebe nada. Ex.: anúncio de brinquedo para Mundo Infantil nunca vai ao grupo Casa & Utilidades.
- Um produto é enviado **uma vez por dia por destino** (chave `dia + product_hash + chat_id`). As renovações de preço do mesmo produto a cada 2h não geram nova mensagem.
- Só envia anúncios com pelo menos 10 min de validade restante, entre 7h e 22h (horário de MS), no máximo 20 mensagens por execução, com 1,1 s entre mensagens.
- Erro 429 (limite do Telegram) libera o anúncio para o próximo ciclo. Qualquer outro erro, incluindo tempo esgotado, fica registrado como falha e não é repetido, para nunca duplicar mensagem.
- Interruptor: `TELEGRAM_ENABLED=false` (var do Worker) desliga o envio sem remover o token. Sem `TELEGRAM_BOT_TOKEN`, ou fora de produção, nada é enviado.
- O token existe só como secret do Worker; nunca vai ao D1, ao Git, ao painel ou às mensagens de erro.

## Passo a passo do titular
1. No Telegram, falar com **@BotFather**, enviar `/newbot`, escolher nome (ex.: MaisBarato IA) e usuário terminado em `bot`. Guardar o token que ele devolve; **não colar o token em chats nem no repositório**.
2. Opcional no BotFather: `/setjoingroups` → Enable; `/setprivacy` → Enable (o bot não precisa ler conversas).
3. Criar os grupos ou canais (um por comunidade, como no WhatsApp). Recomendação: **canal** para ofertas (só administradores publicam) ou grupo com permissão de envio restrita a administradores.
4. Adicionar o bot a cada grupo/canal **como administrador**, com permissão de publicar mensagens.
5. No GitHub: Settings → Secrets and variables → Actions → New repository secret, nome `TELEGRAM_BOT_TOKEN`, valor = token do BotFather.
6. Rodar o deploy (workflow "Publicação MaisBarato IA"). O token vai como secret do Worker.
7. Em `/admin/telegram`: clicar **Detectar grupos e canais do bot** (o Telegram guarda essa informação por 24h; se algum não aparecer, envie uma mensagem no grupo ou adicione por `@canal`/id). Para cada destino, escolher a comunidade, marcar **Enviar anúncios automaticamente** e salvar. Usar **Enviar mensagem de teste** para conferir.
8. A partir daí, o envio é automático. **Enviar anúncios pendentes agora** força um envio imediato.

## Landing e painel
- Migração `0032_community_telegram.sql`: coluna `communities.telegram_url` (convite público `https://t.me/+código` ou `https://t.me/canal`).
- Painel: campo **Convite Telegram** no formulário de cada comunidade; em `/admin/telegram`, o botão **Usar este grupo como botão Telegram da landing** gera o convite pelo bot (`exportChatInviteLink`; o bot precisa da permissão de convidar usuários) e grava na comunidade. A página lista as comunidades ativas com e sem convite.
- Landing: comunidade ativa com convite mostra **Entrar no WhatsApp** e **Entrar no Telegram** (botão azul); sem convite, continua só o WhatsApp. O convite não aparece no HTML: o clique passa por `POST /entrar/<slug>` com `channel=telegram`, é medido como `community_click` com comunidade `<slug>@telegram` e redireciona para o t.me.
- A comunidade continua precisando do WhatsApp verificado para ficar ativa; grupo só no Telegram ainda não é suportado.

## Formato e repetição (0.45.3, pedido do titular 18/12)
- Mensagem do Telegram em HTML: título em negrito, preço antigo riscado ➜ preço atual, % OFF e economia, loja, "Publicidade · link de afiliado" e botão **🛒 Ver oferta**; a prévia do link mostra a foto do produto acima do texto.
- Sem ressalvas defensivas ("Atenção…", "Não é histórico…", "podem mudar"): o titular decidiu que o cliente decide a compra. Mantida só a identificação de publicidade/afiliado. O texto do painel (`auto_ads.payload`, usado no WhatsApp) segue o mesmo padrão: título, "De R$ X por R$ Y (N% OFF)", publicidade e link.
- Variações quase iguais (mesmas três primeiras palavras significativas do título, ex.: "Porta Perfume com Boneca …" em cores diferentes) vão uma só vez por grupo e dia (`telegram_sends.family`, migração 0033).

## Enviar anúncios agora (0.45.5, botão geral)
Botão em `/admin/daily-desk` (Preparar ofertas), também em `/admin/telegram`; rota `POST /admin/send-now`, código `src/distribution.js`. Roda o garimpo completo (Magalu e Lomadee) num ciclo manual próprio (`autoAdCycle(..., manual=true)`, slot `manual:<minuto>`), fora da agenda de 2h, e envia imediatamente a **todos os canais** de `CHANNELS`, ignorando a janela 7h–22h. Hoje: Telegram ativo; WhatsApp listado como canal e responde "transporte ainda não ativo" até o envio real existir (basta implementar o `send` dele). Continua valendo: limite diário de novos anúncios por grupo (3), chave diária por produto (não repete), uma variação por família e grupo por dia. O resultado aparece no topo da página, por canal.

## Ritmo do envio automático (0.48.2, pedido do titular 18/12)
Até 5 anúncios automáticos por grupo por dia, um em cada horário: **8h, 11h, 14h, 17h e 20h (MS)** (`SEND_SLOTS` em `src/telegram.js`). O cron roda a cada 15 min e, para cada grupo, só envia se o número de envios automáticos do dia for menor que o número de horários já abertos, no máximo 1 por execução, começando pelo anúncio mais novo. Se um horário passar sem anúncio disponível, ele é compensado no cron seguinte, sempre 1 por vez. Envios do botão "Enviar anúncios agora" são extras e não contam (`telegram_sends.manual`, migração 0037). A cota de anúncios novos do garimpo é 5 por grupo (migração 0036, outra frente).

## Limites
- O Telegram recebe apenas anúncios das comunidades elegíveis do garimpo (ativas, com convite e administração confirmados). Mapear um grupo do Telegram para uma comunidade inativa não gera envios.
- Não há imagem do produto ainda: a mensagem é o mesmo texto do painel, com prévia do link gerada pelo próprio Telegram.
