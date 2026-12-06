# Convenção de acumulação do CDI — v1

**Projeto:** InvestLab  
**Status:** convenção matemática aprovada; regra de datas esclarecida com base na documentação B3; implementação ainda não iniciada.  
**Escopo:** CDB pós-fixado remunerado por percentual da Taxa DI (CDI).

## 1. Decisão central

O CDI não deve ser sintetizado a partir da Selic nem de uma aproximação fixa. A fonte de observações históricas será a série oficial da Taxa DI Over divulgada pela B3, com taxa anual efetiva em percentual e base de 252 dias úteis.

Fontes:
- B3 — metodologia de apuração da Taxa DI: https://www.b3.com.br/pt_br/market-data-e-indices/indices/indices-de-segmentos-e-setoriais/di/metodologia-de-apuracao-da-taxa/
- B3 — metodologia de cálculo acumulado de DI: https://www.b3.com.br/pt_br/market-data-e-indices/indices/indices-de-segmentos-e-setoriais/di/metodologia-de-calcudo-acumulado-de-di/
- B3 — Manual do Produto CDB, versão 1.3, julho/2017: https://www.b3.com.br/data/files/E9/24/20/40/0D331610D1820216790D8AA8/Manual-do-Produto-Certificado-de-Deposito-Bancario-CDB.pdf

A B3 informa que a Taxa DI é apurada com base em operações de depósitos interfinanceiros extra-grupo de um dia útil e divulgada como taxa anual. Desde 01/10/2018, há critérios mínimos de quantidade e volume; se não forem atendidos, a metodologia prevê fallback para a Selic Over do próprio dia, sujeito às condições publicadas pela B3. O InvestLab deve consumir a Taxa DI final publicada, sem tentar reproduzir a apuração de mercado.

## 2. Conversão da taxa anual em fator diário

Para uma observação DI anual DI_k, em percentual ao ano, base 252:

    dailyRate = (1 + DI_k / 100)^(1 / 252) - 1

Para um produto remunerado a p% do CDI:

    dailyFactor = 1 + dailyRate * (p / 100)

O fator acumulado é o produtório dos fatores diários correspondentes ao período:

    accumulatedFactor = product(dailyFactor_k)
    grossBalance = principal * accumulatedFactor

Não se deve converter CDI em taxa mensal fixa, multiplicar taxa anual por percentual sem conversão diária, ou substituir a série DI por Selic * 0.99.

## 3. Convenção de datas e observações

A metodologia pública de DI acumulado da B3 descreve o intervalo da data inicial **inclusive** até a data final **exclusive**. Essa é a convenção de referência proposta para a série de fatores DI.

Para a implementação:
- Cada observação deve ter referenceDate, annualRatePercent, source, publishedAt e metadados de recuperação.
- A aplicação e a avaliação são datas civis.
- O adaptador seleciona as observações/fatores do intervalo conforme a convenção explícita do produto.
- Não se cria fator em sábado, domingo ou feriado sem observação DI.
- A data de avaliação é limite exclusivo para o intervalo de fatores, conforme a convenção de acumulação DI da B3.
- A data inicial é inclusiva nessa convenção.
- A correspondência entre data de referência da observação e período de apropriação deve ser preservada pelo adaptador da série; não deslocar datas por suposição nem usar o calendário ANBIMA para inventar observações.

**Importante:** o motor atual countBusinessDays usa o intervalo (appliedAt, valuationDate], apropriado ao contrato do CDB prefixado já aprovado. Ele não deve ser reutilizado automaticamente para selecionar observações CDI. A série CDI precisa de um seletor de período próprio, que implemente o intervalo [startDate, endDate) e valide as datas de referência disponíveis.

## 4. Calendário do CDI

O calendário de acumulação do CDI será definido pela própria série de observações DI divulgada pela B3 e pela convenção oficial aplicável à série, e não por uma cópia do calendário nacional ANBIMA.

Consequências:
- O calendário ANBIMA continua sendo a referência inicial do CDB prefixado, sujeita à confirmação contratual do produto.
- Para CDI, a presença de uma observação válida DI é a evidência de que existe fator diário para a data de referência.
- Não inferir que todo dia útil ANBIMA terá observação DI.
- Não inferir que toda data sem observação é feriado: pode ser lacuna de dados, falha de publicação ou exceção operacional.
- Se faltar uma observação esperada dentro do período, interromper o cálculo com erro estruturado de lacuna. Não carregar a taxa anterior automaticamente.
- Feriados prolongados e datas especiais devem ser tratados com base na série e metodologia B3, sem sintetizar uma taxa para dias sem observação.

A B3 descreve procedimentos especiais em datas como Natal e Ano Novo, incluindo operações com prazo de um ou dois overnights para a apuração. O motor deve consumir a taxa final publicada, não recriar essa apuração.

## 5. Precisão e arredondamento

Há duas camadas que não podem ser confundidas:

### 5.1 Simulação genérica do InvestLab

