# Especificação financeira — versão 1

**Status:** aprovada pelo responsável pelo produto  
**Escopo:** contrato funcional e matemático para o futuro motor financeiro do InvestLab.  
**Importante:** esta especificação define o comportamento esperado. Não significa que os cálculos já estejam implementados ou validados para uso financeiro real.

## 1. Princípios

1. Cada aplicação/aporte é um lote independente, identificado por uma data de aplicação.
2. Aportes recorrentes geram lotes separados nas datas programadas; aportes extraordinários também são permitidos.
3. Cada produto define sua própria regra de rentabilidade, calendário, custos, liquidez e tributação.
4. Os cálculos internos preservam precisão; arredondamentos ocorrem somente na apresentação ou quando uma regra operacional/legal exigir.
5. Toda projeção separa valores nominais de valores reais (poder de compra).
6. Premissas futuras são cenários hipotéticos, nunca garantias ou previsões certas.
7. Regras tributárias e parâmetros econômicos devem ser identificados por fonte, data de referência e vigência.

## 2. Modelo de aporte/lote

Cada lote deve registrar, no mínimo:
- identificador único;
- produto e instituição/emissor, quando aplicável;
- data e valor da aplicação;
- indexador e taxa contratada;
- calendário e convenção de capitalização;
- custos aplicáveis;
- regras de liquidez e vencimento;
- perfil tributário e versão da regra aplicável.

O lote mantém seu próprio principal, rendimento bruto acumulado, custos, base tributável, impostos e valor líquido. Resgates parciais devem ser atribuídos a lotes segundo uma política explícita do produto/usuário; não presumir uma política universal.

## 3. Datas e calendários

- Datas de aplicação e resgate são datas de calendário.
- Prazos tributários são apurados em dias corridos, observada a legislação vigente e a regra específica do produto.
- Produtos indexados a taxas diárias devem utilizar calendário de dias úteis e convenção de capitalização apropriados.
- CDI não deve ser estimado como uma porcentagem fixa da Selic. Utilizar série/fatores CDI apropriados e datados.
- Não extrapolar feriados ou dias úteis sem calendário financeiro brasileiro confiável.
- A data efetiva de início de rendimento, vencimento e liquidação deve respeitar as condições do produto.

## 4. Convenções de rentabilidade

O motor deve suportar pelo menos:
- percentual de CDI;
- Selic;
- taxa prefixada;
- IPCA mais taxa fixa.

Cada modalidade precisa declarar a fórmula, frequência de capitalização, base de dias, calendário e origem dos dados. Não usar uma única conversão mensal para todos os indexadores.

Para taxas diárias, compor os fatores de cada período aplicável. Para taxas anuais, converter conforme a convenção do produto, não por uma aproximação universal.

## 5. Inflação e valores reais

- Armazenar a série de inflação com período, unidade, data de divulgação e data de referência.
- Não tratar variação mensal do IPCA como taxa anual.
- Para valor real, deflacionar o fluxo/patrimônio pela inflação acumulada entre a data-base escolhida e a data de avaliação.
- Exibir a data-base e a hipótese de inflação futura usada.
- Cenários de inflação futura devem ser configuráveis e identificados como hipóteses.

## 6. Tributação

A tributação é aplicada por lote e por evento de resgate, conforme o perfil tributário e a legislação vigente na data relevante.

A tabela regressiva de IR para aplicações de renda fixa sujeitas a essa regra deve ser parametrizada, não codificada como regra universal:
- até 180 dias: 22,5%;
- de 181 a 360 dias: 20%;
- de 361 a 720 dias: 17,5%;
- acima de 720 dias: 15%.

O motor também deve suportar:
- produtos e situações legalmente isentos;
- IOF quando aplicável, especialmente em resgates antes de 30 dias;
- custos, taxas e despesas que afetem o resultado líquido;
- vigência, fonte e versão de cada regra.

Não presumir que CDB, Tesouro, LCI, LCA e poupança compartilham o mesmo tratamento tributário. Regras legais devem ser revisadas antes de cada atualização relevante do produto.

## 7. Cenários futuros

A aplicação deve oferecer cenários explícitos:
- constante: mantém a premissa informada;
- conservador: trajetória configurável;
- otimista: trajetória configurável.

Cada cenário deve expor suas hipóteses e não pode ser apresentado como previsão garantida. Expectativas de mercado, quando utilizadas, devem exibir fonte, data de publicação e horizonte.

## 8. Precisão e apresentação

- Não arredondar resultados intermediários sem necessidade legal/operacional.
- Exibir valores monetários em BRL com duas casas decimais.
- Manter precisão interna suficiente para evitar erro acumulado em horizontes longos.
- Diferenciar rendimento bruto, custos, impostos, rendimento líquido, saldo nominal e saldo em valores reais.

## 9. Validação obrigatória

Antes de considerar o motor pronto:
1. testes unitários de conversão e composição de taxas;
2. testes de datas, dias úteis, feriados e limites de prazo tributário;
3. testes de aportes em datas distintas e resgates parciais;
4. testes de isenção, IOF e IR por lote;
5. comparação com exemplos calculados independentemente e fontes oficiais;
6. testes de regressão da calculadora existente.

## 10. Limites desta especificação

Esta versão não define todos os detalhes operacionais de cada produto nem substitui análise jurídica, tributária ou cotação de mercado. Antes da implementação de cada produto, suas condições contratuais e regras vigentes devem ser confirmadas em fontes oficiais/confiáveis. Se uma regra não estiver confirmada, o sistema deve sinalizar a limitação em vez de inventar um cálculo.
