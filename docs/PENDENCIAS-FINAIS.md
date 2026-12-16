# Entrega e condições de ativação

Checkpoint de código 0.9.0: https://github.com/kblempresas-source/MaisBaratoIA/commit/c8c7cbf74f7139b6ba18c4d2a7db9e845013a5a7
CI: https://github.com/kblempresas-source/MaisBaratoIA/actions/runs/49829727777

## Entregas locais verificadas
Landing e cadastro de grupos; campanhas e analytics agregadas; radar, importação padronizada, histórico e comparação; revisão editorial; financeiro manual; demanda e calendário; scheduler Lomadee condicionado; IA de rascunho e orçamento; fila/pareamento/heartbeat simulados; proteção DPAPI e scripts de login Windows; papéis de acesso; gates de lançamento; geração de configuração de implantação única e verificador local de backup.

## Dependências externas para ativação
- Cloudflare: conta, subdomínio workers.dev, Worker, D1, Access com MFA e identidade autorizada, rate limiting, quotas e política de custo. Não exigir domínio comprado.
- Privacidade: controlador, contato, aviso revisado; grupos próprios, convites reais, dois admins, regras e comprovação de permissões.
- Afiliados: verificar conta, API/escopo/contrato e permissão para coleta, retenção, comparação, IA, links e canal; registrar evidência e configurar somente secrets permitidos. Não assumir API disponível em todos.
- Operação: confirmar janela, orçamento, custos de IA e limites de publicação; Windows dedicado e teste da modalidade autorizada de transporte.

## Código que ainda precisa ser concluído
- Conectores comerciais completos, criação automatizada de links e importação automatizada de relatórios de comissões, conforme schemas e contratos oficiais realmente disponíveis.
- Transporte WhatsApp real somente quando comprovada modalidade permitida; agente e fila atuais não enviam mensagens.
- Validação visual final, testes ponta a ponta reais, restauração e métricas operacionais. CI não substitui esses testes.

Não considerar o projeto concluído para operação comercial. Seguir docs/IMPLANTACAO.md e docs/PROVEDORES.md. Não provisionar sem acesso autorizado, não contratar serviço pago e não gravar secrets ou dados reais neste repositório público.
