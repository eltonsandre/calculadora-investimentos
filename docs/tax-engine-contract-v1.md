# Contrato do Motor Tributário — v1

**Projeto:** InvestLab  
**Status:** contrato aprovado; primeiros primitivos do domínio implementados. Integração e validação completa ainda pendentes.  
**Escopo inicial:** pessoa física residente no Brasil, aplicações de renda fixa e eventos de resgate por lote.  
**Data de referência normativa da pesquisa:** 06/12/2026.

## 1. Objetivo

Calcular, para cada evento de resgate:
- IOF, quando aplicável;
- base de cálculo do IR após dedução do IOF;
- IR retido estimado, quando aplicável;
- rendimento líquido e valor líquido do evento;
- memória de cálculo, perfil tributário, fonte e vigência das regras utilizadas.

O motor deve ser determinístico, independente da UI, sem HTTP e sem arredondamentos prematuros. Deve receber o rendimento bruto atribuído ao montante efetivamente resgatado, já calculado pelo Motor de Rentabilidade.

## 2. Limites e premissas da primeira versão

### 2.1 Perfil de contribuinte

A primeira versão cobre exclusivamente pessoa física residente no Brasil, titular da aplicação.

Ficam fora desta versão:
- pessoa jurídica, inclusive optante pelo Simples Nacional;
- não residentes;
- fundos com regimes próprios (come-cotas, fundos de curto prazo, fundos de ações, fundos de infraestrutura e fundos de índice);
- previdência privada;
- renda variável e ganho de capital;
- tributação no exterior;
- compensações e ajustes na declaração anual que não façam parte da retenção do evento.

O perfil do contribuinte deve ser explícito na entrada. Não assumir pessoa física se o perfil estiver ausente.

### 2.2 Evento de tributação

A unidade de cálculo é um evento de resgate, cessão, vencimento ou repactuação tributável, associado a um lote específico.

Cada evento deve identificar:
- `eventId`;
- `lotId`;
- `productId`;
- `appliedAt`: data efetiva de início do prazo tributário;
- `eventDate`: data efetiva do evento;
- `grossIncomeRedeemed`: rendimento bruto atribuível à parcela resgatada;
- `principalRedeemed`: principal atribuído à parcela resgatada;
- `taxProfileId`;
- `taxpayerProfile`;
- `ruleSetVersion`.

O Motor de Rentabilidade ou a camada de alocação de lotes deve determinar quanto do rendimento bruto pertence à parcela resgatada. O Motor Tributário não deve inventar essa alocação.

Se houver resgate parcial e a entrada não informar o rendimento bruto atribuível à parcela, o cálculo deve falhar com erro explícito. Não presumir FIFO nem rateio proporcional automático.

## 3. Prazo tributário em dias corridos

Para a primeira versão, o prazo será a diferença entre as datas civis `eventDate - appliedAt`, em dias corridos:
- a data de aplicação não é contada como dia decorrido;
- a data do evento é o limite final do prazo;
- datas iguais resultam em zero dia;
- evento anterior à aplicação é inválido;
- não usar dias úteis nem calendário ANBIMA/B3 para IR ou IOF.

As datas devem ser ISO `YYYY-MM-DD`, validadas como datas civis reais e calculadas em UTC, sem depender do fuso horário local.

A data usada deve ser a data efetiva de início da aplicação e a data efetiva do evento, não necessariamente a data em que o usuário enviou uma ordem.

## 4. IR regressivo para renda fixa tributável

Para aplicações abrangidas pela tabela do art. 1º da Lei nº 11.033/2004:

| Prazo decorrido | Alíquota de IR |
|---|---:|
| 0 a 180 dias | 22,5% |
| 181 a 360 dias | 20,0% |
| 361 a 720 dias | 17,5% |
| Acima de 720 dias | 15,0% |

Os limites devem ser tratados exatamente como apresentados na lei: 180 pertence à primeira faixa; 181 à segunda; 360 à segunda; 361 à terceira; 720 à terceira; 721 à quarta.

A alíquota é aplicada ao rendimento tributável do evento, não ao principal resgatado nem ao valor total do resgate.

A tabela deve ser um conjunto de dados versionado, com:
- identificador da regra;
- data de início e fim de vigência;
- fonte normativa;
- data de consulta;
- faixas e alíquotas.

Não codificar a tabela como uma regra universal para todo produto ou investidor.

## 5. IOF regressivo em resgates antes de 30 dias

Para operações de renda fixa sujeitas ao art. 32 do Decreto nº 6.306/2007, o IOF é limitado ao rendimento da operação e segue o percentual-limite de rendimento por prazo:

| Dias corridos | Limite do rendimento sujeito ao IOF |
|---:|---:|
| 1 | 96% |
| 2 | 93% |
| 3 | 90% |
| 4 | 86% |
| 5 | 83% |
| 6 | 80% |
| 7 | 76% |
| 8 | 73% |
| 9 | 70% |
| 10 | 66% |
| 11 | 63% |
| 12 | 60% |
| 13 | 56% |
| 14 | 53% |
| 15 | 50% |
| 16 | 46% |
| 17 | 43% |
| 18 | 40% |
| 19 | 36% |
| 20 | 33% |
| 21 | 30% |
| 22 | 26% |
| 23 | 23% |
| 24 | 20% |
| 25 | 16% |
| 26 | 13% |
| 27 | 10% |
| 28 | 6% |
| 29 | 3% |
| 30 ou mais | 0% |

Para um perfil sujeito à tabela:
- dias 1 a 29: `iof = max(0, grossIncomeRedeemed) × tableRate`;
- dia 30 em diante: IOF zero;
- dia zero: IOF zero, pois não há prazo decorrido e o rendimento atribuível deve ser validado;
- o IOF nunca pode exceder o rendimento positivo do evento.

A tabela deve ser armazenada como dados versionados, e não como uma sequência de condicionais espalhadas pelo código.

**Atenção:** a incidência e as alíquotas zero de IOF dependem do tipo de operação e do produto. O art. 32, § 2º, do Decreto nº 6.306/2007 lista operações sujeitas à alíquota zero, incluindo LCA, CRA, CDCA, CRI, debêntures específicas e outras situações. Não presumir que todos os produtos de renda fixa têm o mesmo perfil de IOF.

## 6. Ordem de cálculo e bases

Para um evento sujeito a IOF e IR:

1. Receber o rendimento bruto atribuído ao montante resgatado.
2. Calcular IOF conforme prazo e perfil do produto.
3. Calcular a base de IR como rendimento bruto menos IOF, limitada a zero.
4. Aplicar a alíquota de IR conforme prazo e perfil tributário.
5. Calcular o rendimento líquido após os tributos.
6. Somar o principal resgatado para obter o valor líquido do evento, descontando também custos quando estes forem fornecidos por seu motor próprio.

Fórmulas conceituais:

```text
positiveGrossIncome = max(0, grossIncomeRedeemed)
iof = min(positiveGrossIncome, positiveGrossIncome * iofRate)
irBase = max(0, positiveGrossIncome - iof)
ir = irBase * irRate
netIncome = grossIncomeRedeemed - iof - ir
netRedemptionAmount = principalRedeemed + netIncome
```

Para produto isento de IR, `irRate = 0` e `ir = 0`; isso não deve, por si só, zerar IOF. A regra de IOF é independente e deve ser determinada pelo perfil do produto.

Para rendimento bruto negativo ou zero, não calcular IOF ou IR positivo. A política para perdas e eventual compensação tributária está fora do escopo inicial; o resultado deve registrar que não houve base positiva tributável.

## 7. Perfis tributários iniciais propostos

Os perfis abaixo são destinados a pessoa física residente no Brasil. O enquadramento definitivo deve ser confirmado pelas características e documentação do produto.

| Produto | IR proposto | IOF proposto | Observação |
|---|---|---|---|
| CDB | Tabela regressiva | Tabela regressiva quando aplicável | Perfil inicial tributável |
| Tesouro Direto | Tabela regressiva | Tabela regressiva quando aplicável | Confirmar evento e regras operacionais do título |
| LCI | Isento para PF, conforme legislação aplicável | Classificação contratual e legal obrigatória; não presumir zero nem aplicar tabela genérica sem validação | Perfil deliberadamente bloqueado até classificação |
| LCA | Isento para PF, conforme legislação aplicável | Alíquota zero conforme art. 32, § 2º, V, do Decreto 6.306/2007 | Perfil próprio |
| Poupança | Isento para PF | Não aplicável ao depósito de poupança padrão | Perfil próprio |

Outros instrumentos isentos só devem ser incluídos após identificar a base legal, os requisitos do investidor, o tipo de emissão e a vigência. A isenção de um produto não pode ser inferida apenas pelo nome comercial.

## 8. Resgates parciais e múltiplos lotes

- Cada parcela resgatada deve ser atribuída a um lote.
- Cada lote mantém sua própria data de aplicação e prazo tributário.
- Um mesmo evento de resgate de carteira pode originar subeventos, um por lote.
- A alíquota de IR e o IOF são calculados separadamente para cada subevento.
- A consolidação ocorre somente depois do cálculo individual.
- O motor deve rejeitar principal ou rendimento resgatado maior que o saldo atribuível ao lote, quando os dados de saldo forem fornecidos.
- O motor não decide a política FIFO; a seleção manual de lotes permanece possível.

