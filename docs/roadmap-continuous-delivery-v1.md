# InvestLab — Roadmap de desenvolvimento e entregas contínuas

**Documento de continuidade do projeto**  
**Repositório:** https://github.com/eltonsandre/calculadora-investimentos  
**Branch principal:** `main`  
**Atualizado em:** 2026-12-06  
**Objetivo:** permitir retomar o trabalho em uma sessão limpa sem perder decisões, escopo, estado atual e próxima entrega.

---

## 1. Direção do produto

O InvestLab será um simulador e organizador de investimentos, começando por uma carteira de renda fixa com CDB prefixado.

Princípios de desenvolvimento:

1. Entregar valor utilizável continuamente; não esperar a conclusão de todo o MVP para publicar.
2. Cada entrega deve ser pequena, demonstrável e verificável.
3. Não apresentar dados sintéticos ou estimativas incompletas como cálculos financeiros reais.
4. Preservar o simulador rápido existente enquanto a nova experiência evolui.
5. Manter domínio financeiro independente de UI, navegador, rede e bibliotecas de visualização.
6. Não declarar testes, publicação ou release como concluídos sem evidência.
7. Atualizar este roadmap e a página pública “Em construção” após mudanças relevantes.

## 2. Experiências e navegação

Menu principal já separado em três áreas:

- **Simulador rápido:** calculadora original, preservada.
- **Minha carteira:** nova experiência de carteira local.
- **Em construção (WIP):** acompanhamento público das etapas e entregas.

Páginas:
- `index.html` — simulador rápido.
- `carteira.html` — carteira.
- `em-construcao.html` — roadmap público.

Estilos relacionados:
- `css/styles.css`
- `css/portfolio.css`
- `css/navigation.css`
- `css/roadmap.css`

A experiência da carteira usa:
- `js/portfolio-app.js`
- `js/infrastructure/persistence/indexeddb-investment-repository.js`

## 3. Escopo do MVP 1 — Carteira CDB prefixado

Documento de escopo aprovado:
https://github.com/eltonsandre/calculadora-investimentos/blob/main/docs/mvp-1-scope-v1.md

### Dentro do MVP

- Criar e identificar carteira local.
- Cadastrar aplicações CDB prefixado; cada aplicação é um lote independente.
- Visualizar aplicações/lotes.
- Consultar saldo bruto, rendimento, IR, IOF e saldo líquido, quando regras e dados de produção estiverem disponíveis e validados.
- Registrar aportes e resgates no histórico.
- Resgates integrais e parciais.
- Persistência no IndexedDB do navegador.
- Quatro áreas funcionais: Resumo, Investimentos, Movimentações e Operações.

### Fora do MVP 1

- CDB pós-fixado com CDI histórico real.
- Tesouro Direto, LCI/LCA e poupança na carteira.
- Sincronização em nuvem e backup automático.
- Projeções patrimoniais e planejamento de aposentadoria.

## 4. Estado atual — confirmado no repositório

### Entregue no código

- Simulador rápido original preservado.
- Menu principal separado em Simulador rápido, Minha carteira e Em construção.
- Página de carteira com criação de carteira.
- Persistência de carteiras no IndexedDB.
- Listagem de carteiras persistidas via `listPortfolios()`.
- Abertura de carteira e lembrança da última carteira selecionada no navegador.
- Página pública de roadmap/WIP.
- Repositório IndexedDB com stores `portfolios`, `lots` e `events`.
- Operações atômicas de criação de carteira e de resgate já implementadas no adaptador.
- Casos de uso financeiros de CDB prefixado, tributação e resgates descritos nos contratos e documentos de arquitetura.

### Ainda não entregue como fluxo de produto

- Cadastro de aplicações CDB pela interface.
- Evento de aporte persistido junto ao lote.
- Resumo de posição calculado e apresentado na carteira.
- Lista unificada de movimentações (aportes e resgates) na UI.
- Fluxo de resgate integrado à UI.
- Validação do IndexedDB real em Chromium e Firefox para a jornada completa.
- Release formal com versão e notas.

### Atenção à validação

O histórico do projeto registra uma execução anterior de CI com **144/144 testes aprovados** antes das últimas alterações de navegação e da inclusão de `listPortfolios()`/seu teste. A execução de CI para os commits mais recentes não foi confirmada. Portanto, reexecutar `npm test` e conferir GitHub Actions antes de declarar a nova base validada.

