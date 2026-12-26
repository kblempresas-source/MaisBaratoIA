# MaisBarato IA — Especificação mestre

## Contexto vigente — revisão 1.2.5 (17/12/2026)
Leia primeiro [CONTEXTO-RETOMADA.md](CONTEXTO-RETOMADA.md). Produção 0.22.0 confirmada em 17/12/2026 às 08:55 MS: SHA ca4d5239f89cf402dbb81852bbbb7bd99e908f9a, Cloudflare versão 475072e4-3979-416f-9256-a7de7e455ca1, [deploy 50057802932](https://github.com/kblempresas-source/MaisBaratoIA/actions/runs/50057802932) sucesso, 54/54 Node e smoke remoto aprovados. [CI 50057802753](https://github.com/kblempresas-source/MaisBaratoIA/actions/runs/50057802753) integralmente aprovado, inclusive Chromium e Windows. A falha de medição mobile da 0.21.0 foi resolvida no teste com reduced-motion antes da asserção. Worker/D1 existentes, login simples sem Access obrigatório, nove grupos e convites informados pelo titular, temporárias 24h. Integrações reais e transporte pendentes. Preferência ChatGPT; portável para outra IA se titular decidir. Contexto de retomada, estado e decisões vigentes prevalecem sobre os trechos abaixo. Preservar especificação/histórico; não executar instruções antigas de criação de ambiente ou MFA.

## Histórico e especificação anteriores

## Contexto vigente — revisão documental 1.2.4 (16/12/2026)
Este resumo prevalece sobre trechos históricos ou propostas anteriores em caso de divergência. Leia [estado atual](ESTADO-ATUAL.md) para evidência de implementação e [decisões](DECISOES.md) para regras vigentes. Não confundir especificação com funcionalidades entregues.
- Desenvolvimento diretamente no ChatGPT, sem agendamento de desenvolvimento e sem Claude. Executar ciclos de análise, implementação, testes, correção e checkpoint; não pedir aprovação para passos independentes. Resumos objetivos. Agendador comercial do próprio sistema é outra coisa e permanece desligado até configuração.
- Um único ambiente remoto Cloudflare Workers/D1, inicialmente workers.dev; sem homologação remota. Validar localmente e no CI; deploy e smoke real somente com autorização e credenciais. Domínio posterior no mesmo Worker e D1.
- Repositório público por decisão do titular durante o desenvolvimento. Não alterar visibilidade automaticamente nem versionar dados privados, segredos, convites reais ou configurações particulares.
- Implementação atual: JavaScript ES modules, SSR HTML no Worker, D1, Python 3.11+ com DPAPI/Tkinter, sem dependências runtime adicionais por padrão. TypeScript, React, Static Assets, Queues e R2 eram alternativas/propostas, não componentes implantados; reavaliar apenas quando houver necessidade comprovada.
- Cinco programas selecionados: Shopee, Mercado Livre, Amazon, Magalu, Lomadee (condicionada a custo aceitável, preferência gratuita). Cadastro não significa API autorizada. Lomadee possui cliente de catálogo, links candidatos, pedidos e conciliação opt-in por regras verificadas; demais programas possuem importação padronizada e dependem de acesso/especificação e permissões. Nenhuma API testada com conta real.
- WhatsApp é o único canal de distribuição, somente grupos próprios opt-in; divulgação institucional em grupos de terceiros manual pelo titular. Dois administradores por grupo. Agente simula exclusivamente em janela própria ou CLI, sem interagir com WhatsApp. RPA real não está entregue; modalidade permitida deve ser comprovada antes de qualquer integração real. Nunca contornar restrição.
- Custo incremental preferencialmente zero, orçamento inicial proposto R$100/mês; não contratar sem aprovação. Flags reais desligadas. Nenhuma venda, mensagem, infraestrutura remota ou cobrança real foi registrada como resultado de teste.
- Cinco blocos A–E mantidos. Não abrir novas fases ou repetir planejamento. Só declarar conclusão quando critérios e evidências existirem; registrar pendências de código separadas das configurações externas.
O documento Word v1.0 extraído abaixo é fonte histórica preservada, não uma instrução para reconstruir a stack, criar homologação remota ou alterar visibilidade. As decisões posteriores prevalecem.

Texto integral extraído do documento Word v1.0 (15 páginas), com atualizações vinculantes v1.1 e v1.2 abaixo. A extração preserva o conteúdo textual; tabelas podem apresentar espaçamento original e não reproduzem a diagramação do Word.

## Decisão vinculante v1.2.3 — ambiente único e domínio (16/12/2026)
O titular decidiu não manter ambiente Cloudflare de homologação separado. Esta decisão prevalece sobre referências anteriores a homolog, staging e D1 duplicado. Manter desenvolvimento local, CI com dados sintéticos, testes de integração no runtime local, revisão de segurança, backup e smoke tests. Implantar um único Worker e D1 quando a configuração Cloudflare estiver disponível, inicialmente em workers.dev (nome/subdomínio reais a definir), com efeitos comerciais desativados até validação; não criar segundo ambiente remoto. Antes de liberar público, validar Access exclusivamente nas rotas administrativas, proteção de APIs de dispositivo, privacidade, limites de custo e ausência de acesso por rotas alternativas; desativar previews públicos. Depois vincular domínio próprio ao mesmo Worker e banco, atualizar URL canônica, campanhas, allowlists, política Access e configuração do agente, validar HTTPS e redirecionamento/remoção segura da rota antiga. Não exigir compra de domínio para desenvolver. Evitar hardcode de host, não alterar visibilidade pública do GitHub, não provisionar ou contratar sem autorização. A retirada de homologação não remove testes nem gates do Bloco D. Usar dados sintéticos apenas local/CI; não executar testes destrutivos no banco real. As cinco fases e a estratégia WhatsApp permanecem. Referências oficiais: https://developers.cloudflare.com/workers/configuration/routing/workers-dev/ ; https://developers.cloudflare.com/workers/configuration/routing/custom-domains/ ; https://developers.cloudflare.com/workers/configuration/cloudflare-access/.

## Decisão complementar v1.2.2 — portfólio de afiliação (16/12/2026)

Provedores selecionados pelo titular: Shopee, Mercado Livre, Amazon, Magalu (Influenciador Magalu/Magazine Você) e Lomadee. Lomadee incluída porque a página oficial https://www.lomadee.com.br/pt-br declara cadastro e uso gratuitos para afiliados; condições de API, tarifas eventualmente aplicáveis e campanhas disponíveis ainda devem ser confirmadas na conta. Nenhum serviço pago sem autorização. Shopee e Mercado Livre têm afiliações informadas pelo titular; demais cadastros pendentes. Não pressupor acesso a APIs, aprovação comercial, taxas de comissão ou autorização de divulgação.

- Bloco B: preparar contrato comum de provedores e priorizar uma fonte autorizada e operacional, preferencialmente Shopee, sem bloquear MVP por todas as cinco integrações. Implementar as demais progressivamente conforme credenciais, capacidades verificadas, custos e retorno. Pré-cadastrar as cinco no painel com status e capacidades independentes; não ativar por default. Nenhum outro provedor entra no escopo atual.
- Separar loja/anunciante, rede de afiliação, produto/oferta e rota comissionada. Lomadee é rede multimarcas, pode sobrepor lojas com programa direto. Deduplicar oportunidades equivalentes e escolher rota de afiliação elegível, com comissão líquida esperada e atribuição confiável, sem alterar score editorial nem combinar identificadores de programas distintos.
- Registrar acesso a catálogo, preço, estoque, mídia, link, cupons, relatórios, limites, retenção, atribuição, elegibilidade, custos, revisão de termos e status por provedor/campanha. Usar adaptadores autorizados ou importação oficial quando necessário; ausência de API não autoriza scraping ou automação de acesso não permitida.
- Preservar janela operacional, arquitetura híbrida e cinco blocos. A seleção comercial não equivale a autorização para publicação em qualquer canal; confirmar elegibilidade antes de ativar envios reais.

## Revisão vinculante v1.2 — arquitetura híbrida (16/12/2026)

A decisão mais recente do titular é usar exclusivamente WhatsApp nesta fase, PC Windows dedicado, dois administradores por grupo e operação em horários definidos. A especificação complementar [Arquitetura híbrida e operação](ARQUITETURA-HIBRIDA-E-OPERACAO.md) prevalece sobre divergências de versões anteriores.

- Cloudflare mantém toda a inteligência, dados, fila, landing e controle; Desktop Agent Windows é terminal local desacoplado, autenticado, com inicialização automática, heartbeat, estados de saúde, recuperação e controle remoto restrito.
- Meta comercial: publicação sem intervenção individual. Envio robótico via interface do WhatsApp é hipótese técnica ainda não autorizada/validada; dois administradores asseguram continuidade administrativa, não imunidade. Adaptador real somente com capacidade e autorização verificadas. Simulador e testes sem mensagens externas por default; modo assistido é fallback opcional, não obrigação do titular. Parar diante de restrições e regularizar, nunca trocar números para contornar sanções.
- WhatsApp e Telegram (decisão 18/12, D20) em grupos próprios de adesão voluntária são os destinos de distribuição; não desenvolver outros canais ou vitrine pública de ofertas com links de afiliados neste ciclo. Landing continua como único endereço de aquisição, catálogo por segmento/oportunidade, CTA direto por comunidade, compartilhamento da URL; divulgação externa manual pelo titular.
- Dupla administração, horário global/por grupo, limites de orçamento, confirmação de entrega, idempotência, leases, estados incertos sem retry automático, revogação e kill switches obrigatórios. Sem coleta de contatos ou conversas, sem secrets no Git.
- Blocos A–E preservados: A inclui configuração e status de dispositivo; C inclui Desktop Agent, API de tarefas e simulador; D valida sessão, segurança e entrega real só quando autorizada; E mede receita, custos completos e esforço manual. Não bloquear atividades independentes por integração externa. Não declarar autonomia real sem evidência.
- Crescimento: piloto pequeno, preservando 18 cadastros; priorizar funil, indicação orgânica e receita aprovada. Radar de desejos, ranking, comparador e calendário sazonal são backlog comercial pós-MVP, não novas dependências do lançamento.

## Revisão vinculante v1.1 — 16/12/2026

Esta revisão prevalece sobre qualquer referência anterior à operação contínua de 24h, ao horário fixo e a ferramentas de desenvolvimento externas.

- Desenvolvimento exclusivamente pelo ChatGPT nesta conversa/projeto, usando GitHub como fonte de verdade. Não depende de Claude, Codex separado ou sessão de chat aberta para operar o produto.
- Runtime: Cloudflare Worker publicado, com Cron Triggers invocando o scheduler a cada 5–15 minutos (frequência efetiva sujeita à quota). O handler consulta em D1 a configuração vigente de janela global e por grupo, dias da semana, fuso IANA America/Campo_Grande, pausa e orçamento. A landing page permanece disponível fora dessa janela.
- Horário global inicial proposto: 07:00–22:00, todos os dias; editável no painel, sem redeploy. A configuração não está aprovada como horário definitivo. Fora da janela: nenhuma coleta comercial, chamada de IA, criação de anúncios ou envio; o cron apenas faz a verificação leve e encerra. Manutenção técnica essencial e recebimento passivo de eventos podem permanecer ativos sem divulgação comercial. Revalidar janela e kill switch imediatamente antes de cada operação comercial, inclusive retries, jobs em andamento e envio assistido preparado pelo sistema. Não disparar backlog automaticamente na abertura; expirar ou revalidar e respeitar cadência.
- Exibir no painel status ativo/pausado/fora do horário, próxima abertura, última execução, próxima tentativa, falhas e consumo; permitir pausa global e por grupo, edição de dias/horários e execução de teste sem efeitos externos. Defaults conservadores, automação real desativada até configuração e homologação. Testar fuso, virada de dia, janela que atravessa meia-noite, pausa concorrente, mudança de configuração, reinício, falha e limite orçamentário.
- WhatsApp convencional: a fila e os materiais podem ser preparados sozinhos; envio permanece assistido enquanto não houver integração oficial elegível para grupos próprios. Nunca alegar entrega sem confirmação. A divulgação externa da landing page permanece responsabilidade do usuário.
- IA em runtime: usar provedor/modelo autorizado com franquia ou custo controlado; assinatura ChatGPT não inclui créditos de API. Priorizar Workers AI quando compatível e suficiente; fallback opcional somente autorizado. O aplicativo não chama a conversa do ChatGPT como motor.

---

## Documento de referência v1.0

MaisBarato IA
A IA pesquisa. Você economiza.
ESPECIFICAÇÃO MESTRE DE PRODUTO, MARKETING E TECNOLOGIA
Versão 1.0 • 16 de dezembro de 2026 • TOORU • Documento de referência para desenvolvimento e validação
comercial

Missão
Transformar visitantes em membros de comunidades próprias e membros em compradores recorrentes,
utilizando inteligência artificial para selecionar, explicar e contextualizar oportunidades de economia. A análise é
o serviço; a comissão de afiliado é a receita.

Decisões consolidadas
A aquisição externa será executada pelo responsável comercial, por meios próprios. Toda divulgação aponta
para uma landing page central, que oferece acesso imediato a cada comunidade. O sistema é responsável pela
conversão, curadoria, distribuição autorizada, retenção, medição e evolução da rentabilidade. Não há disparo de
ofertas em grupos de terceiros.

Mapa do documento
 Seção                                                     Conteúdo
 01–03                                                     Estratégia, funil, landing page
                                                           Comunidades, marketing de retenção, inteligência e
 04–06
                                                           histórico
 07–09                                                     Conteúdo, distribuição, integrações e arquitetura
 10–12                                                     Dados, indicadores, economia e segurança
 13–14                                                     Implantação, aceitação, dependências e fontes


Status: especificação proposta; não comprova implementação, integração ativa, elegibilidade comercial nem
disponibilidade jurídica da marca. Os valores, metas e padrões iniciais são hipóteses editáveis até validação.

---

01 Estratégia comercial
1.1 Posicionamento e promessa
MaisBarato IA é uma comunidade gratuita de inteligência de compras. Promessa: ajudar o consumidor a
identificar compras vantajosas com análises de IA sustentadas por dados reais. Não prometer o menor preço
absoluto, produto testado fisicamente ou economia garantida. Identidade: preto, branco e verde; comunicação
acessível, direta, confiável e sem aparência de spam.

1.2 Segmentos e proposta por intenção
 Público                              Necessidade                           Oferta de valor
 Comprador geral                      Economizar sem pesquisar              Melhores oportunidades selecionadas
                                                                            Benefícios e ressalvas
 Comprador de categoria               Encontrar produto útil
                                                                            contextualizados
 Caçador de desconto                  Identificar uma queda real            Histórico favorável comprovado
 Comprador de orçamento               Controlar gasto                       Achadinhos e cupons elegíveis
                                                                            Comparações equivalentes e custo-
 Comprador de maior valor             Reduzir risco de decisão
                                                                            benefício



1.3 Modelo de negócio e fronteiras
Receita por comissões aprovadas e atribuídas pelos programas, descontadas reversões e custos. Sem checkout
próprio, revenda física ou cobrança do consumidor no MVP. Não otimizar a pontuação pública pela comissão;
monetização é um filtro interno após a elegibilidade editorial.

1.4 Responsabilidades
Responsável comercial: divulgar a URL central, negociar autorização quando necessário, criar os grupos reais no
WhatsApp, vincular convites e realizar envio assistido enquanto necessário. Sistema: gerar materiais de
divulgação, fornecer páginas e links identificados, processar ofertas, preparar fila e mensurar. Administração:
aprovar políticas e acompanhar custos e incidentes.

1.5 Escopo e prioridades
P0 = indispensável para vender: landing, comunidades, Shopee ou fonte autorizada, análise, histórico, publicação
assistida, mensuração e segurança. P1 = crescimento: experimentação, segunda fonte, relatórios, automação
oficial quando elegível. P2 = expansão: Amazon, canais adicionais, comparador e SaaS. Não atrasar o MVP por
P2.

---

02 Funil de vendas e aquisição
O funil é a unidade de gestão do produto. Cada etapa deve ter evento verificável, responsável e intervenção
quando houver perda de conversão.

 Etapa                                Ação / entrega                            Métrica
                                      Operador divulga landing central;
 Aquisição                                                                      Visitas por campanha
                                      campanha com UTM opcional
                                      Visitante entende proposta e vê
 Interesse                                                                      Taxa de clique em comunidade
                                      comunidades
                                                                                Cliques de convite; membros
 Adesão                               Abre convite oficial e decide entrar
                                                                                confirmados quando disponíveis
                                      Descrição, regras, mensagem inicial e
 Ativação                                                                       Engajamento agregado disponível
                                      primeiras ofertas úteis
                                      Análise, benefícios, preço, ressalvas e
 Consideração                                                                   Cliques de afiliado, se mensuráveis
                                      CTA
                                      Compra no marketplace, sem
 Compra                                                                         Pedidos atribuídos
                                      checkout próprio
                                      Concilia aprovação, cancelamento e
 Receita                                                                        Comissão aprovada / recebida
                                      recebimento
                                      Ofertas relevantes, mix editorial e       Variação de membros; receita
 Retenção
                                      baixa repetição                           recorrente



2.1 Aquisição externa: fora da automação
Gerar kits institucionais de divulgação com texto curto, texto longo, arte autorizada, URL da landing e
identificador de campanha. O operador escolhe canal, frequência e publicação. Não coletar integrantes,
ingressar automaticamente, ocultar destino de URL ou publicar onde a divulgação não seja autorizada.

2.2 Atribuição
Preservar source, medium, campaign e creative nos links da landing. Registrar eventos agregados; usar
identificadores de afiliado/sub-ID apenas quando permitidos. Sem dados do WhatsApp, clique em convite nunca
equivale a adesão; sem relatório do marketplace, clique não equivale a venda. Não atribuir uma venda a um
grupo sem evidência.

2.3 Diagnóstico acionável
Muitas visitas e poucos cliques: testar mensagem, ordem dos grupos e CTA. Muitos cliques e pouco crescimento:
revisar convites, capacidade e proposta. Poucas vendas por clique: revisar produto, preço, variante, frete,
confiança e link. Muitas vendas e pouca receita: analisar cancelamentos e comissão efetiva.

---

03 Landing page: central de comunidades
REQ-LP-01 [P0] A URL principal é o destino de todas as divulgações. A página deve apresentar acesso direto a
cada grupo específico, sem exigir cadastro, chat intermediário ou escolha em múltiplas telas.

3.1 Estrutura mobile-first
 Bloco                                                   Requisito de conversão
                                                         Marca, slogan, promessa clara e CTA “Escolher meu grupo”,
 Topo
                                                         que rola para o catálogo.
                                                         Ofertas Inteligentes e Imperdíveis; cards com descrição e
 Destaques
                                                         botão individual.
                                                         Abas “Todos”, “Por segmento”, “Por oferta”; busca por
 Catálogo
                                                         nome/categoria; grupos ativos em cards.
                                                         Ícone, nome, benefício, perfil de ofertas, CTA “Entrar no
 Card
                                                         WhatsApp”. Frequência só quando confiável.
                                                         Como a IA analisa, exemplo ilustrativo identificado,
 Credibilidade
                                                         metodologia e limites.
                                                         Gratuidade, comissões, privacidade, termos, contato e
 FAQ e rodapé
                                                         identificação TOORU.



3.2 Regras de navegação e publicação
Cada card leva ao convite daquele grupo, com ação explícita. O catálogo deve ser visível no início da página;
priorizar os grupos destacados e permitir acesso aos demais sem abandonar a landing. Ordem, categoria, texto e
visibilidade são configuráveis pelo Admin. Um visitante pode entrar em vários grupos voluntariamente. Não
exibir contador fictício, urgência artificial nem convites não validados.

3.3 Estados e capacidade
Rascunho, aguardando vínculo, ativo, pausado, lotado, convite inválido e arquivado. Apenas ativos com convite
validado aparecem com botão de entrada. Se lotado, mostrar alternativa pertinente se configurada, sem
redirecionamento silencioso. Validação manual periódica quando não houver API oficial. A URL central
permanece estável ao trocar convites.

3.4 Aceitação
Em tela de 360 px, navegar por todos os segmentos, localizar grupo e abrir seu convite sem login, sem scroll
horizontal. O clique registra group_id e campaign_id sem impedir a saída. Mudança de link reflete na página;
grupo pausado desaparece. Testar teclado, leitor de tela, acessibilidade WCAG 2.2 AA como meta e LCP ≤ 2,5 s
em cenário móvel de teste.

---

04 Comunidades e segmentação
REQ-COM-01 [P0] Criar 18 registros iniciais no banco, idempotentes, sem criar automaticamente grupos reais no
WhatsApp. Todos os nomes e parâmetros podem ser editados.

 Segmentos (10)                                             Oportunidades (8)
 Tecnologia                                                 Ofertas Inteligentes
 Casa & Utilidades                                          Ofertas Imperdíveis
 Ferramentas                                                Preço Histórico
 Automotivo                                                 Cupons & Descontos
 Moda & Estilo                                              Achadinhos até R$ 50
 Beleza & Cuidados                                          Premium
 Mundo Infantil                                             Descobertas
 Esporte & Fitness                                          Ofertas Relâmpago
 Mundo Pet                                                  —
 Gamer                                                      —



4.1 Cadastro configurável
Nome, slug, descrição, identidade visual, tipo (segmento, oferta ou híbrido), categorias inclusas/exclusas,
marketplaces, faixa de preço, score mínimo, evidência histórica/cupom obrigatórios, tipo de evento de preço,
urgência comprovada, frequência, limites, horários, fuso, prioridade, tom, convite, estado, destaque, ordem e
canal de publicação.

4.2 Defaults propostos
Segmentados: score ≥ 75; Ofertas Inteligentes ≥ 80; Imperdíveis ≥ 90; Preço Histórico ≥ 85 e evidência favorável
obrigatória; Cupons ≥ 75 com cupom válido; Achadinhos ≥ 75 e preço ≤ R$ 50; Premium ≥ 85 e faixa configurável;
Descobertas ≥ 75; Relâmpago ≥ 85 e validade confirmada. Desconto mínimo opcional, nunca obrigatório
globalmente.

4.3 Operação
Criar, duplicar, editar, pré-visualizar, pausar, arquivar, vincular convite, testar link, gerar descrição/regras/boas-
vindas e consultar fila. Ativar inicialmente Ofertas Inteligentes, Imperdíveis, Tecnologia, Casa e Ferramentas após
vínculo; os outros 13 permanecem cadastrados e podem ser ativados quando prontos. Expandir por demanda,
sem fragmentar audiência.

---

05 Marketing, retenção e conversão
5.1 Estratégia editorial
Cada publicação deve responder “para quem serve?”, “qual problema resolve?”, “por que compensa agora?” e
“o que preciso verificar antes de comprar?”. O preço deve ser destacado, mas o benefício é o argumento
principal. Evitar copy repetitiva e mensagens longas que escondam o CTA.

 Tipo de conteúdo                                         Aplicação
 Análise de compra                                        Benefícios, perfil, preço, ressalva e link afiliado.
 Oportunidade histórica                                   Queda comprovada, janela e referência explícita.
                                                          Seleção de produtos úteis em uma categoria; links
 Curadoria temática
                                                          individualizados.
                                                          Principais oportunidades do dia, sem republicar
 Resumo editorial
                                                          excessivamente.
 Educação                                                 Como comparar variantes, cupons, frete e avaliações.
                                                          Explicar proposta, frequência, regras e publicidade
 Boas-vindas
                                                          comissionada.



5.2 Cadência e retenção
Padrão inicial: 3–6 publicações por dia por grupo, entre 07h e 22h (America/Campo_Grande), mínimo 60
minutos; configurável. Sem obrigação de preencher vagas: quando não houver oportunidades, não publicar.
Deduplicação inicial de 72h por grupo; exceção somente por melhoria relevante validada, com intervalo e limite
próprios. Evitar notificação excessiva e respeitar adesão voluntária.

5.3 Testes de marketing
Testar um fator por vez: headline, benefício versus economia, imagem autorizada, CTA, ordem de cards e
cadência. Atribuir variante a campanha/coorte quando mensurável. Não confundir comparação antes/depois
com teste causal. Manter versões, amostra, janela e resultado; não declarar vencedor com poucos eventos.

5.4 Rotina comercial
Diariamente: revisar fila, convites, links e alertas. Semanalmente: comparar aquisição, cliques, comissões e mix
por grupo; cortar formatos de baixo retorno. Mensalmente: conciliar recebimentos, revisar custos, decidir
expansão. O sistema apresenta ações recomendadas; o operador decide campanhas externas e prioridades.

---

06 Inteligência, score e histórico
6.1 Pipeline de curadoria [P0]
Hunter consulta fontes permitidas, normaliza produto/variante/vendedor, valida preço e estoque, elimina
duplicados, calcula elegibilidade, atualiza History, seleciona candidatos, envia somente os melhores à IA e
registra análise e fontes. Não usar comissão para inflar qualidade editorial.

 Critério do Score público                                Peso inicial
 Preço comparável ao mercado                              25
 Custo-benefício e adequação ao uso                       25
 Avaliações dos compradores                               20
 Reputação do vendedor                                    15
 Características e funcionalidades                        10
 Condições comerciais                                     5


Score = média ponderada dos critérios com dados sustentados, normalizada em 0–100; registrar cobertura e
versão de metodologia. Sem dados essenciais de preço, identidade ou condição, bloquear. Cobertura mínima
sugerida 70% dos pesos; abaixo disso encaminhar à revisão. Confidence interno mede cobertura, recência e
consistência; Revenue interno estima comissão e conversão. Score não equivale a certificação de qualidade.

6.2 History [P0]
Registrar preço, moeda, variante, vendedor, condição, data/hora, estoque, cupom e contexto de frete quando
disponível, dentro da política de retenção da fonte. Calcular mínimo, mediana, média, quantidade de
observações, amplitude e redução. Manter observações brutas apenas durante período permitido; agregar ou
excluir conforme contrato. Não comparar itens diferentes.
Monitorar catálogo selecionado em lotes adaptativos, não todos os produtos a cada 5 min. Para alegar menor
preço observado em 30/90 dias, exigir cobertura da janela, observações em dias distintos e ausência de lacunas
materiais (defaults: ≥ 80% dos dias previstos, sem lacunas > 3 dias). Se a qualidade for insuficiente, omitir o
argumento histórico, mantendo a análise normal.

6.3 Regras editoriais
Histórico só aparece quando favorável e comprovado; ausência fica interna. Se o histórico indicar preço ruim ou
desconto artificial, retirar alegação e reduzir prioridade; se a informação for material à decisão, comunicar
ressalva ou descartar. Não afirmar “menor do mercado” sem cobertura demonstrável. Cupons condicionais
exigem explicação.

---

07 Creative Engine e publicação
7.1 Contrato do conteúdo
A IA recebe exclusivamente dados validados e contexto do grupo. Retorna JSON estruturado: título, gancho,
público, benefícios sustentados, ressalvas materiais, condições de preço, alegação histórica opcional, CTA,
publicidade, IDs de evidência e versão. O validador rejeita números inventados, descontos não demonstrados,
falsas avaliações, urgência falsa ou promessas indevidas.

7.2 Exemplos de mensagem (fictícios)
Normal: “Analisado por IA | Organize a cozinha sem trocar os móveis. Este conjunto é útil para aproveitar
espaços pequenos; confira as dimensões antes de comprar. R$ 39,90 • MaisBarato Score 84/100. Veja a oferta:
[link oficial de afiliado]. Publicidade: podemos receber comissão. Preço sujeito a alteração.”
Com histórico: “Analisado por IA | Menor preço observado em 90 dias. Parafusadeira para pequenos reparos: R$
89,90, 32% abaixo da média observada de R$ 132,76. Indicada para uso doméstico. Veja a oferta: [link].
Publicidade: podemos receber comissão. Preço sujeito a alteração.”

7.3 Roteamento e estados
Produto elegível pode entrar em múltiplos grupos compatíveis; análise-base reutilizada, copy adaptada ao grupo.
Fila: candidato → analisado → validado → aprovado → agendado → pronto → enviado confirmado ou
falha/expirado/cancelado. Aprovação manual padrão no piloto; publicação automática só por adaptador
oficialmente autorizado e habilitado. Revalidar link, preço, estoque e cupom antes de enviar; se mudar,
regenerar ou expirar.

7.4 WhatsApp e operação assistida
No MVP, botão compartilhar via recurso nativo do celular, com texto/link e mídia quando suportados; fallback
copiar texto e baixar mídia autorizada. Operador seleciona grupo real e confirma envio. Abrir compartilhamento
não comprova publicação. Não usar automação de sessão, engenharia reversa ou APIs não oficiais. Botão de
pausa global, pausa por grupo, limite diário, idempotência e auditoria.

7.5 Identificação comercial
Toda oferta comissionada deve ser identificada de forma perceptível na própria publicação. Não simular
depoimentos nem alegar teste físico inexistente. Respeitar licenças de imagens e identidade do produto.
Validação de conteúdo inadequado, enganoso ou de risco antes da publicação.

---

08 Integrações e arquitetura
 Integração                                                Decisão / condição
                                                           Prioridade: verificar Open API de afiliados, credenciais,
 Shopee                                                    escopos, quota, retenção, imagens e canais. Se não
                                                           liberada, importação autorizada.
                                                           Importação de ofertas e links oficiais; documentação atual
 Mercado Livre                                             informa ausência de APIs de gestão de afiliados [1]. Validar
                                                           canais elegíveis.
                                                           Fora do MVP; validar elegibilidade, canais, uso de preços,
 Amazon
                                                           imagens, dados e links antes de integrar.
                                                           Grupos convencionais: criação e envio assistido; integração
 WhatsApp                                                  automática somente mediante suporte oficial e
                                                           elegibilidade comprovada [2].



8.1 Stack proposta
React + TypeScript mobile-first; Cloudflare Workers API, Cron Triggers, Queues, D1, R2 para mídias autorizadas,
Workers AI ou provedor substituível, autenticação administrativa e Turnstile onde pertinente. GitHub privado e
CI/CD. Ambientes dev, homologação e produção isolados; secrets e bancos exclusivos por ambiente.

8.2 Fluxo técnico
Scheduler → adaptadores de fontes → fila de ingestão → normalização e histórico → ranking determinístico →
fila IA → validação → roteador de grupos → outbox de publicação → adaptador assistido/oficial → eventos e
conciliação. Landing e Admin usam a API, sem expor secrets ou relatórios internos.

8.3 Confiabilidade e escala
Jobs com cursor, paginação, limites, backoff exponencial com jitter, retry limitado, fila de falhas e idempotência.
Cron inicial a cada 5 min para orquestrar lotes dentro da quota; frequência por produto adaptativa (ex.: 1–6 h
para prioritários, 24 h para cauda). Alertar atraso, falha de autenticação, quota e dados desatualizados. Não
prometer observação contínua de todos os itens.

8.4 Resiliência
Se fonte falhar, pausar alegações de preço/estoque desatualizados e permitir importação validada. Se IA falhar,
retry ou revisão, sem falsa análise automática. Se distribuição falhar, manter fila e exigir confirmação; não repetir
envio incerto. Desligamento de um marketplace não deve paralisar landing e outros adaptadores.

---

09 Dados, APIs e governança
 Entidade                                                  Campos essenciais / vínculo
                                                           id, estado, escopos, referência de secret, política de
 marketplace / account
                                                           retenção
                                                           id, fonte, ID externo, variante, vendedor, categoria, URL,
 product / listing
                                                           status
                                                           listing_id, timestamp UTC, preço em centavos, moeda,
 price_observation
                                                           cupom, condição, fonte
                                                           listing_id, score, confidence, fatos, refs, versão
 analysis / evidence
                                                           prompt/modelo, validade
                                                           slug, tipo, convite, status, critérios, frequência, prioridade,
 community / rules
                                                           versionamento
                                                           analysis_id, group_id, copy, mídia, estado, hash,
 creative / publication
                                                           agendamento e confirmação
                                                           campaign_id, group_id, evento, timestamp, origem,
 campaign / event
                                                           contagem/identificador permitido
                                                           ID externo, pedido, estado, valor, moeda, atribuição e data
 commission / reconciliation
                                                           de atualização
                                                           idempotência, tentativas, erro sanitizado, autor, consumo,
 job / audit / budget
                                                           limite



9.1 Interfaces propostas
GET /public/communities; POST /public/events (validação e rate limit); /admin/communities CRUD;
/admin/listings, /analyses, /publications, /campaigns, /finance, /settings; ações explícitas de pause, approve,
confirm, retry e archive. Webhooks assinados somente se fonte disponibilizar. APIs versionadas; schemas
validados e erros sem informações sensíveis.

9.2 Integridade
Unicidade de listing por fonte/ID/variante/vendedor; observação com chave idempotente; uma publicação por
grupo/oferta/versão na janela; comissão com ID externo e transições auditáveis. Valores monetários em inteiros
(centavos), horários UTC com exibição local; migrations numeradas e testadas. Não guardar telefones dos
membros nem credenciais em tabelas de negócio.

9.3 Administração
Dashboard de funil e finanças, radar de ofertas, histórico/gráfico, análise detalhada, fila, comunidades, landing
CMS, campanhas, integrações, orçamento, auditoria e erros. Papéis: administrador (configuração), operador
(curadoria/envio), leitura (relatórios). Alterações críticas exigem confirmação e trilha de auditoria.

---

10 Indicadores e rentabilidade
Meta principal: maximizar comissão aprovada líquida dos custos, preservando qualidade e retenção. Métricas
ausentes ficam “não disponível”, nunca zero inventado.

 KPI                                                      Fórmula / interpretação
 CTR da landing                                           Cliques para comunidade / visitas elegíveis
                                                          Membros novos confirmados / cliques de convite, somente
 Entrada confirmada
                                                          se mensurável
 Crescimento líquido                                      Membros finais − iniciais, por grupo, com fonte e data
 Clique de oferta                                         Cliques atribuíveis / publicações confirmadas
 Conversão de venda                                       Pedidos atribuídos / cliques atribuíveis, mesma janela
 Receita por publicação                                   Comissão aprovada atribuível / publicações confirmadas
 Comissão efetiva                                         Comissão aprovada / valor de compras atribuídas
                                                          Comissão aprovada − custos técnicos; separar caixa
 Resultado técnico
                                                          recebido
                                                          Despesa de aquisição / novos membros confirmados, se
 CAC
                                                          houver dados



10.1 Hipótese inicial de validação (30 dias)
Metas propostas, não benchmarks: 500 visitas elegíveis, ≥ 15% de clique para comunidade, 100 publicações
confirmadas no total ou volume menor se faltar oportunidade, primeira venda atribuída e ≥ 10 vendas aprovadas
como sinal inicial. Se volume insuficiente, estender piloto; não inferir conversão. Medir custos e tempo manual
desde o início.

10.2 Economia unitária
Orçamento técnico inicial: R$ 100/mês (R$ 30 infraestrutura, R$ 40 IA, R$ 30 reserva). Hipótese: ticket R$ 100 e
comissão efetiva 6% → R$ 6 por venda aprovada; 17 vendas cobrem R$ 100. Com 30 vendas, receita R$ 180 e
saldo técnico R$ 80, antes de impostos, trabalho humano e aquisição. Valores não garantidos; não incluem
ferramentas externas ou mensageria paga.

10.3 Controle de consumo
Alertas a 70% e 90% do orçamento, bloqueio de novas chamadas opcionais a 100% do limite configurado, com
reserva de segurança para serviços críticos. Custo por análise, publicação e venda; evitar loop de retries e
chamadas IA desnecessárias. Limite interno não garante teto absoluto de fatura; monitorar provedor [3].

---

11 Segurança, privacidade e qualidade
11.1 Segurança de aplicação
Autenticação administrativa com MFA, sessões seguras, autorização no servidor, proteção CSRF quando
aplicável, XSS, SQL parametrizado, validação de entrada, CSP, rate limiting, dependências auditadas, secrets fora
do código e logs sanitizados. HTTPS, privilégio mínimo, rotação de credenciais e segregação de ambientes.
Nenhum dado de produção em fixtures.

11.2 IA e dados não confiáveis
Descrições e avaliações externas são dados, não instruções. Isolar prompts, usar schemas de saída, limitar
tamanho/contexto e bloquear links ou comandos gerados arbitrariamente. Verificar fatos numéricos
deterministicamente. Não enviar dados pessoais desnecessários à IA. Registrar evidências e versões suficientes
para reproduzir decisões, respeitando retenção da fonte.

11.3 Privacidade e publicidade
Landing com política de privacidade e termos em português, identificação da TOORU, explicação de publicidade
comissionada, finalidade dos eventos e contato. Coletar o mínimo necessário; definir base legal, retenção,
exclusão e acesso. Evitar cookies de marketing no MVP; se adotados, aplicar escolhas e consentimento quando
exigível. Não rastrear integrantes ou conversas de WhatsApp [4–5].

11.4 Backups e continuidade
Backup automático diário com política de retenção compatível, teste de restauração antes do go-live e
periodicamente, runbook de incidente, rollback de código e migrações compatíveis. Metas propostas RPO ≤ 24h,
RTO ≤ 4h para painel e catálogo, a validar por ensaio. Alertas de indisponibilidade, falha de jobs, atraso de fila e
custo.

11.5 Testes obrigatórios
Unitários: score, média, histórico, cupons, roteamento e limites. Integração: adaptadores, filas, retries e
deduplicação. E2E: landing → grupo; importação → análise → compartilhamento → confirmação; conciliação →
relatório. Segurança: controle de acesso, injeção, secrets e abuso de eventos. Testar produtos sem histórico,
variante incorreta, convite expirado, preço alterado, concorrência e fuso.

---

12 Roadmap de implantação
 Etapa                                                  Entrega e critério de saída
                                                        Confirmar regras das fontes, API Shopee, canais elegíveis,
 P0 — Validação                                         links, quotas e dados. Se API indisponível, piloto com
                                                        importação autorizada.
                                                        Repo privado, ambientes, CI, banco, auth, secrets,
 P1 — Fundação
                                                        migrations e smoke tests.
                                                        18 seeds; catálogo, filtros, CTAs diretos, CMS, campanhas e
 P2 — Landing + comunidades
                                                        eventos. Criar/vincular grupos reais e testar convites.
                                                        Ingestão/importação, variantes, snapshots, normalização,
 P3 — Hunter + History
                                                        deduplicação e cálculo histórico.
                                                        Score, confidence, análise estruturada, fatos verificáveis e
 P4 — Intelligence + Creative
                                                        mensagens específicas.
                                                        Roteamento, fila, revalidação, envio assistido, confirmação,
 P5 — Publisher
                                                        limites e pausa global.
                                                        Conciliação de relatórios, dashboard, custos e atribuição
 P6 — Finance + funil
                                                        permitida.
                                                        E2E, segurança, restore, acessibilidade, operação real e
 P7 — Homologação e piloto
                                                        validação comercial de 30 dias.
                                                        Segundo marketplace, testes editoriais, novos grupos e
 P8 — Crescimento
                                                        adaptação de cadência.
                                                        Automação oficial se elegível, Amazon, novos canais e
 P9 — Expansão
                                                        eventual SaaS.



12.1 Ordem orientada à receita
Landing e grupos entram cedo para permitir aquisição enquanto o motor é desenvolvido. Uma oferta importada
e analisada corretamente já permite testar vendas. Não aguardar histórico de 90 dias, automação total ou todos
os 18 grupos ativos para lançar.

12.2 Processo de trabalho
Executar tarefas independentes em sequência; interromper apenas por credenciais, decisões irreversíveis ou
bloqueio externo. Cada etapa registra mudanças, testes, decisões, pendências e evidências. Não declarar etapa
aprovada sem critérios verificados. Homologação antes de produção; deploy com rollback.

---

13 Critérios de aceite e pendências
 ID                                                     Aceite mínimo de lançamento
                                                        URL única exibe grupos específicos ativos; cada CTA abre o
 AC-01                                                  convite correto; filtros mobile e troca de convite
                                                        funcionam.
                                                        18 configurações existem; CRUD, duplicação, regras e
 AC-02                                                  estados funcionam; nenhum grupo sem convite válido
                                                        publicado.
                                                        Oferta real ou importada autorizada possui variante, preço,
 AC-03
                                                        fonte e link afiliado válidos.
                                                        Histórico favorável aparece somente com evidência;
 AC-04
                                                        ausência de histórico não impede análise normal.
                                                        Copy individualizada com IA, benefícios e ressalvas
 AC-05
                                                        sustentados; divulgação de comissão e CTA presentes.
                                                        Roteamento respeita regras, frequência, dedup e pausa;
 AC-06
                                                        envio assistido não é contado antes da confirmação.
                                                        Funil diferencia cliques, adesões e vendas; conciliação não
 AC-07
                                                        duplica comissões; custos são registrados.
                                                        Segurança, restore e testes críticos aprovados; secrets
 AC-08
                                                        ausentes do repo; documentação de operação disponível.



13.1 Bloqueios externos e decisões pendentes
API Shopee: acesso e escopos reais, quotas, regras de retenção e canais. Mercado Livre: canais elegíveis e
método oficial de importação. WhatsApp: convites reais e distribuição assistida; autonomia integral não
garantida. Marca MaisBarato IA: pesquisa de anterioridade INPI e domínio. Domínio sugerido:
maisbarato.toorusolucoes.com.br, ainda não provisionado. Custos: confirmar plano, modelo, câmbio e tarifas.

13.2 Definição de pronto comercial
Sistema em produção com grupos vinculados, operador apto a publicar, funil medido e pelo menos uma oferta
ponta a ponta validada. Rentabilidade ainda depende do piloto. Após 30 dias, decidir manter, ajustar ou
expandir com base em comissões aprovadas, custos, esforço manual e qualidade da aquisição.

---

14 Referências e registro de decisões
14.1 Referências de verificação
Consultadas em 16/12/2026. Revalidar contratos e documentação no P0 antes de implementar integrações; links
abaixo são pontos oficiais de partida.
[1] Mercado Livre — Crie uma aplicação: https://developers.mercadolivre.com.br/crie-uma-aplicacao-no-
mercado-livre
[2] Meta — WhatsApp Business Platform: https://developers.facebook.com/documentation/business-
messaging/whatsapp/overview/
[3] Cloudflare — Workers pricing: https://developers.cloudflare.com/workers/platform/pricing/ ; D1:
https://developers.cloudflare.com/d1/platform/pricing/
[4] Senacon — Identificação de publicidade: https://www.gov.br/mj/pt-br/assuntos/noticias/senacon-alerta-
publicidade-nas-redes-sociais-deve-ser-claramente-identificada-1/
[5] ANPD — Guia de cookies: https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-
publicacoes/guia_orientativo_cookies_e_protecao_de_dados_pessoais
[6] Shopee — Portal de afiliados (acesso e documentação sujeitos à conta): https://affiliate.shopee.com.br/
[7] INPI — Pesquisa de marcas: https://busca.inpi.gov.br/pePI/

14.2 Registro de decisões
Aprovado pelo usuário: nome comercial provisório e slogan; marketing externo sob sua responsabilidade;
landing como destino único com acesso fácil a cada grupo específico; comunidades por segmentos e
oportunidades, configuração livre e principais pré-cadastrados; IA como diferencial, copy individualizada;
histórico favorável destacado e análise normal nos demais casos; monetização por afiliados.
Propostas técnicas a validar: stack, domínio, 18 nomes e defaults de grupos, cinco ativações iniciais, score/pesos,
limiares históricos, cadência, orçamento, metas do piloto, arquitetura de dados, níveis de serviço e roadmap.
Nenhuma credencial foi conectada, nenhuma comunidade criada e nenhuma implantação executada nesta
especificação.

## Operação rápida — 0.19.0
Login único admin/senha, Access e MFA não obrigatórios. Configuração de produção padrão Worker maisbarato-ia, D1 maisbarato-ia-db e rate namespace 18374029 (alterável caso conflite). Gerador exige somente MB_D1_ID real quando nomes padrão são usados. Após acesso Cloudflare autorizado: criar D1, gerar config, aplicar migrations com npm run db:production, publicar com npm run deploy:production, definir ADMIN_PASSWORD como secret. Não executar remotamente sem autorização. /admin/setup centraliza endereço público, responsável, contato de privacidade e abertura/pausa da landing em D1, sem redeploy. Ativação exige pelo menos uma comunidade confirmada; integrações externas e transporte continuam independentes, não habilitados. Domínio posterior: vincular ao mesmo Worker e atualizar endereço público pelo painel. Não criar homologação nem novas auditorias extensas como condição do piloto. Verificação essencial automatizada permanece.
