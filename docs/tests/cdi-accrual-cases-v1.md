# Casos de teste e fixtures do CDI — v1

**Projeto:** InvestLab  
**Status:** especificação inicial para aprovação; ainda não é implementação.  
**Escopo:** preparação dos testes do acumulador CDI para CDB pós-fixado.

## 1. Objetivo

Definir casos determinísticos para validar:
- conversão da Taxa DI anual em fator diário;
- aplicação de percentual do CDI;
- acumulação por produtório;
- intervalo de datas inclusivo/exclusivo;
- validação, ordenação e integridade das observações;
- comportamento em datas especiais e lacunas;
- diferenças entre precisão genérica e reprodução do perfil B3 CDB registrado.

Nenhum caso sintético deste documento deve ser apresentado como cotação histórica real.

## 2. Fontes e convenções documentadas

A B3 documenta a Taxa DI Over anual efetiva, base 252, e disponibiliza série histórica em arquivos diários no padrão `YYYYMMDD.txt`. O formato descrito usa inteiro sem separador decimal: `000002320` representa `23,20%`.

Fontes:
- B3 — Dados via FTP: https://www.b3.com.br/pt_br/market-data-e-indices/indices/indices-de-segmentos-e-setoriais/dados-via-ftp.htm
- B3 — Metodologia de cálculo acumulado DI: https://www.b3.com.br/pt_br/market-data-e-indices/indices/indices-de-segmentos-e-setoriais/di/metodologia-de-calcudo-acumulado-de-di/
- B3 — Manual do Produto CDB, versão 1.3, julho/2017: https://www.b3.com.br/data/files/E9/24/20/40/0D331610D1820216790D8AA8/Manual-do-Produto-Certificado-de-Deposito-Bancario-CDB.pdf

Fórmulas gerais:

```text
dailyRate = (1 + annualRatePercent / 100)^(1 / 252) - 1
dailyFactor = 1 + dailyRate * (cdiPercentage / 100)
accumulatedFactor = product(dailyFactor)
grossBalance = principal * accumulatedFactor
```

Período da série: `[startDate, endDate)`, com início inclusivo e final exclusivo. A seleção de observações DI não deve reutilizar automaticamente o contador de dias úteis do CDB prefixado.

## 3. Perfis de precisão

### 3.1 FULL_PRECISION

- Não arredondar fatores ou acumulados durante o cálculo.
- Preservar a precisão numérica disponível no runtime.
- Arredondar somente na apresentação.
- Não confundir precisão de ponto flutuante do JavaScript com precisão decimal arbitrária. Se a implementação exigir reprodução exata de casas decimais, avaliar representação decimal dedicada.

### 3.2 B3_CDB_REGISTERED_V1_3

Aplicável somente quando as condições do CDB corresponderem ao Manual do Produto B3 versão 1.3:
1. DI anual com duas casas decimais.
2. Expoente `1/252` considerado com 9 casas decimais sem arredondamento.
3. Base `1 + DI/100` considerada com 6 casas decimais sem arredondamento.
4. Taxa DI diária `(1 + DI/100)^(1/252) - 1` arredondada a 8 casas decimais.
5. Fator aplicado `1 + (taxa DI diária × percentual CDI/100)` considerado com 16 casas decimais sem arredondamento.
6. Após cada multiplicação, acumulado intermediário truncado a 16 casas decimais.
7. Fator acumulado final arredondado a 8 casas decimais.

A convenção de arredondamento de empates exatamente na metade não está suficientemente especificada nos trechos consultados. Não inventar uma regra: registrar como ponto a confirmar antes de declarar reprodução bit a bit do sistema B3.

## 4. Fixtures

### 4.1 Fixtures sintéticas

Criar fixtures locais explicitamente identificadas como `synthetic`, contendo taxas simples e períodos curtos. Devem cobrir DI zero, DI positiva, percentual abaixo/acima de 100% e mais de um fator.

Exemplo de fixture sintética (não é dado de mercado):

```json
{
  "fixtureType": "synthetic",
  "seriesId": "TEST_DI_SYNTHETIC",
  "unit": "PERCENT_PER_YEAR",
  "dayCountBasis": 252,
  "observations": [
    { "referenceDate": "2026-01-05", "annualRatePercent": 0 },
    { "referenceDate": "2026-01-06", "annualRatePercent": 12 },
    { "referenceDate": "2026-01-07", "annualRatePercent": 12 }
  ]
}
```

### 4.2 Fixtures oficiais

