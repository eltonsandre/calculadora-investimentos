# Proposta de arquitetura — Tarefa 03

**Status:** arquitetura aprovada; evolução incremental em andamento.  
**Base:** aplicação estática em HTML, CSS e JavaScript, publicada no GitHub Pages.  
**Objetivo:** separar domínio financeiro, dados econômicos, simulações e interface sem introduzir backend obrigatório.

## 1. Diretrizes

- JavaScript ES Modules, mantendo HTML/CSS/JS puro.
- Camada de domínio independente do DOM e do Chart.js.
- Funções determinísticas para cálculos: mesmas entradas e mesmas versões de regras produzem os mesmos resultados.
- Dados externos isolados em adaptadores; o motor não faz chamadas HTTP.
- Datas, calendários, indexadores, custos e tributação explícitos.
- Produtos e regras tributárias versionados por vigência.
- Nenhuma alteração nos arquivos atuais até a aprovação desta proposta.

## 2. Estrutura de diretórios proposta

```text
/
├── index.html
├── css/
│   └── styles.css
├── js/
│   ├── app.js                    # inicialização e composição da UI
│   ├── ui/                       # formulários, renderização, gráficos
│   ├── application/              # casos de uso e orquestração
│   ├── domain/
│   │   ├── money/                # valores e precisão
│   │   ├── dates/                # datas, prazos e calendários
│   │   ├── contributions/        # aportes e lotes
│   │   ├── rates/                # indexadores e capitalização
│   │   ├── products/             # CDB, LCI, LCA, Tesouro, poupança
│   │   ├── taxation/             # IR, IOF, isenções e vigências
│   │   ├── inflation/            # séries e deflação
│   │   └── projection/           # projeções e cenários
│   ├── infrastructure/
│   │   ├── economic-data/        # adaptadores BCB e outras fontes
│   │   └── calendars/            # integração com biblioteca de calendário
│   └── shared/
└── tests/
    ├── unit/
    ├── integration/
    └── fixtures/
```

A estrutura é lógica e pode ser ajustada para manter o projeto simples; não é necessário criar uma camada ou arquivo vazio sem responsabilidade concreta.

## 3. Responsabilidades

### UI
Lê entradas, valida campos, apresenta resultados e gráficos. Não calcula juros, impostos ou inflação.

### Application
Orquestra casos de uso, por exemplo:
- simular investimento;
- comparar produtos;
- calcular aporte necessário para uma meta;
- projetar renda futura.

### Domain
Contém regras puras e testáveis:
- lote/aporte;
- produto financeiro;
- indexador e convenção;
- cálculo de rendimento;
- cálculo tributário por lote/evento;
- inflação e valor real;
- projeção.

### Infrastructure
Obtém dados externos e integra bibliotecas de calendário. Deve registrar fonte, série, unidade, data de referência, data de consulta e eventuais falhas. O domínio recebe dados já normalizados.

## 4. Decisões arquiteturais acordadas

### 4.1 Datas e calendário financeiro
Usar uma biblioteca especializada para datas e calendários, em vez de implementar manualmente regras de dias úteis e feriados. A biblioteca concreta será escolhida na etapa de implementação, após verificar compatibilidade com JavaScript no navegador, manutenção, licença e suporte aos calendários necessários.

### 4.2 Resgates parciais e alocação entre lotes
O usuário poderá selecionar manualmente quais lotes deseja resgatar e quanto resgatar de cada um, respeitando o saldo disponível de cada lote e as regras do produto. A seleção automática por FIFO poderá ser adicionada futuramente como conveniência, mas não substituirá a seleção manual.

### 4.3 Persistência das simulações
Começar com persistência local no navegador, sem backend:
- armazenar e recuperar simulações no mesmo navegador/dispositivo;
- manter os dados financeiros no ambiente local;
- encapsular a persistência atrás de uma interface para permitir troca futura de tecnologia;
- avaliar IndexedDB como opção principal caso o volume e a estrutura dos dados justifiquem, evitando acoplar a aplicação diretamente à API de armazenamento.

A sincronização em nuvem fica fora do escopo inicial.

## 5. Contratos conceituais

### ContributionLot
```js
{
  id,
  productId,
  appliedAt,        // data de aplicação
  principal,        // valor aplicado em BRL
  rateTerms,        // indexador e taxa contratada
  costProfileId,
  taxProfileId
}
```

### ProductDefinition
```js
{
  id,
  name,
  accrualConvention,
  calendarId,
  liquidityTerms,
  costProfileId,
  taxProfileId
}
```

### EconomicObservation
```js
{
  seriesId,
  value,
  unit,
  referenceDate,
  publishedAt,
  source,
  retrievedAt
}
```

### SimulationRequest
```js
{
  valuationDate,
  contributions,
  productDefinitions,
  economicAssumptions,
  scenarioId
}
```

Os contratos são ilustrativos; tipos, validações, serialização e semântica serão fechados na implementação.

## 6. Fluxo de cálculo

