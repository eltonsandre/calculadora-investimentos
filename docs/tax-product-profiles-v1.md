# Matriz de Perfis Tributários por Produto — v1

**Projeto:** InvestLab  
**Perfil coberto:** pessoa física residente no Brasil  
**Data da revisão normativa:** 06/12/2026  
**Status:** matriz de enquadramento revisada; implementação de resolução de perfis ainda pendente.

## 1. Objetivo

Definir quais regras tributárias podem ser aplicadas a cada produto do escopo inicial. O nome comercial não basta para classificar uma operação: o perfil deve considerar a natureza jurídica do instrumento, o tipo de evento e a legislação vigente na data do evento.

Esta matriz é uma especificação de simulador, não substitui o informe da instituição financeira nem constitui cálculo fiscal oficial.

## 2. Matriz de decisão

| Produto | IR para PF residente | IOF em resgate/evento | Estado no InvestLab |
|---|---|---|---|
| CDB | Tabela regressiva de renda fixa | Tabela regressiva de renda fixa até 29 dias; zero a partir do 30º | Perfil inicial definido |
| Tesouro Direto | Tabela regressiva de renda fixa | Tabela regressiva até 29 dias; zero a partir do 30º | Perfil inicial definido |
| LCI | Rendimentos isentos para PF, observados os requisitos legais | Não atribuir automaticamente IOF zero. O art. 32, §1º, I, alcança operações no mercado de renda fixa; a exceção expressa do §2º, V, nomeia LCA, CDCA e CRA, não LCI. Validar natureza do evento, possibilidade de resgate/cessão e instrumento concreto antes de calcular | Bloqueado para IOF até classificação |
| LCA | Rendimentos isentos para PF, observados os requisitos legais | Alíquota zero expressa no art. 32, §2º, V, do Decreto 6.306/2007 | Perfil inicial definido |
| Poupança | Rendimentos de conta de poupança isentos para PF | Não aplicar a tabela de IOF de títulos e valores mobiliários ao depósito padrão de poupança | Perfil próprio; fora do cálculo genérico de renda fixa |

## 3. Fundamentação e limites

### 3.1 CDB

- IR: art. 1º, incisos I a IV, da Lei 11.033/2004.
- IOF: art. 32, caput e §1º, I, do Decreto 6.306/2007.
- O cálculo do motor considera somente o rendimento positivo atribuído à parcela resgatada. O imposto efetivo deve ser conferido com a retenção da instituição.

### 3.2 Tesouro Direto

- IR regressivo e IOF regressivo em resgates antes de 30 dias são informados pelo Tesouro Nacional para investidores residentes.
- A tabela legal de IR é a do art. 1º da Lei 11.033/2004.
- O IOF é calculado nos termos do art. 32 do Decreto 6.306/2007.
- O perfil cobre títulos públicos federais no Tesouro Direto; não generalizar automaticamente para fundos que detenham títulos públicos.

### 3.3 LCI

- IR: art. 3º, II, da Lei 11.033/2004; a Receita Federal também lista LCI entre os ativos com rendimentos isentos/tributados à alíquota zero para pessoa física.
- IOF: o Decreto 6.306/2007, art. 32, §1º, I, abrange operações no mercado de renda fixa. A lista de alíquota zero do §2º, V, menciona CDCA, LCA e CRA, mas não menciona LCI.
- Por isso, o sistema não deve copiar para LCI o perfil de IOF zero da LCA. Tampouco deve aplicar a tabela regressiva sem confirmar a classificação jurídica e o tipo de evento da LCI concreta.
- Enquanto a classificação não estiver definida, o cálculo deve falhar de forma explícita; não retornar imposto zero como aproximação.

### 3.4 LCA

- IR: art. 3º, IV, da Lei 11.033/2004.
- IOF: alíquota zero expressa para operações com LCA no art. 32, §2º, V, do Decreto 6.306/2007.
- A regra deve permanecer vinculada à classificação legal do instrumento como LCA; não inferir pelo nome de um produto comercial.

### 3.5 Poupança

- A Receita Federal lista rendimentos de contas de depósitos de poupança entre os rendimentos isentos ou tributados à alíquota zero para pessoa física.
- A poupança bancária padrão não deve ser tratada como CDB ou título genérico de renda fixa para aplicar automaticamente a tabela de IOF de títulos e valores mobiliários.
- O cálculo da remuneração da poupança tem regra própria e fica fora do motor genérico de IR/IOF desta etapa.

## 4. Identificadores de perfil propostos

Os identificadores devem ser explícitos e versionados:

- `PF_FIXED_INCOME_REGRESSIVE_IR_IOF`: CDB e Tesouro Direto.
- `PF_EXEMPT_IR_ZERO_IOF_LCA`: LCA.
- `PF_EXEMPT_IR_SAVINGS_NO_TVM_IOF`: depósito de poupança padrão.
- `PF_EXEMPT_IR_LCI_IOF_UNRESOLVED`: LCI; deve ser rejeitado pelo cálculo enquanto o IOF não estiver classificado para a operação.

A resolução deve retornar separadamente `incomeTaxProfile` e `iofProfile`. Isenção de IR não implica isenção de IOF.

## 5. Casos de aceitação

1. CDB com prazo de 1 dia: perfil regressivo de IR e IOF.
2. Tesouro Direto com prazo de 29 dias: perfil regressivo de IR e IOF.
3. LCA: IR isento e IOF zero, com classificação de produto explícita.
4. LCI sem classificação de operação: erro explícito, nunca zero silencioso.
5. Poupança: IR isento e IOF não aplicável ao depósito padrão.
6. Nome comercial desconhecido ou produto sem perfil: erro explícito.
7. Produto com perfil vencido para a data do evento: erro explícito.

## 6. Fontes oficiais consultadas

- Lei 11.033/2004, arts. 1º e 3º, texto compilado: https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2004/lei/l11033compilado.htm
- Decreto 6.306/2007, arts. 25 a 35, em especial art. 32, §§1º e 2º, V: https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2007/decreto/d6306compilado.htm
- Receita Federal, Perguntas e Respostas IRPF 2026, pergunta 738: https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/publicacoes/perguntas-e-respostas/dirpf/p-r-irpf-2026-v1-00-2026-04-23.pdf
- Tesouro Nacional, Compra de Títulos Públicos, seção “Quais os impostos que incidem sobre as aplicações em títulos públicos?”: https://www.gov.br/tesouronacional/pt-br/perguntas-frequentes/divida-publica/compra-de-titulos-publicos

## 7. Ressalvas de vigência

- A Lei 11.033/2004 e o Decreto 6.306/2007 devem ser consultados em suas versões vigentes na data de cada evento.
- A página compilada da Lei 11.033/2004 registra que a MP 1.303/2025 teve vigência encerrada; não tratar a proposta temporária como regra vigente.
- A publicação IRPF 2026 informa que considera a legislação até dezembro de 2025, com observações específicas sobre mudanças posteriores. É orientação oficial útil, mas não substitui a lei vigente na data do evento.
- A matriz deve receber versão e vigência explícitas antes de ser usada em cálculo histórico ou futuro.

## 8. Fora do escopo desta matriz

- Pessoa jurídica, não residente e regimes especiais.
- Fundos, previdência, CRI, CRA, debêntures, LIG, CRAs e demais ativos não listados.
- Operações de cessão no mercado secundário que exijam enquadramento específico.
- Regras operacionais de custódia, tarifas, taxas de administração e custos.