O estado remanescente de principal e rendimento após resgate parcial pertence ao controle de lotes/eventos da camada de aplicação ou domínio de contribuições, não deve ser escondido dentro da fórmula tributária.

## 9. Precisão e arredondamento

- Manter precisão interna durante cálculo de IOF, base de IR e IR.
- Não arredondar rendimento, IOF ou base de IR antes de concluir as fórmulas.
- A apresentação monetária em BRL usa duas casas decimais.
- A regra de arredondamento operacional/tributário para retenção efetiva deve ser validada por produto e fonte normativa antes de declarar equivalência com o valor retido pela instituição.
- Não usar `Number.toFixed` como regra financeira interna.
- O motor deve retornar os valores não arredondados e metadados do perfil de precisão utilizado.

## 10. Contrato de entrada e saída ilustrativo

Entrada:

```js
const taxRequest = {
  taxpayerProfile: "INDIVIDUAL_RESIDENT_BR",
  event: {
    eventId: "redemption-001",
    lotId: "lot-001",
    productId: "cdb",
    appliedAt: "2026-01-01",
    eventDate: "2026-01-20",
    principalRedeemed: 10000,
    grossIncomeRedeemed: 200,
    taxProfileId: "BR_CDB_FIXED_INCOME_PF"
  },
  ruleSetVersion: "BR_FIXED_INCOME_PF_2026"
};
```

Saída conceitual:
- dias corridos;
- perfil de IR e perfil de IOF selecionados;
- rendimento bruto atribuído;
- percentual e valor do IOF;
- base de IR;
- alíquota e valor do IR;
- rendimento líquido;
- principal resgatado;
- valor líquido estimado;
- fontes e versões das regras;
- avisos e limitações.

O exemplo é exclusivamente ilustrativo e não é uma cotação nem uma recomendação tributária.

## 11. Erros e avisos obrigatórios

Produzir erro estruturado quando:
- datas estiverem ausentes, inválidas ou em ordem impossível;
- valores forem negativos onde não são permitidos ou não forem finitos;
- perfil tributário não existir ou não estiver vigente;
- tipo de contribuinte estiver fora do escopo;
- evento parcial não trouxer o rendimento bruto atribuível;
- o produto não tiver classificação tributária confirmada;
- a versão de regra não cobrir a data do evento.

Produzir aviso quando:
- houver perfil tributário provisório;
- a fonte normativa estiver pendente de revisão;
- a regra de arredondamento operacional não estiver confirmada;
- custos não tiverem sido incluídos no valor líquido.

Não assumir isenção nem tributação quando o perfil do produto for desconhecido.

## 12. Casos de teste obrigatórios

### IR regressivo
- 180 dias: 22,5%.
- 181 dias: 20%.
- 360 dias: 20%.
- 361 dias: 17,5%.
- 720 dias: 17,5%.
- 721 dias: 15%.

### IOF
- 0 dias: 0%.
- Dia 1: 96% do rendimento positivo.
- Dia 15: 50%.
- Dia 29: 3%.
- Dia 30: 0%.
- Dia 31: 0%.
- Rendimento zero ou negativo: IOF zero.
- IOF nunca supera o rendimento positivo.

### Ordem de cálculo
- IR calculado sobre rendimento após IOF.
- Produto isento de IR e sujeito a IOF: IR zero, IOF calculado.
- Produto sujeito a IR e com IOF zero: IR sobre rendimento bruto.
- Produto isento de ambos: ambos zero.
- Duas aplicações com datas distintas e resgate na mesma data: cada lote usa seu próprio prazo e alíquota.

### Validação
- Data do evento anterior à aplicação: rejeitar.
- Data igual à aplicação: prazo zero.
- Data inválida, como 30 de fevereiro: rejeitar.
- Valor não finito ou perfil desconhecido: rejeitar.
- Resgate parcial sem rendimento atribuído: rejeitar.
- Múltiplos subeventos: calcular separadamente e depois consolidar.

## 13. Fontes normativas e oficiais consultadas

- Lei nº 11.033/2004, art. 1º — tabela regressiva de IR: https://www2.camara.leg.br/legin/fed/lei/2004/lei-11033-21-dezembro-2004-535177-normaatualizada-pl.html
- Decreto nº 6.306/2007, art. 32 e Anexo — IOF em operações de renda fixa e tabela regressiva: https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2007/decreto/d6306compilado.htm
- Receita Federal — Perguntas e Respostas IRPF 2026, perguntas 738 e 741 — rendimentos isentos de pessoa física e poupança: https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/publicacoes/perguntas-e-respostas/dirpf/p-r-irpf-2026-v1-00-2026-04-23.pdf
- CVM — Livro TOP Planejamento Financeiro Pessoal, seção sobre renda fixa e IOF — base de IR após IOF: https://www.gov.br/investidor/pt-br/educacional/publicacoes-educacionais/livros-cvm/livro-top-planejamento-financeiro-pessoal/