Ainda não há fixture oficial validada anexada a esta especificação. Antes de criar uma:
- obter os arquivos diretamente da fonte oficial B3;
- preservar o arquivo original sem alteração;
- registrar URL/protocolo, nome original, data de captura e hash SHA-256;
- registrar data de referência e taxa normalizada;
- validar a conversão do inteiro para percentual;
- comparar o resultado com uma fonte independente ou cálculo de referência documentado.

Não preencher valores históricos por memória, busca textual ou estimativa.

### 4.3 Contrato normalizado sugerido

```json
{
  "seriesId": "B3_DI_OVER",
  "fixtureType": "official",
  "referenceDate": "YYYY-MM-DD",
  "annualRatePercent": 0,
  "unit": "PERCENT_PER_YEAR",
  "dayCountBasis": 252,
  "source": "B3",
  "sourceFile": "YYYYMMDD.txt",
  "retrievedAt": "ISO-8601 timestamp",
  "sha256": "hash do arquivo original"
}
```

O exemplo acima é apenas um esquema. O valor zero não representa uma observação oficial.

## 5. Casos matemáticos

| ID | Cenário | Entrada | Resultado esperado |
|---|---|---|---|
| CDI-MATH-001 | DI zero | DI = 0%; qualquer percentual CDI | dailyRate = 0 e dailyFactor = 1 |
| CDI-MATH-002 | 100% CDI | DI positiva; percentual = 100 | dailyFactor = 1 + dailyRate |
| CDI-MATH-003 | 90% CDI | DI positiva; percentual = 90 | dailyFactor = 1 + dailyRate × 0,9 |
| CDI-MATH-004 | 110% CDI | DI positiva; percentual = 110 | dailyFactor = 1 + dailyRate × 1,1 |
| CDI-MATH-005 | Dois fatores iguais | duas observações DI idênticas | acumulado = dailyFactor² |
| CDI-MATH-006 | Fatores distintos | duas taxas DI diferentes | acumulado = fator1 × fator2 |
| CDI-MATH-007 | Saldo bruto | principal conhecido e acumulado conhecido | saldo = principal × acumulado |
| CDI-MATH-008 | Intervalo vazio | startDate = endDate | fator acumulado = 1 |
| CDI-MATH-009 | Início inclusivo | observação exatamente em startDate | observação incluída |
| CDI-MATH-010 | Final exclusivo | observação exatamente em endDate | observação excluída |

Para os casos com DI positiva, os testes devem calcular o resultado esperado por implementação de referência independente e usar tolerância explícita em `FULL_PRECISION`. Não usar o próprio método de produção para gerar o valor esperado.

## 6. Casos de integridade e datas

| ID | Cenário | Resultado esperado |
|---|---|---|
| CDI-DATA-001 | Observações já ordenadas | aceitar e preservar ordem |
| CDI-DATA-002 | Observações fora de ordem | rejeitar ou exigir normalização explícita antes do motor; nunca acumular na ordem recebida sem validação |
| CDI-DATA-003 | Duas observações para a mesma referenceDate | erro de duplicidade |
| CDI-DATA-004 | Taxa ausente ou não numérica | erro de dado inválido |
| CDI-DATA-005 | Data ISO inválida | erro de data inválida |
| CDI-DATA-006 | Observação fora do intervalo solicitado | não incluir no produtório |
| CDI-DATA-007 | Data de aplicação em dia não útil no perfil B3 compatível | rejeitar; não deslocar automaticamente |
| CDI-DATA-008 | Ordem enviada em dia não útil, mas emissão efetiva conhecida | usar a data efetiva informada, não a data da ordem |
| CDI-DATA-009 | Avaliação igual à aplicação | fator 1, sem exigir observação |
| CDI-DATA-010 | Data especial com taxa DI oficial publicada | consumir a observação publicada, sem criar fatores para datas sem publicação |

### Detecção de lacunas

A ausência de uma linha no conjunto recebido não prova, por si só, que houve uma lacuna: a série não publica uma taxa para todo dia corrido. O validador só pode classificar uma observação como ausente quando tiver uma sequência esperada confiável para aquele conjunto, derivada do contrato da série ou de metadados oficiais.

Portanto:
- não inferir dias esperados apenas com segunda a sexta;
- não usar o calendário ANBIMA para fabricar observações CDI;
- quando houver sequência esperada e faltar uma observação, lançar erro estruturado de lacuna;
- quando não houver base suficiente para decidir, sinalizar cobertura não verificável, em vez de inventar uma taxa ou declarar ausência como feriado.

## 7. Casos de precisão B3

