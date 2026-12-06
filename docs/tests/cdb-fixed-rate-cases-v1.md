# Casos de teste matemáticos — CDB prefixado (v1)

**Status:** aprovados para orientar os testes automatizados  
**Escopo:** validação matemática isolada do motor de rentabilidade. Estes casos recebem diretamente a quantidade de dias úteis (DU); não validam o adaptador de calendário.

## Convenção

- Principal: (VP).
- Taxa anual efetiva: (i), expressa como decimal (12% = 0,12).
- Base: 252 dias úteis por ano.
- Dias úteis acumulados: (DU), inteiro não negativo.
- Fórmula:

`VF = VP × (1 + i)^(DU / 252)`

- A taxa deve ser estritamente maior que -1 (maior que -100%).
- Não arredondar valores intermediários. Arredondar somente na apresentação monetária.
- O resultado matemático deve ser finito; entradas inválidas ou resultados não representáveis devem produzir erro explícito, nunca um valor silenciosamente truncado.

## Casos de referência

Entradas comuns: (VP = R$ 10.000,00), (i = 0,12).

| ID | DU | Taxa | Saldo esperado (antes de arredondar) | Observação |
|---|---:|---:|---:|---|
| FIX-001 | 0 | 12% | 10.000,00 | Sem período de rendimento |
| FIX-002 | 126 | 12% | 10.583,005244258364 (aprox.) | Meio da base anual; fator = (1,12^{0,5}) |
| FIX-003 | 252 | 12% | 11.200,00 | Um ano-base |
| FIX-004 | 504 | 12% | 12.544,00 | Dois anos-base |
| FIX-005 | 252 | 0% | 10.000,00 | Taxa zero |
| FIX-006 | 252 | -10% | 9.000,00 | Taxa negativa válida |
| FIX-007 | 0 | -50% | 10.000,00 | DU zero mantém o principal |

Os valores aproximados de FIX-002 devem ser verificados por comparação numérica com tolerância definida pela implementação, e não por igualdade textual de ponto flutuante.

## Validação de entradas e limites

| ID | Entrada / condição | Resultado esperado |
|---|---|---|
| VAL-001 | Principal igual a zero | Saldo zero |
| VAL-002 | Principal negativo | Rejeitar |
| VAL-003 | Taxa igual a -100% | Rejeitar |
| VAL-004 | Taxa inferior a -100% | Rejeitar |
| VAL-005 | Taxa maior que -100% e menor que zero | Aceitar |
| VAL-006 | DU negativo | Rejeitar |
| VAL-007 | DU fracionário | Rejeitar; DU é contagem inteira |
| VAL-008 | Principal, taxa ou DU ausente/não numérico | Rejeitar com erro explícito |
| VAL-009 | Data de avaliação anterior à aplicação, no nível da validação de datas | Rejeitar |
| VAL-010 | Datas iguais, no nível da validação de datas | DU zero e saldo igual ao principal |
| VAL-011 | Resultado não finito ou fora da faixa numérica representável | Rejeitar com erro explícito |

## Separação entre matemática e calendário

1. Os testes FIX-* chamam a função matemática diretamente com DU conhecido. Não dependem de feriados, datas civis, ANBIMA ou B3.
2. Os testes de calendário serão especificados separadamente, com fixtures versionadas de datas e feriados e com o calendário selecionado para o produto.
3. A regra temporal aprovada permanece: a data de aplicação não é contada como dia de rendimento; a data de avaliação é incluída quando for dia útil.
4. Não inferir DU apenas excluindo sábados, domingos e feriados nacionais genéricos.

## Critérios de aceite dos testes

- Todos os casos FIX-* devem reproduzir os valores de referência dentro de tolerância numérica documentada.
- Todos os casos VAL-* devem produzir o comportamento indicado.
- Nenhum arredondamento intermediário pode alterar o resultado.
- Os testes devem ser determinísticos e independentes de chamadas HTTP ou dados econômicos externos.
- Os casos de calendário não podem ser usados como substitutos dos testes matemáticos.

## Fora do escopo deste documento

- CDB pós-fixado percentual do CDI.
- Tributação, IOF, custos e resgates.
- Atualização de taxas ou séries econômicas.
- Definição dos fixtures oficiais de calendário.
