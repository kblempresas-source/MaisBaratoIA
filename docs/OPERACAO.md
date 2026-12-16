# Operação — fundação A (0.1.0)

Decisão: repositório permanece público durante o desenvolvimento por escolha do titular em 16/12/2026. Nunca commitar credenciais, dados de usuários, convites reais, tokens ou configurações particulares. Nenhum deploy ou provisionamento automático.

## Desenvolvimento local
Node 22.13+ e npm. `npm test` usa SQLite em memória com adaptador D1 de teste (não equivale a teste runtime Cloudflare). `npm run check` verifica sintaxe. `npm run db:local` aplica migrations ao D1 local via Wrangler 4; `npm run dev` inicia Worker local. Config de local utiliza UUID placeholder e não publica URLs. Não executar deploy com ela. Wrangler 4 é versão major escolhida, fixar versão exata após ensaio e registrar lock de toolchain antes da produção.

## Auth
Cloudflare Access por rota /admin e /admin/* com lista explícita de usuários, MFA conforme conta e verificação nativa de contexto no Worker (ctx.access.aud e getIdentity, allowlist em ADMIN_EMAILS). Sem Static Assets binding, pois a documentação informa limitação de propagação de ctx.access com Static Assets. Sem login caseiro, bypass local ou segredo no repo. Para teste de navegador local, usar config local não versionada com access.dev aud/identity sintéticos, ACCESS_AUD correspondente, ADMIN_EMAILS sintético; nunca levar access.dev à produção. Sem contexto válido, 403. Revalidar compatibilidade real e rotas alternativas de acesso antes de publicar.

## Homologação pendente
Provisionar D1 exclusivo homolog, Worker isolado, Access e variáveis reais por ambiente; criar configuração fora do Git com IDs apropriados e aplicar migrations. Validar emulação D1, autenticação, render em 360 px, proteção de preview, convite real de teste autorizado, ausência de vazamento, logs, rate limit de plataforma em / e /entrar/*, políticas de privacidade e URLs. Configuração de produção separada. Cron não configurado nesta entrega: janela e orçamento são persistidos, sem execução comercial. Não habilitar efeitos externos.

## Limites atuais
Analytics agregado, sem identidade de visitante; contagens podem incluir repetição, tráfego automatizado residual ou falhas de escrita. Sem quota de ingestão nativa nesta versão: proteção de abuso e limites D1 são gate de homologação. Sem gestão de múltiplos papéis, somente admin allowlist; sem regras completas de provedor/categoria por comunidade, rastreamento UTM completo, confirmação de adesões, campanhas ou motor de ofertas. Convite é validado sintaticamente e confirmado pelo operador, não por consulta ao WhatsApp. Política de privacidade é preliminar. Não publicar antes de completar gates de Bloco A/D.

Referências: https://developers.cloudflare.com/workers/configuration/cloudflare-access/ ; https://developers.cloudflare.com/d1/best-practices/local-development/ ; https://developers.cloudflare.com/workers/platform/limits/