## 14. Decisões aprovadas pelo responsável pelo produto

As cinco decisões abaixo foram confirmadas:

1. **Perfil:** pessoa física residente no Brasil (`INDIVIDUAL_RESIDENT_BR`). Pessoa jurídica e não residentes ficam fora da primeira versão.
2. **Produtos:** CDB, Tesouro Direto, LCI, LCA e poupança. Outros produtos permanecem fora do escopo inicial.
3. **Alocação em resgates parciais:** o motor recebe o rendimento bruto já atribuído à parcela resgatada. Não calcula FIFO nem rateio proporcional; a camada responsável por alocação deve fornecer esse valor.
4. **Prazo tributário:** dias corridos, calculados pela diferença entre as datas civis `eventDate - appliedAt`; a data de aplicação não é contada como dia decorrido.
5. **Precisão:** preservar precisão interna e não arredondar intermediários. A apresentação formata BRL com duas casas; equivalência com retenção efetiva deverá ser validada separadamente por produto e regra operacional.

Essas decisões fecham o escopo funcional da v1, mas não substituem a confirmação da classificação tributária de cada produto e da legislação vigente na data do evento.

## 15. Fixtures e testes de referência

Foram criadas fixtures sintéticas e testes automatizados para:
- limites da tabela regressiva de IR;
- tabela regressiva de IOF;
- ordem IOF → base de IR → IR;
- perfis tributários de CDB, Tesouro Direto, LCI, LCA e poupança;
- datas inválidas e contagem em dias corridos;
- eventos parciais já alocados por lote;
- ausência de arredondamento prematuro.

Os casos de referência foram aprovados como base para a implementação inicial do domínio. Os testes devem ser executados contra as funções reais antes de integrar o motor à aplicação.


## 16. Classificação de IOF por produto refinada

A classificação da primeira versão foi refinada com base no texto compilado do Decreto nº 6.306/2007:
- **CDB e Tesouro Direto:** perfil de renda fixa sujeito à tabela do art. 32, observadas as características do título e do evento.
- **LCA:** alíquota zero expressamente prevista no art. 32, § 2º, V.
- **LCI:** não atribuir automaticamente alíquota zero. O perfil deve exigir classificação contratual e jurídica explícita antes de calcular um resgate antecipado; sem isso, o motor falha de forma segura.
- **Poupança:** manter perfil separado do resgate de títulos de renda fixa. O rendimento de depósito de poupança de pessoa física é isento de IR; não aplicar automaticamente a tabela de IOF do art. 32 ao depósito padrão.

Fontes:
- Decreto nº 6.306/2007, art. 32, §§ 1º e 2º, V: https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2007/decreto/d6306compilado.htm
- Receita Federal, Perguntas e Respostas IRPF 2026, perguntas 738 e 741: https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/publicacoes/perguntas-e-respostas/dirpf/p-r-irpf-2026-v1-00-2026-04-23.pdf

Esta classificação é uma regra de produto inicial para simulação e deve ser revalidada contra a documentação do instrumento concreto e a legislação vigente na data do evento.

## 17. Escopo dos testes de referência criados

Foram adicionados:
- `tests/fixtures/tax-rules-synthetic.json`: tabelas e perfis para testes determinísticos, explicitamente sintéticos;
- `tests/unit/tax-reference-cases.test.js`: casos de referência para faixas de IR, tabela IOF, sequência de cálculo, perfis, datas e independência por lote.

Esses testes usam funções de referência definidas no próprio arquivo de teste. Eles ainda não importam um módulo de produção do Motor Tributário e, portanto, não comprovam que o motor esteja implementado. A etapa seguinte deverá executar os testes contra as funções reais de domínio, mantendo os vetores esperados independentes.

A tabela de IR foi conferida na Lei nº 11.033/2004, art. 1º. A tabela de IOF e as hipóteses expressas de alíquota zero foram conferidas no Decreto nº 6.306/2007, art. 32 e Anexo.


## 18. Primeiros primitivos do domínio implementados

Arquivos adicionados:
- `js/domain/taxation/elapsed-days.js`: valida datas civis ISO e calcula dias corridos em UTC.
- `js/domain/taxation/tax-rates.js`: seleciona alíquotas a partir de tabelas versionadas injetadas.
- `js/domain/taxation/calculate-event-tax.js`: calcula IOF, base de IR, IR e rendimento líquido para um subevento previamente alocado.