O test double em `tests/fixtures/fake-indexeddb.js` verifica o contrato transacional usado nos testes, mas não substitui testes em navegadores com IndexedDB real.

## 5. Roadmap incremental

### Etapa A — Fundação de carteira

**Estado:** implementada em primeira versão; precisa de validação contínua.

- [x] Criar página separada para carteira.
- [x] Criar carteira local.
- [x] Persistir carteira em IndexedDB.
- [x] Listar carteiras existentes.
- [x] Preservar simulador rápido.
- [x] Separar menu e publicar página WIP.
- [ ] Executar testes após os commits mais recentes.
- [ ] Testar criação, listagem e reabertura no navegador real.
- [ ] Tratar estados de erro e indisponibilidade de IndexedDB.

**Critério de aceite:** o usuário consegue criar uma carteira, vê-la na listagem e reabri-la após recarregar a página no mesmo navegador.

### Etapa B — Cadastro de aplicações e aportes

**Próxima entrega de desenvolvimento.**

- [ ] Definir e documentar o contrato do evento `CONTRIBUTION`.
- [ ] Implementar `commitContribution` no repositório, incluindo carteira, evento e lote na mesma transação IndexedDB.
- [ ] Implementar caso de uso para registrar aporte.
- [ ] Validar campos: carteira, identificação do lote, produto CDB prefixado, data de aplicação, principal e taxa anual.
- [ ] Criar formulário de aplicação na carteira.
- [ ] Persistir o lote e o evento de aporte atomicamente.
- [ ] Exibir aplicações cadastradas.
- [ ] Exibir histórico de aportes.
- [ ] Adicionar testes unitários e de integração, incluindo rollback/duplicidade.
- [ ] Atualizar a página WIP.

**Critério de aceite:** o usuário consegue cadastrar uma aplicação CDB prefixado e, após recarregar, encontra o lote e seu aporte no histórico. Se qualquer parte da gravação falhar, nenhuma parte deve ser persistida.

**Entrega contínua sugerida:** publicar assim que o fluxo de cadastro e persistência estiver testado, mesmo que ainda não exista cálculo de saldo atualizado.

### Etapa C — Posição da carteira

- [ ] Integrar calendário de produção com fonte/versão identificadas.
- [ ] Integrar regras tributárias de produção com vigência e fonte identificadas.
- [ ] Implementar consulta da posição por data de avaliação.
- [ ] Calcular saldo bruto e rendimento por lote.
- [ ] Calcular IOF e IR por lote conforme prazo e perfil tributário.
- [ ] Exibir saldo líquido e totais consolidados.
- [ ] Mostrar claramente data de avaliação, fontes, versões e eventuais indisponibilidades.
- [ ] Bloquear cálculo financeiro real se calendário ou regras necessárias estiverem ausentes/incompletos.
- [ ] Testar limites de prazo, datas, feriados e arredondamento.

**Critério de aceite:** posição por lote e consolidada reproduzível, explicável e calculada com dados/regras identificados. Não usar fixtures sintéticas como regras de produção.

### Etapa D — Resgates e movimentações

- [ ] Integrar simulação de resgate integral na UI.
- [ ] Integrar resgate parcial com seleção explícita de lote e valor.
- [ ] Exibir prévia de principal resgatado, rendimento bruto, IOF, IR e valor líquido.
- [ ] Confirmar operação e persistir evento e lote atualizado atomicamente.
- [ ] Exibir histórico unificado de aportes e resgates.
- [ ] Reconciliar posição atual a partir dos lotes e eventos.
- [ ] Cobrir duplicidade de evento, falha transacional e resgates inválidos.
- [ ] Testar múltiplos lotes e resgates sucessivos.

**Critério de aceite:** o usuário realiza resgates integrais e parciais, vê o histórico e, após recarregar, os lotes e saldos permanecem consistentes.

### Etapa E — Resumo e acabamento do MVP 1

- [ ] Resumo com total aplicado, saldo bruto, tributos estimados/realizados e saldo líquido.
- [ ] Áreas Resumo, Investimentos, Movimentações e Operações coerentes com o escopo aprovado.
- [ ] Acessibilidade por teclado e leitores de tela.
- [ ] Responsividade desktop e mobile.
- [ ] Testes em Chromium e Firefox com IndexedDB real.
- [ ] Teste da jornada ponta a ponta.
- [ ] README com instruções, limitações, persistência local e aviso de ausência de backup/sincronização.
- [ ] Atualizar documentação de arquitetura e contratos.

