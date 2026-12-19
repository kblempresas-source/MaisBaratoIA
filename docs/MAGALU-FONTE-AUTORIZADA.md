# Magalu — conexão de fonte de ofertas

O gerador oficial de links foi validado com a loja in_1589922, inclusive preço atual em BRL, preço de referência e identificação do vendedor. O teste 50135419682 não retornou campo de estoque/disponibilidade. Não interpretar status success de geração como disponibilidade.

A versão 0.42.0 conecta o adaptador ao ciclo existente de anúncios automáticos. Não existe uma URL oficial de feed de afiliados comprovada neste projeto. O contrato abaixo é o formato **interno de integração** para uma fonte expressamente autorizada pelo fornecedor, não uma documentação de API Magalu.

## Configuração (somente após obter acesso e autorização de uso/retenção)

- MAGALU_OFFER_FEED_URL: URL HTTPS do feed autorizado, sem credenciais ou parâmetros embutidos.
- MAGALU_FEED_AUTHORIZED=true: somente com autorização de consulta automatizada, transformação e retenção temporária de anúncios; registrar evidência da permissão.
- MAGALU_AUTO_ENABLED=true: habilita processamento no ciclo já agendado.
- Não alterar AUTO_HUNT_ENABLED nem configurações Lomadee e WhatsApp.
- Se a fonte exigir autenticação ou formato diferente, integrar seu método oficial antes de ativar; não inventar endpoints.

## Contrato JSON interno (exemplo sintético, não fonte real)

```json
{"items":[{"code":"12345","source_url":"https://www.magazineluiza.com.br/panela/p/12345/ud/pan/","price_cents":3000,"available":true,"condition":"new","affiliate_eligible":true,"coupon_required":false,"seller_id":"magazineluiza","seller_name":"Magalu","payment_terms":"Pagamento à vista","checked_at":"2026-12-17T15:00:00Z","expires_at":"2026-12-17T15:20:00Z"}]}
```

Máximo 100 itens na fonte, até 10 códigos por chamada, até 6 anúncios Magalu por ciclo, limite compartilhado por grupo. Rejeita disponibilidade ausente, dado observado há mais de 30 min, condições com cupom, vendedor ou preço divergente, links/códigos/promotor inválidos e diferença inferior a 20% ou R$10. Não repete POST para o mesmo código no dia. Validade do anúncio limitada à validade da fonte. Sem envio WhatsApp.

## Critério de conclusão comercial

1. Obter fonte oficial/autorizada com preço, estoque e identidade do vendedor, ou documentação oficial de API que forneça esses dados.
2. Configurar e validar a fonte real; executar ciclo completo com pelo menos um anúncio atual, link próprio e registro no painel.
3. Verificar cobertura diária por grupo. Não declarar autonomia real antes dessa prova.

Gerador oficial: https://ia.magalu.com.br/static/link.html
Seleções de afiliados: https://www.magazinevoce.com.br/blog/artigo/como-usar-os-codigos-de-produto