Os módulos não fazem requisições HTTP, não acessam DOM e não escolhem lotes. As tabelas são fornecidas como dados externos; a fixture de testes não é uma regra de produção.

Limitações ainda abertas:
- validação do perfil do contribuinte e da vigência/versão do conjunto de regras na camada de aplicação;
- classificação definitiva do produto, especialmente LCI;
- política de arredondamento operacional de retenção;
- custos e valor líquido total do resgate;
- execução dos testes no checkout completo e integração com a aplicação.

A implementação não deve ser interpretada como motor tributário completo nem como cálculo fiscal oficial.


## 19. Validação automatizada da implementação inicial

A suíte completa foi executada pelo GitHub Actions no commit `9f45d11decc03b65f67584dda0ebe6ce7c30cc32`:
- 74 testes executados;
- 74 aprovados;
- 0 falhas.

A primeira execução encontrou um caminho relativo incorreto em `tests/unit/calendar-from-dataset.test.js`. O caminho foi corrigido e a execução seguinte passou integralmente.

Foi adicionado o workflow `.github/workflows/test.yml`, que executa `npm test` em pushes e pull requests.

Execução aprovada: https://github.com/eltonsandre/calculadora-investimentos/actions/runs/47613963829


## 20. Saída do cálculo por evento

O primitivo `calculateEventTax` recebe também `principalRedeemed`, validado como número finito não negativo. A saída contém:
- `principalRedeemed`;
- `grossIncomeRedeemed`;
- `elapsedDays`;
- alíquotas e valores de IOF e IR;
- `irBase`;
- `netIncome`;
- `netRedemptionAmount = principalRedeemed + netIncome`.

O valor de principal deve corresponder à parcela efetivamente resgatada e já alocada ao lote. A validação de saldo disponível e de principal máximo por lote permanece responsabilidade da camada de alocação/eventos.

## 21. Validação automatizada após ampliação das entradas e saídas

No commit `f012cf53882216903ebbe7486f931f50f907bd81`, a suíte completa do repositório foi executada pelo GitHub Actions:
- 78 testes executados;
- 78 aprovados;
- 0 falhas.

A cobertura adicional valida valor líquido do resgate incluindo principal, rejeição de principal negativo/não finito e preservação de precisão interna sem arredondamento monetário prematuro.

Execução: https://github.com/eltonsandre/calculadora-investimentos/actions/runs/47614095223


## 22. Matriz normativa de perfis por produto

A revisão normativa detalhada foi registrada em [`docs/tax-product-profiles-v1.md`](./tax-product-profiles-v1.md).

A matriz confirma:
- CDB e Tesouro Direto: IR regressivo e IOF regressivo conforme o evento.
- LCA: IR isento para PF e IOF zero expresso no art. 32, §2º, V, do Decreto 6.306/2007.
- Poupança: rendimento isento para PF; depósito padrão não usa o perfil genérico de IOF de títulos e valores mobiliários.
- LCI: IR isento para PF, mas não copiar automaticamente o IOF zero da LCA. O art. 32, §1º, I, abrange operações de renda fixa e o §2º, V, não lista LCI. O cálculo de IOF permanece bloqueado até classificação da operação concreta.

Fontes oficiais e ressalvas de vigência estão detalhadas na matriz. Nenhum perfil legal foi codificado como regra de produção nesta revisão documental.


## 23. Resolvedor de perfis por produto

Foi implementado `js/domain/taxation/resolve-product-tax-profile.js`.

Contrato:
- recebe `productId`, `taxpayerProfile` e `rules`;
- exige perfil `INDIVIDUAL_RESIDENT_BR`;
- exige conjunto de regras identificado por `ruleSetId` e compatível com o perfil de contribuinte;
- lê a classificação explícita em `rules.productTaxProfiles`;
- resolve IR e IOF separadamente para os identificadores consumidos por `calculateEventTax`;
- retorna produto, contribuinte, perfis resolvidos, identificador do conjunto de regras e data de referência;
- não calcula impostos, não consulta rede e não infere classificação ausente.

Mapeamentos aceitos:
- `REGRESSIVE_FIXED_INCOME` → perfil de IR/IOF regressivo;
- `EXEMPT_INDIVIDUAL_RESIDENT_BR` → perfil de IR isento;
- `ZERO_RATE_ART_32_PARAGRAPH_2_ITEM_V` → IOF zero;
- `NOT_APPLICABLE_TO_STANDARD_SAVINGS_DEPOSIT` → IOF não aplicável ao depósito padrão de poupança.

