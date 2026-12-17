# Pendências reais — 17/12/2026

## Lomadee — conexão real validada, 17/12/2026 09:56 MS
[Deploy 50069368964](https://github.com/kblempresas-source/MaisBaratoIA/actions/runs/50069368964), SHA d4e024467353f5afe4ecbd6d5a6b525ccb954fab: API canais e catálogo HTTP 200; 1 canal retornado e ativo; amostra de 10 produtos, 10 variantes normalizáveis. Secret LOMADEE_API_KEY vinculado ao Worker, versão Cloudflare edbe3b26-f877-4fd7-a580-5a210a9c3ced; /health 0.22.0 e smoke remoto aprovados, 54/54 testes Node. Diagnóstico executado no runner, não é coleta pelo Worker. Nenhum produto persistido, link gerado ou envio. Flags comerciais permanecem desativadas. Próximo: identificar canal/campanhas elegíveis e permissões comerciais, validar retenção e custo antes da coleta. Shopee aguarda aprovação de API. Não solicitar novamente chave Lomadee.

Leia CONTEXTO-RETOMADA.md.
1. Produção 0.22.0 e CI aprovados; conferir HEAD ao retomar. Não repetir deploy.
2. Confirmar publicação/status/admins dos nove grupos já cadastrados. Não pedir links novamente.
3. Shopee/ML: caminho oficial; Lomadee: validar conta/escopo/custo/formato. Amazon/Magalu sem API real confirmada.
4. Transporte WhatsApp real não implementado. Modalidade autorizada, implementação e teste; agente atual só simula.
5. Piloto após primeira oferta real, domínio próprio quando solicitado. Verificar imagens CDN. Melhorias não bloqueadoras: relatórios periódicos, conflitos, desempenho, recuperação.
Concluído: infraestrutura única, 15 migrations, secrets, login, deploy 0.21.0 e painéis. Sem novas auditorias extensas.