A regra geral aprovada para o motor é manter precisão interna e não arredondar prematuramente. O cálculo genérico deverá preservar os valores observados com a precisão da fonte e multiplicar fatores sem arredondamentos intermediários adicionais, até a camada de apresentação.

### 5.2 Reprodução de convenção registrada específica

O Manual do Produto CDB da B3 (versão 1.3, julho/2017), item 13.4, documenta esta sequência para o CDB pós-fixado registrado:
- taxa DI anual informada com duas casas;
- expoente 1/252 considerado com 9 casas decimais sem arredondamento;
- base (1 + taxaDI/100) considerada com 6 casas decimais sem arredondamento;
- taxa DI diária (a expressão elevada a 1/252 menos 1) arredondada a 8 casas;
- aplicação do percentual contratado sobre essa taxa DI diária;
- resultado acumulado truncado a 16 casas após cada aplicação do fator diário;
- fator acumulado final arredondado a 8 casas;
- valor atualizado truncado a duas casas na etapa monetária indicada pelo manual.

A metodologia pública de DI acumulado da B3 descreve a mesma distinção essencial: TDI_k é arredondada a 8 casas; o fator aplicado (1 + TDI_k × p/100) é considerado com 16 casas sem arredondamento; o produtório intermediário é truncado a 16 casas após cada fator; e o fator final é arredondado a 8 casas.

Essas regras pertencem à convenção descrita naquele manual/sistema de registro. Não devem ser impostas a todo CDB do mercado sem confirmação de que o contrato/produto segue essa metodologia. O motor deverá permitir selecionar um perfil de precisão, por exemplo:
- FULL_PRECISION: simulação genérica sem arredondamento intermediário;
- B3_CDB_REGISTERED_V1_3: reprodução explícita da metodologia do manual citado, somente quando aplicável e após confirmar que não existe versão normativa mais recente para o caso.

## 6. Contrato de dados sugerido

Exemplo ilustrativo de observação normalizada:

    {
      "seriesId": "B3_DI_OVER",
      "referenceDate": "2026-12-04",
      "annualRatePercent": 14.9,
      "unit": "PERCENT_PER_YEAR",
      "dayCountBasis": 252,
      "source": "B3",
      "publishedAt": "timestamp ISO 8601",
      "retrievedAt": "timestamp ISO 8601"
    }

O valor de taxa acima é apenas ilustrativo e não representa uma cotação histórica real.

O conjunto de dados deverá identificar:
- cobertura temporal;
- sequência de datas de referência;
- unidade e base;
- fonte e versão da metodologia;
- data/hora de publicação e consulta;
- lacunas conhecidas ou falhas de obtenção.

## 7. Testes necessários antes de integrar ao motor

1. Taxa DI zero: fator diário igual a 1.
2. Taxa DI positiva e percentual CDI de 100%.
3. Percentual CDI diferente de 100% (por exemplo, 90% e 110%).
4. Acumulação de vários fatores por produtório.
5. Intervalo inicial inclusivo e final exclusivo.
6. Fim de semana e feriado prolongado sem observação diária artificial.
7. Data de avaliação igual à data inicial: fator acumulado igual a 1.
8. Lacuna de observação no meio do período: erro explícito.
9. Observações duplicadas ou fora de ordem: erro explícito.
10. Precisão genérica versus perfil B3 registrado, com fixtures de referência.
11. Fallback DI = Selic Over quando publicado pela B3: consumir o valor DI final da fonte; não recalcular fallback localmente.
12. Datas especiais com observações DI válidas e sem observação, sem inferência automática.

## 8. Decisões propostas para aprovação

- **Fonte:** Taxa DI Over oficial publicada pela B3.
- **Unidade:** percentual anual efetivo, base 252 dias úteis.
- **Fator diário:** (1 + DI/100)^(1/252) - 1.
- **Percentual CDI:** aplicar sobre o fator de rendimento diário: 1 + dailyRate * percentage/100.
- **Acumulação:** produtório dos fatores diários.
- **Período da série DI:** inicial inclusiva e final exclusiva, conforme metodologia de acumulado DI da B3.
- **Calendário:** sequência de observações válidas da própria série DI; não reutilizar automaticamente o calendário ANBIMA.
- **Lacunas:** erro; nunca carregar taxa anterior ou inventar observação.
- **Precisão:** perfil genérico sem arredondamento intermediário; perfil de reprodução B3 separado e selecionável apenas quando a metodologia contratual for aplicável.
- **Escopo:** esta especificação é para CDI pós-fixado; não altera a convenção do CDB prefixado.

## 9. Regra de datas esclarecida

O Manual do Produto CDB da B3 (versão 1.3, julho/2017) estabelece que, no CDB pós-fixado registrado descrito pelo manual, a apropriação ocorre em dias úteis a partir da data de emissão até a data de apuração. O Anexo I determina que a data de emissão deve necessariamente ser um dia útil. Isso permite fixar a seguinte regra para o perfil compatível com esse contrato:

