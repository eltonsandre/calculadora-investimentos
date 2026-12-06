# InvestLab — MVP 1: Carteira de CDB Prefixado

**Versão:** 1.0  
**Status:** Escopo aprovado para implementação  
**Produto:** InvestLab

## 1. Objetivo

Entregar a primeira experiência utilizável do InvestLab: uma aplicação local para cadastrar uma carteira de CDBs prefixados, acompanhar o valor bruto e líquido dos lotes e registrar aportes e resgates.

A interface deve consumir os casos de uso da aplicação e os serviços de domínio existentes. Regras financeiras não devem ser implementadas diretamente na UI.

## 2. Público e premissas

- Perfil tributário inicial: pessoa física residente no Brasil.
- Moeda: BRL.
- Produto suportado: CDB prefixado.
- Rentabilidade: taxa anual efetiva, base de 252 dias úteis.
- Calendário: calendário financeiro explicitamente identificado e injetado.
- Persistência: IndexedDB no navegador.
- Execução: aplicação estática, sem backend e sem conta de usuário.

## 3. Funcionalidades incluídas

### 3.1 Carteira
- Criar uma carteira local e identificá-la por nome.
- Reabrir a carteira persistida após recarregar a página.
- Exibir resumo consolidado da carteira na data de avaliação.

### 3.2 Aportes / aplicações
- Cadastrar aplicação de CDB prefixado com instituição/emissor (texto informativo), valor principal, data de aplicação e taxa anual efetiva.
- Cada aplicação gera um lote independente e um evento imutável de aporte.
- Validar valores, taxa, datas e identificadores.
- Gravar evento e lote na mesma transação IndexedDB.

### 3.3 Posição
- Listar lotes com data, principal remanescente, taxa e posição calculada.
- Mostrar saldo bruto, rendimento bruto, IOF estimado, IR estimado e saldo líquido.
- Calcular a posição para uma data de avaliação informada ou para a data atual do dispositivo, sempre identificando a data usada.
- Não somar snapshots de lotes como se fossem valores atuais: calcular a posição com o motor financeiro e os dados de calendário/regras válidos.

### 3.4 Resgates
- Permitir selecionar um ou mais lotes.
- Permitir resgate parcial ou integral por lote.
- Mostrar simulação tributária antes da confirmação.
- Registrar os eventos e atualizar os lotes atomicamente.
- Não executar FIFO implícito. O usuário seleciona os lotes e os valores de resgate.

### 3.5 Histórico
- Exibir aportes e resgates em ordem cronológica determinística.
- Informar tipo, data, lote, valores bruto e líquido e tributos.
- Eventos são imutáveis; correções futuras devem ser novos eventos de ajuste, não edição silenciosa do histórico.

### 3.6 Persistência
- Usar o adaptador IndexedDB existente.
- Exibir estado vazio, carregamento e erros de persistência.
- Informar que os dados ficam somente neste navegador e não possuem backup/sincronização automática.

## 4. Estrutura da interface

1. **Resumo:** saldo bruto, tributos estimados, saldo líquido e total de principal remanescente.
2. **Investimentos:** tabela/lista dos lotes e suas posições.
3. **Movimentações:** histórico cronológico de aportes e resgates.
4. **Operações:** formulários de aplicação e resgate, com prévia antes da confirmação.

A interface deve ser responsiva, acessível por teclado e manter o estilo visual do InvestLab, mas sem reutilizar premissas ou resultados da antiga calculadora de projeção.

## 5. Fora do escopo

- CDB pós-fixado e CDI.
- Tesouro Direto, LCI, LCA e poupança.
- Fundos, ações, previdência e ativos no exterior.
- Dados econômicos obtidos automaticamente por API.
- Recomendação de investimentos.
- Projeção patrimonial, metas e aposentadoria.
- Login, backend, sincronização em nuvem e backup automático.
- Importação de extratos bancários.

## 6. Requisitos de integridade financeira

- Não usar fixtures sintéticas como regras de produção.
- Não assumir calendário bancário ou tributação quando a classificação/fonte estiver ausente.
- Identificar a fonte, a vigência e a versão dos calendários e regras tributárias.
- Bloquear cálculo/registro quando os dados necessários não estiverem disponíveis ou classificados.
- Manter precisão interna e arredondar somente na apresentação.
- Exibir claramente que a posição e os tributos são estimativas calculadas com as regras/dados versionados disponíveis.

## 7. Estratégia de implementação

### Fase 1 — Fundação da carteira
- Introduzir a nova experiência visual sem remover a calculadora existente.
- Adicionar consulta/listagem de carteiras ao repositório.
- Implementar evento de aporte e gravação atômica de aporte + lote.
- Criar carteira inicial e persistir aplicações.
- Validar testes unitários e integração.

### Fase 2 — Posição calculada
- Integrar calendário de produção e regras tributárias versionadas.
- Calcular posição dos lotes na data de avaliação.
- Apresentar resumo bruto e líquido.
- Não habilitar operação real se calendário/regras estiverem incompletos.

### Fase 3 — Resgates e histórico
- Integrar simulação de resgate parcial e integral existente.
- Confirmar e persistir eventos de resgate atomicamente.
- Exibir histórico e posições remanescentes.
- Testar replay/reconciliação entre eventos e lotes persistidos.

### Fase 4 — Aceitação do MVP
- Testar em Chromium e Firefox com IndexedDB real.
- Testar fluxo completo: criar carteira, aportar, consultar, resgatar parcialmente, resgatar integralmente e reabrir.
- Confirmar comportamento responsivo, acessibilidade básica e tratamento de erros.
- Atualizar README com instruções de execução e limitações.

## 8. Critérios de aceite

- O usuário consegue criar e reabrir uma carteira sem perder os dados locais.
- Aportes geram lote e evento persistidos atomicamente.
- A posição exibida deriva dos dados do lote e do motor financeiro, não de valores de exemplo.
- O usuário consegue simular e confirmar resgates parciais/integrais em lotes selecionados.
- Histórico é cronológico e consistente com os saldos remanescentes.
- Dados financeiros não disponíveis ou não classificados impedem o cálculo em vez de gerar estimativas silenciosamente.
- Testes automatizados passam e o fluxo IndexedDB é validado em navegadores reais.
