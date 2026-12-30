# Categoria dos anúncios: regra + IA da Cloudflare (0.49.0)

**Problema (18/12):** "Blocos de Montar Mega Bloks Bolsa de Construção - Mattel" (Magalu) foi enviado ao grupo Moda & Estilo. A classificação era só por palavra-chave no título: a única palavra reconhecida foi "bolsa", e o departamento oficial da Magalu (Brinquedos) só era usado quando o título não tinha palavra nenhuma.

**Correção em três camadas**
1. Regras (`src/lomadee-product.js`): termos de brinquedo (blocos de montar, Mega Bloks, Hot Wheels, Barbie, pista, jogo de tabuleiro, Nerf, Fisher-Price, massa de modelar...) contam como Infantil e vencem palavras genéricas como "bolsa".
2. Magalu (`src/magalu-auto.js`): quando o departamento oficial da URL aponta outro segmento que a palavra do título, vale o departamento.
3. IA (`src/category-ai.js`): antes de gravar qualquer anúncio (Magalu, Shopee, Lomadee, AliExpress), um modelo básico do Workers AI (`@cf/meta/llama-3.1-8b-instruct-fp8-fast`, binding `AI`) escolhe o segmento numa lista fechada. Se discordar da regra, o anúncio sai do grupo de segmento errado e vai para o certo (se houver cota); grupos de oferta (Achadinhos, Premium, Imperdíveis) não mudam. Resposta "nenhum" tira o anúncio dos grupos de segmento. Resposta fora da lista ou IA indisponível: a regra continua valendo (o envio não para).

**Custo:** uma chamada por título novo, com cache em D1 (`ai_category_cache`, migração 0038). Cabe no gratuito de 10 mil neurons/dia. Trocar modelo: var `AI_CATEGORY_MODEL`; desligar: `AI_CATEGORY_ENABLED=false`.

**Conferir:** `/health` mostra `categoryAI:true`; `/admin/category-ai-check?t=<título>` (logado) devolve o segmento; o ciclo grava `stats.categoryAI` (checked, agreed, moved, removed, unavailable) em `auto_ad_runs`.