- `appliedAt` no motor CDI representa a **data efetiva de emissão/aplicação**, e não a data em que o usuário enviou uma ordem ou iniciou uma solicitação no aplicativo.
- Para o perfil de CDB registrado conforme esse manual, `appliedAt` deve ser dia útil. Se a ordem foi enviada em sábado, domingo ou feriado, deve-se obter a data efetiva de emissão/liquidação do comprovante ou das condições do produto.
- O InvestLab **não deslocará automaticamente** uma aplicação feita em dia não útil para o próximo dia útil. Sem a data efetiva, deve solicitar a informação ou sinalizar que não é possível calcular com segurança.
- Para uma data efetiva de emissão `D` e uma data de avaliação `V`, a seleção das observações DI segue o intervalo de referência `[D, V)`: a observação de D é incluída; a observação com referência exatamente em V não é incluída.
- A observação DI de uma data útil representa o fator diário aplicado no período overnight correspondente. Em finais de semana e feriados prolongados, a metodologia da B3 pode considerar operações com mais de um overnight na apuração da taxa; o motor consome a taxa DI final publicada para a data, sem inventar observações em datas sem publicação.
- Se a data de avaliação for igual à data efetiva de aplicação, o produtório é vazio e o fator acumulado é 1.

Essa regra é específica para o perfil de CDB cuja convenção corresponda ao manual citado. Produtos de varejo podem ter data de ordem, liquidação e início de remuneração diferentes; a aplicação deverá guardar esses conceitos separadamente quando as condições do produto assim determinarem.

Fonte: Manual do Produto CDB B3, itens 13.1.1, 13.4 e Anexo I, alínea “f” — https://www.b3.com.br/data/files/E9/24/20/40/0D331610D1820216790D8AA8/Manual-do-Produto-Certificado-de-Deposito-Bancario-CDB.pdf

## 10. Fonte histórica e formato disponível

A página oficial da B3 para a série histórica do DI encaminha para a área de dados via FTP. A documentação pública informa que os arquivos diários seguem o padrão `YYYYMMDD.txt`, em que a data no nome corresponde à data da taxa. O conteúdo usa um inteiro sem separador decimal: por exemplo, `000002320` representa `23,20%`.

Fontes:
- Série histórica do DI: https://www.b3.com.br/pt_br/market-data-e-indices/indices/indices-de-segmentos-e-setoriais/serie-historica-do-di.htm
- Dados via FTP e descrição do formato: https://www.b3.com.br/pt_br/market-data-e-indices/indices/indices-de-segmentos-e-setoriais/dados-via-ftp.htm

Para a aplicação estática, a recomendação é não fazer a UI depender diretamente do FTP. A infraestrutura deverá importar os arquivos diários para fixtures/datasets locais versionados, preservando o arquivo de origem, a data de referência, o valor convertido, a URL/protocolo de origem e a data de captura. A atualização automática ou um serviço intermediário poderá ser avaliado em etapa futura; não faz parte do motor puro.

## 11. Pendências antes da implementação

- Definir e validar a estratégia operacional para importar a série histórica do FTP B3 e preservar os arquivos originais.
- Verificar se há versão mais recente do Manual do Produto CDB ou norma específica aplicável ao produto que será reproduzido; a versão 1.3 é de julho/2017 e deve ser tratada como referência documental, não como garantia de que todos os produtos atuais a seguem.
- Definir como representar fatores DI que cubram intervalos especiais de mais de um overnight, sem duplicar ou omitir períodos.
- Criar fixtures oficiais de referência e validar a fórmula com casos calculados independentemente antes de implementar o acumulador.



## 12. Esclarecimento de precisão confirmado nas fontes

A leitura conjunta da metodologia pública de DI acumulado e do item 13.4 do Manual do Produto CDB v1.3 esclarece a ordem das operações. Não se deve arredondar o fator aplicado `1 + TDI × percentual/100` para 8 casas. O que recebe arredondamento a 8 casas é a taxa DI expressa ao dia (`TDI`). Em seguida, o fator aplicado é considerado com precisão de 16 casas, o acumulado é truncado a 16 casas após cada multiplicação, e o fator final é arredondado a 8 casas.

A expressão "fator diário" em resumos anteriores podia sugerir incorretamente que o fator aplicado ao acumulado era arredondado a 8 casas. Esta seção prevalece e corrige essa ambiguidade.

Fontes:
- B3 — Metodologia de Cálculo Acumulado de DI: https://b3.com.br/main.jsp?lumA=1&lumII=2C9FBE63638CFE2501638D373B435E37&lumPageId=2C9FBE63638CFE2501638D3464C8577B
- B3 — Manual do Produto CDB v1.3, itens 13.4.2 e 13.4.3: https://www.b3.com.br/data/files/E9/24/20/40/0D331610D1820216790D8AA8/Manual-do-Produto-Certificado-de-Deposito-Bancario-CDB.pdf

A regra exata de arredondamento em empate (por exemplo, valor exatamente no meio entre duas casas possíveis) não é especificada explicitamente nesses trechos e permanece pendente caso seja necessária reprodução bit a bit.