Falhas explícitas:
- produto desconhecido: `UNKNOWN_PRODUCT`;
- contribuinte fora do escopo: `UNSUPPORTED_TAXPAYER_PROFILE`;
- conjunto de regras inválido: `INVALID_RULE_SET`;
- perfil de IR não reconhecido: `UNRESOLVED_INCOME_TAX_PROFILE`;
- perfil de IOF ausente ou não reconhecido: `UNRESOLVED_IOF_PROFILE`.

A LCI permanece intencionalmente sem resolução enquanto a fixture indicar classificação de IOF pendente. O resolvedor não converte esse estado em zero nem na tabela regressiva genérica.

Testes adicionados em `tests/unit/tax-profile-resolution.test.js` cobrem CDB, Tesouro Direto, LCA, poupança, LCI bloqueada, produto desconhecido, contribuinte não suportado, conjunto de regras inválido, classificação ausente, imutabilidade do resultado e compatibilidade da saída com `calculateEventTax`.

**Limite importante:** o conjunto usado nos testes continua sendo `tax-rules-synthetic.json`, explicitamente sintético. O resolvedor é código de domínio implementado; isto não cria ainda um conjunto de regras legais de produção nem integra o resolvedor à UI ou ao fluxo de resgate.


### Validação isolada do resolvedor

Os 11 casos de `tax-profile-resolution.test.js` foram executados em ambiente Node.js isolado, com cópias dos módulos envolvidos e da fixture sintética:
- 11 testes executados;
- 11 aprovados;
- 0 falhas.

Essa execução valida os casos específicos do resolvedor, mas não substitui a execução de `npm test` no checkout completo nem a confirmação do GitHub Actions para os commits desta alteração.


## 24. Caso de uso da camada Application

Foi implementado `js/application/use-cases/calculate-redemption-tax.js` para orquestrar um único subevento de resgate já alocado a um lote.

Responsabilidades:
1. exigir evento e versão de conjunto de regras;
2. verificar se `event.ruleSetVersion` corresponde a `rules.ruleSetId`;
3. calcular dias corridos usando `calculateElapsedCalendarDays`;
4. resolver os perfis independentes de IR e IOF pelo resolvedor de produto;
5. chamar `calculateEventTax` com os valores já alocados;
6. devolver a memória de cálculo junto com identificação do evento, lote, perfil tributário e versão das regras.

O caso de uso não seleciona lotes, não calcula rendimento, não consulta serviços externos e não altera a UI. O chamador continua responsável por entregar `principalRedeemed` e `grossIncomeRedeemed` referentes à mesma parcela de um único lote.

Testes de integração adicionados em `tests/integration/taxation/calculate-redemption-tax.test.js` cobrem CDB, LCA, bloqueio de LCI, versão ausente/incompatível, datas inválidas, ordem cronológica, contribuinte não suportado, identidade do evento e contagem de dias civis.

### Execução isolada

A execução Node.js isolada da suíte de verificação disponível, incluindo os novos casos do fluxo Application, terminou com:
- 51 testes executados;
- 51 aprovados;
- 0 falhas.

A execução foi feita em ambiente temporário com cópias dos módulos e fixtures necessários; não equivale a uma execução de `npm test` no checkout completo do GitHub. O workflow remoto ainda precisa confirmar o commit no repositório.


## 25. Integração inicial entre rentabilidade e tributação — CDB prefixado

Foi criado `js/application/use-cases/simulate-cdb-fixed-rate-redemption.js`, um caso de uso integrado e restrito a **resgate integral de um único lote de CDB prefixado**.

Fluxo:
1. valida o lote CDB e o conjunto versionado de regras tributárias;
2. calcula dias úteis entre aplicação e avaliação com o calendário injetado;
3. calcula o saldo bruto pelo motor de CDB prefixado (taxa efetiva anual, base 252 DU);
4. deriva o rendimento bruto do lote como saldo bruto menos principal;
5. chama o caso de uso tributário, que calcula prazo em dias corridos e resolve os perfis de IR/IOF;
6. retorna saldo bruto, rendimento, impostos e valor líquido estimado.

A integração mantém calendários separados: dias úteis para acumulação do CDB; dias corridos para prazo tributário.

Testes de integração em `tests/integration/taxation/cdb-fixed-rate-redemption.test.js` cobrem:
- composição de rentabilidade e tributação em um lote;
- avaliação na própria data de aplicação;
- exclusão de feriado informado pelo calendário injetado;
- diferença entre dias úteis de rendimento e dias corridos tributários;
- rejeição de produto fora do escopo, regras ausentes e avaliação anterior à aplicação.

