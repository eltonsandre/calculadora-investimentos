# Proposta de arquitetura — Tarefa 03

**Status:** proposta para revisão; nenhuma implementação de arquitetura autorizada ainda.  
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
│   │   └── calendars/            # calendário de dias úteis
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
Obtém dados externos e calendários. Deve registrar fonte, série, unidade, data de referência, data de consulta e eventuais falhas. O domínio recebe dados já normalizados.

## 4. Contratos conceituais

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

## 5. Fluxo de cálculo

1. UI valida e envia uma solicitação.
2. Application resolve produtos, premissas e dados necessários.
3. Domain calcula fatores de rentabilidade por período e lote.
4. Domain calcula custos e tributos conforme eventos e regras vigentes.
5. Domain calcula valores nominais e reais.
6. Application devolve resultado estruturado.
7. UI apresenta tabelas, indicadores e gráficos.

## 6. Fontes econômicas

O adaptador de dados deve:
- mapear cada série para sua unidade e periodicidade;
- validar resposta, datas e valores;
- distinguir data de referência e publicação;
- não assumir que o último registro é necessariamente a taxa vigente;
- permitir valores manuais e fallback identificado;
- evitar misturar séries mensais, diárias e anuais.

## 7. Estratégia de testes

- Unitários: datas, fatores de juros, inflação, tributação e custos.
- Integração: lotes + produto + resgate + tributação.
- Regressão: reproduzir cenários da calculadora atual e documentar diferenças esperadas.
- Fixtures: observações econômicas versionadas, para testes determinísticos sem rede.
- Testes de borda: limites de 180/181, 360/361 e 720/721 dias, datas não úteis, mês curto, ano bissexto e resgate parcial.

## 8. Migração segura

1. Preservar a versão atual como referência de regressão.
2. Criar testes que exponham o comportamento atual, sem assumir que ele está correto.
3. Introduzir o novo domínio em paralelo.
4. Migrar primeiro um produto e um cenário controlado.
5. Comparar resultados e documentar diferenças.
6. Trocar a UI para o novo motor somente após aprovação dos testes.
7. Remover o código antigo apenas quando não houver regressões pendentes.

## 9. Decisões ainda necessárias

- Biblioteca ou implementação própria para datas e calendário de feriados.
- Política de resgate parcial e alocação do resgate entre lotes.
- Fonte oficial/adequada e convenção de CDI e demais séries.
- Precisão e representação interna de valores monetários.
- Persistência local de simulações (se desejada) e privacidade.
- Estratégia de atualização/versionamento das regras tributárias.
- Limites entre projeção hipotética e simulação de produto com taxa contratada.

## 10. Critério de aceite da Tarefa 03

A arquitetura só será considerada aprovada quando:
- responsabilidades e dependências estiverem claras;
- contratos de dados essenciais estiverem definidos;
- decisões pendentes estiverem resolvidas ou explicitamente adiadas;
- plano de migração e testes estiver aprovado;
- nenhuma alteração funcional tenha sido introduzida sem validação.