| ID | Cenário | Resultado esperado |
|---|---|---|
| CDI-B3-001 | Fator diário com mais de 8 casas | arredondar conforme perfil para 8 casas |
| CDI-B3-002 | Acumulado intermediário com mais de 16 casas | truncar para 16 casas antes do próximo fator |
| CDI-B3-003 | Acumulado final | arredondar para 8 casas |
| CDI-B3-004 | Mesma fixture nos dois perfis | resultados podem divergir; cada perfil deve corresponder à sua própria regra |
| CDI-B3-005 | Empate exato no arredondamento | manter pendente até confirmar regra de empate aplicável |

O perfil B3 deve ser testado com valores intermediários inspecionáveis, não apenas com o saldo final.

## 8. Parser do arquivo histórico

Casos mínimos para o parser:
- nome de arquivo válido no formato `YYYYMMDD.txt`;
- nome de arquivo com data inválida;
- conteúdo no formato documentado, por exemplo `000002320` => `23.20` (%);
- conteúdo vazio;
- conteúdo não numérico;
- arquivo com mais de uma linha/registro, caso a captura real confirme esse formato;
- divergência entre data do nome do arquivo e data interna, caso exista data interna;
- preservação literal do arquivo original e hash.

A estrutura exata do conteúdo deve ser confirmada com arquivos oficiais reais antes de fixar o parser. A documentação da B3 explica o exemplo de conversão, mas isso não substitui a inspeção de amostras reais.

## 9. Critérios de aceite desta etapa

- [ ] Casos matemáticos sintéticos definidos.
- [ ] Casos de intervalo e integridade definidos.
- [ ] Perfis de precisão separados.
- [ ] Parser não presume formato além do documentado.
- [ ] Nenhum dado sintético é rotulado como histórico oficial.
- [ ] Fixture oficial somente é adicionada após captura e validação de origem.
- [ ] Regra de arredondamento de empate do perfil B3 permanece explícita como pendência.
- [ ] Nenhum código de produção é alterado nesta etapa.

## 10. Próximas decisões pendentes

1. Confirmar a regra de arredondamento de empate para o perfil B3, se a reprodução exata for necessária.
2. Obter uma amostra real do arquivo diário B3 e confirmar seu conteúdo completo.
3. Definir a fonte da sequência esperada de observações para detectar lacunas sem confundir feriado com falha de dados.
4. Depois da aprovação desta especificação, criar fixtures e testes automatizados; somente então implementar o acumulador CDI.


## 11. Nota de validação das fontes B3

Na consulta realizada para esta etapa, a página pública de dados via FTP confirmou o exemplo `000002320 = 23,20%` e o padrão de nome `YYYYMMDD.txt`, mas os links de acesso direto à amostra não expuseram o conteúdo do arquivo no navegador utilizado. Portanto, **nenhum arquivo diário original foi capturado** e nenhuma fixture oficial foi criada.

A metodologia pública de DI acumulado e o item 13.4 do Manual do Produto CDB B3 v1.3 são consistentes na sequência essencial: taxa DI diária arredondada a 8 casas; fator aplicado considerado com 16 casas sem arredondamento; acumulado intermediário truncado a 16 casas após cada fator; fator acumulado final arredondado a 8 casas. A distinção é importante: não arredondar o fator aplicado para 8 casas. A regra de arredondamento de empate continua pendente.

Fontes consultadas:
- B3 — Dados via FTP: https://www.b3.com.br/pt_br/market-data-e-indices/indices/indices-de-segmentos-e-setoriais/dados-via-ftp.htm
- B3 — Metodologia de cálculo acumulado DI: https://www.b3.com.br/pt_br/market-data-e-indices/indices/indices-de-segmentos-e-setoriais/di/metodologia-de-calcudo-acumulado-de-di/

## 12. Limite dos testes automatizados desta etapa

Os testes adicionados nesta etapa validam:
- integridade e rotulagem da fixture sintética;
- vetores matemáticos de referência independentes do código de produção;
- convenção de intervalo `[startDate, endDate)`;
- conversão do exemplo textual publicado pela B3.

Eles **não testam ainda o acumulador de produção**, que não foi implementado. Também não validam parser de arquivo histórico real, lacunas de série, duplicidade/ordenação no motor ou o perfil de precisão B3. Esses testes dependem do contrato de dados oficial e da implementação futura.


## 13. Precisão esclarecida após conferência direta

A conferência direta do texto do Manual do Produto CDB v1.3, itens 13.4.2 e 13.4.3, confirma:
- `TDI` diária arredondada a 8 casas;
- `1 + TDI × percentual/100` considerado com 16 casas sem arredondamento;
- acumulado truncado a 16 casas após cada fator;
- resultado final arredondado a 8 casas.

Assim, o teste CDI-B3-001 deve verificar o arredondamento da taxa DI diária, e não arredondar o fator aplicado ao acumulado para 8 casas. A regra de empate não está expressa nos trechos consultados.