**Limites desta entrega:**
- somente CDB prefixado;
- somente resgate integral de um lote;
- calendário e regras tributárias são injetados pelo chamador;
- fixture tributária continua sintética;
- não há alocação de resgates parciais, consolidação de múltiplos lotes, motor de custos ou integração com UI;
- a execução de GitHub Actions para os commits desta integração ainda precisa ser confirmada.

Esta integração é uma primeira prova do fluxo de domínio/application, não um simulador financeiro de produção completo.


### Ajuste de fixture de calendário

Durante a revisão estática dos imports do novo teste de integração, foi corrigido o caminho relativo para `tests/fixtures/financial-calendar.js` no commit `15da50958b62cebb13af1af3f9669d1268137c04`.

A execução remota correspondente ainda não foi localizada/confirmada. Não declarar os novos testes como aprovados até que o workflow execute e conclua com sucesso.


## 26. Consolidação inicial de múltiplos lotes de CDB prefixado

Foi implementado `js/application/use-cases/simulate-cdb-fixed-rate-portfolio-redemption.js` para simular o resgate integral de uma carteira composta por múltiplos lotes independentes de CDB prefixado.

Contrato da entrada:
- `lots` é uma lista não vazia;
- cada lote informa `id`, `productId`, `appliedAt`, `principal` e sua própria `annualRate`;
- todos os lotes são avaliados na mesma `valuationDate`;
- calendário e conjunto versionado de regras tributárias são injetados;
- identificadores de lote devem ser únicos;
- somente lotes CDB são aceitos.

Processamento:
1. Cada lote é enviado individualmente ao caso de uso de resgate integral de CDB já existente.
2. A rentabilidade usa a taxa anual e os dias úteis próprios do lote.
3. O prazo tributário, IOF e IR são calculados separadamente para cada lote.
4. A consolidação soma principal, saldo bruto, rendimento bruto, IOF, IR, rendimento líquido e valor líquido dos resultados individuais.

Testes adicionados em `tests/integration/taxation/cdb-fixed-rate-portfolio-redemption.test.js` cobrem:
- independência de datas, taxas, dias úteis e prazos tributários;
- consolidação das grandezas financeiras;
- calendário injetado aplicado a todos os lotes;
- rejeição de lista vazia, IDs duplicados e produto fora do escopo;
- imutabilidade da estrutura consolidada.

### Validação automatizada

No commit `f2948fc906c14fbef35fd23605dc728cecabfa8b`, o GitHub Actions executou a suíte completa:
- 114 testes executados;
- 114 aprovados;
- 0 falhas.

Execução: https://github.com/eltonsandre/calculadora-investimentos/actions/runs/47614959338

A primeira execução da nova suíte identificou duas expectativas incorretas de dias úteis nos testes (261/260); a contagem real do calendário sintético era 265/264. As expectativas foram corrigidas e a execução integral subsequente passou.

**Limites desta entrega:** continua restrita a resgate integral de lotes CDB prefixados. Não implementa seleção de lotes, resgate parcial, FIFO, custos, outros produtos ou UI. As regras tributárias e o calendário usados nos testes são fixtures sintéticas, não dados de produção nem validação fiscal oficial.


## 27. Resgate parcial de lote CDB prefixado — alocação proporcional

Foi implementado `js/application/use-cases/simulate-cdb-fixed-rate-partial-redemption.js` para simular um resgate parcial de um único lote CDB prefixado.

### Contrato

Entradas:
- `taxpayerProfile`;
- `lot`, contendo `id`, `productId`, `appliedAt`, `principal` e `annualRate`;
- `eventId` único para identificar o evento de resgate;
- `grossRedemptionAmount`, valor bruto total solicitado;
- `valuationDate`, calendário de dias úteis e conjunto versionado de regras tributárias.

O valor bruto solicitado é alocado proporcionalmente ao saldo bruto do lote:
- `redemptionFraction = grossRedemptionAmount / grossBalance`;
- `principalRedeemed = principal × redemptionFraction`;
- `grossIncomeRedeemed = grossIncome × redemptionFraction`.

O rendimento atribuído à parcela é então enviado ao caso de uso tributário existente. IOF e IR são calculados somente sobre esse rendimento, respeitando o prazo corrido desde a data original de aplicação.

### Preservação do lote

A saída inclui:
- valor bruto resgatado e fração do lote;
- principal e rendimento bruto atribuídos ao evento;
- saldo bruto, principal e rendimento remanescentes;
- `updatedLot`, com principal remanescente e preservação de `appliedAt`, `annualRate` e demais metadados do lote.

Como a retirada reduz principal e rendimento pela mesma fração, recalcular o lote remanescente com a taxa original e desde a data original preserva a trajetória de acumulação composta para resgates posteriores. Cada novo evento deve receber um `eventId` próprio.