1. UI valida e envia uma solicitação.
2. Application resolve produtos, premissas e dados necessários.
3. Domain calcula fatores de rentabilidade por período e lote.
4. Domain calcula custos e tributos conforme eventos e regras vigentes.
5. Domain calcula valores nominais e reais.
6. Application devolve resultado estruturado.
7. UI apresenta tabelas, indicadores e gráficos.

## 7. Fontes econômicas

O adaptador de dados deve:
- mapear cada série para sua unidade e periodicidade;
- validar resposta, datas e valores;
- distinguir data de referência e publicação;
- não assumir que o último registro é necessariamente a taxa vigente;
- permitir valores manuais e fallback identificado;
- evitar misturar séries mensais, diárias e anuais.

## 8. Estratégia de testes

- Unitários: datas, fatores de juros, inflação, tributação e custos.
- Integração: lotes + produto + resgate + tributação.
- Regressão: reproduzir cenários da calculadora atual e documentar diferenças esperadas.
- Fixtures: observações econômicas versionadas, para testes determinísticos sem rede.
- Testes de borda: limites de 180/181, 360/361 e 720/721 dias, datas não úteis, mês curto, ano bissexto e resgate parcial.

## 9. Migração segura

1. Preservar a versão atual como referência de regressão.
2. Criar testes que exponham o comportamento atual, sem assumir que ele está correto.
3. Introduzir o novo domínio em paralelo.
4. Migrar primeiro um produto e um cenário controlado.
5. Comparar resultados e documentar diferenças.
6. Trocar a UI para o novo motor somente após aprovação dos testes.
7. Remover o código antigo apenas quando não houver regressões pendentes.

## 10. Decisões ainda pendentes ou adiadas

Estas decisões não impedem a aprovação da estrutura arquitetural, mas deverão ser fechadas antes da implementação dos respectivos componentes:

- Fonte oficial/adequada e convenção de CDI e demais séries.
- Precisão e representação interna de valores monetários.
- Estratégia de atualização/versionamento das regras tributárias.
- Limites entre projeção hipotética e simulação de produto com taxa contratada.
- Escolha nominal da biblioteca de calendário, a ser feita tecnicamente na implementação da infraestrutura.

## 11. Critério de aceite da Tarefa 03

A arquitetura só será considerada aprovada quando:
- responsabilidades e dependências estiverem claras;
- contratos de dados essenciais estiverem definidos;
- decisões arquiteturais essenciais estiverem resolvidas ou explicitamente adiadas;
- plano de migração e testes estiver aprovado;
- nenhuma alteração funcional tenha sido introduzida sem validação.


### 4.4 Separação entre a calculadora existente e o novo simulador

A aplicação terá módulos acessíveis por navegação própria, com objetivos distintos:

- **Calculadora rápida:** preserva a calculadora existente como está, sem reescrita ou migração imediata. Seu comportamento atual será mantido como referência e sua evolução poderá ocorrer separadamente.
- **Simulador de investimentos:** concentra a nova experiência baseada na arquitetura UI / Application / Domain / Infrastructure, incluindo lotes, aportes, rentabilidade, tributação e resgates.
- **Planejamento patrimonial:** poderá ser incorporado como módulo futuro, destinado a metas, aposentadoria e projeções patrimoniais.

Regras de isolamento:
- A calculadora atual não será adaptada ao novo motor como pré-requisito para a evolução do simulador.
- Os módulos poderão compartilhar componentes visuais e utilitários somente quando isso não criar dependência entre regras financeiras distintas.
- A integração entre os módulos ocorrerá pela navegação e por contratos explícitos, não pelo compartilhamento implícito de estado ou lógica de cálculo.
- A interface atual não será alterada até que a etapa específica de navegação seja planejada e aprovada.

A decisão prioriza preservar a funcionalidade existente e permite evoluir o novo simulador sem uma reescrita ampla ou uma migração arriscada.


### 4.5 Persistência local e histórico de eventos

A persistência local da primeira versão será implementada com **IndexedDB**, encapsulada pelo repositório `js/infrastructure/persistence/indexeddb-investment-repository.js`.

Modelo inicial:
- carteira identificada por `portfolioId`;
- lotes identificados por `(portfolioId, lotId)`;
- eventos financeiros imutáveis identificados por `(portfolioId, eventId)`.

Cada resgate gera um evento de histórico com os valores e parâmetros usados no cálculo, incluindo lote, data efetiva, principal e rendimento atribuídos, tributos, valor líquido e versão das regras.

A gravação dos eventos e dos lotes atualizados deve ocorrer em uma única transação IndexedDB. A chave composta do evento impede a inserção repetida do mesmo `eventId` na mesma carteira; se houver duplicidade, a transação inteira é abortada e os saldos não são atualizados.

O repositório não substitui backup. Os dados permanecem locais ao navegador/dispositivo e podem ser perdidos se o armazenamento do navegador for limpo. Sincronização em nuvem, exportação/importação e recuperação entre dispositivos ficam fora desta etapa.


A suíte automatizada testa o contrato transacional do adaptador com um test double de IndexedDB. Antes da integração com a interface, a implementação também deverá ser exercitada em navegadores reais (ao menos Chromium e Firefox), pois o test double não substitui a validação de compatibilidade e comportamento da API nativa.
