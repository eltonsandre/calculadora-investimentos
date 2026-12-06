# Contrato do Motor de Rentabilidade — Tarefa 04

**Status:** contrato conceitual aprovado; implementação ainda não iniciada.  
**Projeto:** InvestLab — `eltonsandre/calculadora-investimentos`

## 1. Objetivo e responsabilidade

O Motor de Rentabilidade calcula a evolução do principal e o saldo bruto de cada lote de investimento até uma data de avaliação.

O motor deve ser independente da interface, determinístico e testável. Para as mesmas entradas, dados econômicos e versões de convenções/regras, deve produzir os mesmos resultados.

### Fora do escopo deste motor

- IR, IOF e isenções: responsabilidade do Motor Tributário.
- Tarifas, custódia e outras despesas: responsabilidade do Motor de Custos.
- Deflação e poder de compra: responsabilidade do Motor de Inflação.
- Consulta HTTP ou acesso direto a APIs: responsabilidade da infraestrutura de dados.
- Renderização, DOM e gráficos: responsabilidade da UI.

O resultado deste motor é bruto e não deve ser apresentado como valor líquido disponível para resgate.

## 2. Entradas conceituais

A solicitação deverá conter:

- `valuationDate`: data em que os lotes serão avaliados.
- `lots`: lotes independentes, cada um com identificador, produto, data exata de aplicação, principal e condições de taxa.
- `productDefinitions`: convenção de acumulação, calendário e características de remuneração necessárias ao cálculo.
- `economicData`: observações históricas normalizadas dos indexadores utilizados.
- `economicAssumptions`: premissas explícitas para períodos futuros, quando aplicável.
- Identificadores/versões das convenções e regras utilizadas.

Exemplo ilustrativo, não um schema final:

```js
const request = {
  valuationDate: "2027-12-31",
  lots: [
    {
      id: "lot-001",
      productId: "cdb",
      appliedAt: "2026-12-01",
      principal: 10000,
      rateTerms: {
        type: "CDI_PERCENT",
        percentage: 110
      }
    }
  ],
  economicData: {
    CDI: []
  }
};
```

Datas devem ser tratadas como datas civis, sem deslocamentos acidentais por fuso horário. A representação e validação definitivas serão definidas nos tipos de domínio.

## 3. Processamento obrigatório

O motor deverá:

1. Calcular cada lote individualmente, preservando seu identificador e sua data de aplicação.
2. Respeitar a data exata de aplicação e a data de avaliação.
3. Aplicar a convenção de acumulação e o calendário definidos para o produto/indexador.
4. Usar fatores/séries diárias efetivas quando a remuneração depender de indexador diário, como CDI; não substituir CDI por aproximação baseada em Selic.
5. Suportar capitalização e periodicidade apropriadas a cada modalidade, sem impor uma conversão mensal universal.
6. Manter precisão interna e evitar arredondamentos intermediários desnecessários.
7. Distinguir observações históricas de premissas futuras.
8. Permitir avaliação em datas intermediárias.
9. Validar ausência, duplicidade, inconsistência ou lacunas de dados necessários, sem preencher silenciosamente dados faltantes.
10. Informar quais dados, premissas, convenções e versões foram efetivamente utilizados.

## 4. Saída conceitual

O resultado deve conter uma visão por lote e uma visão consolidada.

### Resultado por lote

- Identificador do lote e do produto.
- Data inicial e data de avaliação.
- Principal original.
- Fator acumulado de rentabilidade.
- Rendimento bruto acumulado.
- Saldo bruto.
- Referências das observações, premissas e convenções utilizadas.

### Resultado consolidado

- Soma dos principais.
- Soma dos rendimentos brutos.
- Soma dos saldos brutos.
- Data de avaliação.
- Metadados e avisos relevantes sobre dados ou premissas.

Os valores devem manter precisão interna; a formatação monetária em BRL com duas casas decimais pertence à apresentação.

## 5. Tratamento de dados e erros

- O motor não realiza chamadas de rede.
- Dados econômicos devem chegar normalizados pela infraestrutura.
- Uma série deve carregar unidade, periodicidade, data de referência, fonte e metadados de publicação/consulta.
- Dados insuficientes para um cálculo confiável devem produzir erro ou aviso estruturado, nunca uma taxa inventada.
- Projeções futuras devem ser identificadas como premissas, não como observações históricas nem previsões garantidas.

## 6. Testabilidade

O motor deverá permitir testes determinísticos com fixtures locais, cobrindo ao menos:

- taxa prefixada;
- remuneração indexada ao CDI com fatores diários;
- datas de aplicação e avaliação em dias úteis e não úteis;
- períodos que atravessem feriados, meses curtos e ano bissexto;
- lote avaliado na própria data de aplicação e em data posterior;
- múltiplos lotes com datas e taxas diferentes;
- lacunas e inconsistências nas séries;
- ausência de arredondamento prematuro;
- premissas futuras claramente separadas do histórico.

Os testes tributários, de custos e de inflação serão executados nos respectivos motores e nos testes integrados posteriores.

## 7. Pontos que precisam ser fechados antes da implementação

Este contrato define responsabilidades e formato conceitual, mas não fecha detalhes técnicos que exigem decisão e validação próprias:

- Schema definitivo de taxas e produtos suportados na primeira entrega.
- Convenções matemáticas exatas para cada modalidade de remuneração.
- Fonte, unidade, calendário e convenção de acumulação para cada série econômica.
- Política para lacunas de séries e datas sem observação.
- Biblioteca e API concreta de calendário.
- Representação numérica interna e estratégia de precisão.

Esses pontos deverão ser definidos antes ou durante a implementação do componente correspondente, com testes de referência. Não se deve presumir uma convenção financeira apenas pelo nome do indexador.

## 8. Critério de aceite do contrato

- Responsabilidades e limites do motor estão claros.
- Entradas e saídas conceituais estão documentadas.
- Histórico e premissas futuras são distinguíveis.
- Cálculo por lote e precisão interna são requisitos explícitos.
- Tributação, custos, inflação, rede e UI permanecem fora do motor.
- Nenhuma implementação foi iniciada apenas com base em detalhes ainda não especificados.