Um valor bruto igual ao saldo bruto total é aceito como resgate integral e deixa principal remanescente igual a zero. Valores nulos, negativos, não finitos ou superiores ao saldo bruto são rejeitados.

### Testes e limites

Foram adicionados nove casos de integração em `tests/integration/taxation/cdb-fixed-rate-partial-redemption.test.js`, incluindo rateio, tributação da parcela, preservação de data/taxa, resgates sucessivos, resgate integral, validações e imutabilidade.

Esta entrega cobre somente um lote CDB prefixado por chamada. Não implementa seleção/consolidação de múltiplos lotes parciais, persistência de eventos, histórico armazenado, FIFO, custos, outros produtos ou UI. O chamador deve persistir o evento e o `updatedLot` de forma transacional para evitar perda ou duplicidade de resgates. As fixtures tributárias e de calendário dos testes continuam sintéticas; não constituem validação fiscal ou operacional de produção.


## 28. Resgates parciais de múltiplos lotes CDB prefixados

Foi implementado `js/application/use-cases/simulate-cdb-fixed-rate-partial-portfolio-redemption.js` para executar uma operação de resgate parcial sobre vários lotes CDB prefixados.

### Contrato da operação

Entradas:
- `lots`: carteira não vazia, com identificadores únicos;
- `redemptions`: lista não vazia de eventos, cada um contendo `lotId`, `eventId` e `grossRedemptionAmount`;
- data de avaliação, calendário, perfil de contribuinte e conjunto versionado de regras tributárias.

Cada lote pode aparecer no máximo uma vez na lista de resgates de uma operação. Cada evento deve ter identificador próprio. Todos os lotes são avaliados na mesma data, mas mantêm sua própria data de aplicação, principal e taxa anual.

### Processamento

1. Validar a carteira, os identificadores e as referências dos eventos antes de iniciar os cálculos.
2. Executar o caso de uso de resgate parcial individual para cada lote selecionado.
3. Calcular rentabilidade e prazo tributário independentemente por lote.
4. Somar valor bruto resgatado, principal e rendimento atribuídos, IOF, IR, rendimento líquido e valor líquido.
5. Devolver a carteira na ordem original, substituindo apenas os lotes selecionados pelos respectivos `updatedLot`; os demais são preservados sem alteração.

A função é determinística e não modifica os objetos recebidos. O chamador deve persistir os eventos e todos os lotes atualizados em uma única transação para evitar aplicação parcial da operação.

### Testes e limites

Foram adicionados dez testes de integração em `tests/integration/taxation/cdb-fixed-rate-partial-portfolio-redemption.test.js`, cobrindo cálculos independentes, prazos tributários distintos, consolidação, lotes não selecionados, equivalência com simulações individuais, validações e imutabilidade.

O escopo permanece restrito a CDB prefixado. Não há suporte nesta entrega a outros produtos, taxas pós-fixadas, persistência de eventos, controle de idempotência fora da chamada, execução transacional em armazenamento ou UI. As fixtures de calendário e tributação são sintéticas e não representam validação fiscal/operacional de produção.


## 29. Histórico de eventos e persistência local

Foi implementado o adaptador `js/infrastructure/persistence/indexeddb-investment-repository.js`, com armazenamento local no navegador:
- `portfolios`: metadados das carteiras;
- `lots`: lotes identificados pela chave composta `(portfolioId, id)`;
- `events`: eventos identificados pela chave composta `(portfolioId, eventId)`.

A criação inicial da carteira e dos lotes é atômica. A gravação de eventos de resgate e lotes atualizados também ocorre em uma única transação read-write. A inserção de evento usa `add`, não `put`: um `eventId` já existente causa falha e aborta a transação, evitando atualizar os saldos novamente.

Foi criado `js/application/use-cases/record-cdb-partial-portfolio-redemption.js`, que transforma os resultados de simulação em registros imutáveis de evento e envia eventos e lotes atualizados juntos ao contrato do repositório.

Testes de integração cobrem o mapeamento dos eventos e o contrato transacional do adaptador usando um test double de IndexedDB, incluindo duplicidade de evento, validação de carteira e rollback. O test double valida o fluxo do adaptador, mas não substitui testes em navegadores reais.

**Limites:** persistência local apenas, sem sincronização em nuvem, backup automático, exportação/importação, controle multi-dispositivo ou UI de histórico. O IndexedDB não deve ser tratado como backup permanente; o usuário pode perder dados ao limpar os dados do navegador ou trocar de dispositivo. O histórico registra a memória do cálculo e a versão de regras usada; fixtures sintéticas continuam não sendo regras fiscais oficiais.