**Critério de aceite do MVP 1:** jornada completa de criar carteira, cadastrar aplicações, consultar posição, resgatar e consultar histórico, com persistência e cálculos validados.

## 6. Entregas contínuas e versionamento

Não aguardar a conclusão integral do MVP para publicar funcionalidades utilizáveis.

### Ciclo de cada entrega

1. Escolher um incremento pequeno.
2. Implementar sem quebrar as áreas já publicadas.
3. Adicionar/atualizar testes.
4. Executar `npm test`.
5. Conferir GitHub Actions e registrar o resultado real.
6. Atualizar documentação e página WIP.
7. Publicar em `main`, quando validado.
8. Criar Release/tag quando houver incremento funcional relevante.
9. Escrever notas com novidades, correções, testes e limitações conhecidas.

### SemVer

- `0.x.y`: evolução pré-1.0.
- Patch (`0.1.1`): correções sem nova funcionalidade relevante.
- Minor (`0.2.0`): funcionalidade nova compatível.
- Major (`1.0.0`): primeira versão estável, somente quando os critérios de aceite do MVP forem atendidos.

A numeração acima é uma convenção; consultar tags/releases existentes antes de escolher a próxima versão. Não criar uma Release apenas por alteração documental ou commit interno trivial.

## 7. Regras financeiras e técnicas que não podem ser perdidas

- Cada aporte é um lote independente, com data e taxa próprias.
- CDB prefixado: taxa anual efetiva, base 252 dias úteis.
- Datas financeiras em ISO; não depender do timezone local para cálculos.
- Prazo tributário em dias corridos.
- IR regressivo de renda fixa: 22,5% até 180 dias; 20% de 181 a 360; 17,5% de 361 a 720; 15% acima de 720, conforme perfil aplicável.
- IOF regressivo conforme regra aplicável, antes da base de IR.
- Tributos calculados por lote e evento de resgate.
- Resgate parcial requer alocação explícita de principal e rendimento à parcela resgatada; não presumir FIFO como regra universal.
- Não arredondar valores intermediários prematuramente.
- CDI real exige série oficial DI/B3; não aproximar por Selic × 0,99.
- Não utilizar `tests/fixtures/*` na aplicação como fonte de regras financeiras reais.
- Dados, calendários, regras e vigências precisam ser identificados/versionados.
- Sem dados oficiais suficientes, bloquear o cálculo/operação dependente ou indicar indisponibilidade claramente.

Documentos de referência:
- [Escopo MVP 1](mvp-1-scope-v1.md)
- [Arquitetura](architecture-proposal-v1.md)
- [Regras financeiras](financial-rules-v1.md)
- [Contrato do motor de rentabilidade](return-engine-contract-v1.md)
- [Contrato do motor tributário](tax-engine-contract-v1.md)
- [Perfis tributários por produto](tax-product-profiles-v1.md)
- [Calendário](calendar-integration-v1.md)
- [Convenção de acumulação CDI](cdi-accrual-convention-v1.md)

## 8. Próxima tarefa recomendada para a próxima sessão

**Implementar a gravação atômica de aportes.**

Ordem de trabalho:

1. Ler o adaptador IndexedDB atual e os testes existentes.
2. Definir o formato do evento `CONTRIBUTION` e a operação `commitContribution`.
3. Implementar teste que comprove gravação conjunta de evento e lote.
4. Implementar o caso de uso de registro de aporte.
5. Criar a UI de cadastro CDB prefixado e conectar ao caso de uso.
6. Exibir lote e aporte após gravação e após recarregar a página.
7. Rodar a suíte, verificar CI e testar no navegador.
8. Atualizar roadmap/WIP e publicar a entrega se os critérios forem atendidos.

Não iniciar a posição financeira antes de resolver a persistência de aportes. Não implementar resgates na UI antes de ter o ciclo de aporte e a posição testados.

## 9. Como retomar em uma sessão limpa

Começar lendo este documento e os contratos listados na seção 7. Em seguida, consultar a branch `main` para confirmar o estado real dos arquivos e commits; este roadmap é um guia de continuidade, não substitui a inspeção do código atual.

**Instrução de retomada:** continuar pelo item 8 — gravação atômica de aportes — trabalhando em incrementos pequenos e entregáveis. Manter o simulador rápido preservado, atualizar a página WIP após cada entrega relevante e não declarar sucesso de testes/CI sem executar e verificar.
