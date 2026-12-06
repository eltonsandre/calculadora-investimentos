# Integração de calendários financeiros — v1

**Projeto:** InvestLab  
**Status:** calendário nacional ANBIMA 2026 aprovado como referência inicial para o CDB prefixado; dataset versionado e adaptador implementados. A convenção definitiva do produto e o calendário CDI ainda exigem validação.

## 1. Objetivo

Fornecer calendários explícitos e versionados para o cálculo de dias úteis, sem incorporar regras de feriados ao motor de rentabilidade.

O domínio continua consumindo somente a interface:

```js
calendar.isBusinessDay("YYYY-MM-DD")
```

A infraestrutura seleciona e fornece a implementação adequada ao produto/indexador.

## 2. Fontes e responsabilidades

### 2.1 ANBIMA — feriados bancários nacionais

Fonte de referência para o calendário nacional de feriados bancários:

- Página oficial: https://www.anbima.com.br/feriados/
- Exemplo anual: https://www.anbima.com.br/feriados/fer_nacionais/2026.asp

A página anual de 2026 lista feriados nacionais, incluindo Carnaval, Paixão de Cristo, Corpus Christi, feriados nacionais e Natal. A ANBIMA mantém páginas anuais para outros anos.

**Regra de uso:** os dados ANBIMA devem ser importados/versionados como dados de calendário, preservando URL, ano, data de consulta e data de publicação/atualização quando disponível. Não inferir feriados municipais/estaduais a partir dessa lista nacional.

### 2.2 B3 — calendário de negociação e operações

Fonte oficial:

- Calendário de negociação: https://www.b3.com.br/pt_br/solucoes/plataformas/puma-trading-system/para-participantes-e-traders/calendario-de-negociacao/
- Comunicado/calendário de 2026: https://www.b3.com.br/pt_br/noticias/calendario-de-negociacao-da-b3-confira-o-funcionamento-da-bolsa-em-2026.htm

O calendário B3 descreve atividades por segmento e serviço: negociação, registro, compensação, liquidação, depósito, Tesouro Direto e outros. Um dia pode ter suspensão de pregão e ainda manter algum serviço operacional.

Exemplos de 2026:
- 09/07: a B3 informou funcionamento normal do pregão, apesar do feriado estadual em São Paulo.
- 24/12 e 31/12: não há sessão de negociação, mas existem atividades específicas de registro/alocação e horários reduzidos.
- 18/02: houve horário especial na Quarta-feira de Cinzas.

**Regra de uso:** não reduzir o calendário B3 a uma lista genérica de feriados. Se um produto depender de uma atividade específica da B3, o calendário deverá identificar o segmento/serviço relevante. Um simples booleano de “pregão aberto” não representa todas as operações.

### 2.3 date-holidays — apoio a feriados civis

Repositório: https://github.com/commenthol/date-holidays  
NPM: https://www.npmjs.com/package/date-holidays

A biblioteca oferece feriados por país, estado e região, além de tipos como `public`, `bank` e `optional`. É adequada como apoio a datas civis e para conferências auxiliares, mas não substitui ANBIMA nem B3.

A página de versões consultada aponta a versão 3.39.2 como tag `latest`. A documentação do repositório descreve suporte a navegadores antigos e possibilidade de builds customizados por país. A licença do código é ISC e os dados de feriados são distribuídos sob CC BY-SA; a atribuição exigida deve ser preservada se os dados forem redistribuídos.

**Decisão técnica para a aplicação estática:** não importar a biblioteca diretamente no navegador nesta etapa. O projeto ainda não possui bundler e não deve depender de um CDN para calcular dias úteis. A biblioteca poderá ser usada em etapa de geração/verificação de dados, com versão fixada e atribuição, enquanto a aplicação consumirá dados locais versionados. Antes de adicionar a dependência, confirmar se ela agrega dados que não estejam cobertos pelas fontes oficiais escolhidas.

## 3. Modelo de dados proposto

Cada calendário publicado deverá conter metadados e datas explícitas:

```json
{
  "id": "ANBIMA_BANKING_BR",
  "name": "Calendário bancário nacional — ANBIMA",
  "calendarType": "BANKING",
  "country": "BR",
  "year": 2026,
  "source": {
    "name": "ANBIMA",
    "url": "https://www.anbima.com.br/feriados/fer_nacionais/2026.asp",
    "retrievedAt": "YYYY-MM-DD",
    "publishedAt": null
  },
  "weekendDays": [0, 6],
  "holidays": [
    {
      "date": "2026-01-01",
      "name": "Confraternização Universal"
    }
  ]
}
```

O exemplo acima é ilustrativo: `retrievedAt` e os dados completos deverão ser preenchidos no momento da captura oficial. Não usar esse fragmento como calendário completo.

Para B3, o modelo deverá ser mais expressivo que `holidays[]`: cada data pode ter exceções por segmento/serviço e horários especiais. A primeira versão pode expor um calendário booleano somente quando o serviço necessário estiver claramente definido.

## 4. Regras de integridade

- Calendários são dados versionados, não regras escondidas no algoritmo.
- Não preencher automaticamente anos sem dados oficiais.
- Não tratar ausência de uma data na fonte como prova de funcionamento sem validar a cobertura do calendário.
- Não transformar ponto facultativo em feriado bancário sem evidência da fonte.
- Não misturar feriado nacional, estadual, municipal, fechamento bancário e suspensão de pregão.
- Mudanças/erratas oficiais devem gerar nova versão dos dados; não sobrescrever silenciosamente uma versão usada em uma simulação já salva.
- O resultado do motor deverá identificar o calendário e a versão utilizados.
- Fixtures de teste continuam artificiais e independentes dos dados oficiais.

## 5. Mapeamento inicial sugerido

| Uso | Calendário candidato | Observação |
|---|---|---|
| CDB prefixado com base 252 DU | ANBIMA_NATIONAL_HOLIDAYS_BR_2026 | Referência inicial aprovada; dataset cobre apenas feriados nacionais publicados pela ANBIMA e finais de semana. Confirmar convenção contratual do produto antes de tratar como calendário definitivo |
| CDB pós-fixado CDI | Calendário definido pela convenção da série/fator CDI | Não presumir que seja o mesmo calendário do CDB prefixado |
| Produto/fluxo que dependa de pregão B3 | B3 por segmento/serviço | Não usar apenas um indicador genérico de pregão |
| Feriados civis gerais | date-holidays | Apoio; nunca autoridade financeira única |

## 6. Próximos passos técnicos

1. Confirmar o calendário aplicável ao CDB prefixado de 252 DU.
2. Definir o calendário e a convenção do fator diário CDI com base na documentação da série/fonte.
3. Criar adaptadores de infraestrutura que convertam dados versionados para `isBusinessDay(isoDate)`.
4. Capturar e versionar o primeiro ano de dados oficiais, preservando fonte e data de consulta.
5. Criar testes de integração com datas em que ANBIMA e B3 divergem, além de feriados e horários especiais.
6. Só então conectar o adaptador ao caso de uso do motor de rentabilidade.

## 7. Referências consultadas

- ANBIMA — feriados nacionais 2026: https://www.anbima.com.br/feriados/fer_nacionais/2026.asp
- ANBIMA — feriados bancários: https://www.anbima.com.br/feriados/
- B3 — calendário de negociação: https://www.b3.com.br/pt_br/solucoes/plataformas/puma-trading-system/para-participantes-e-traders/calendario-de-negociacao/
- B3 — calendário de negociação 2026: https://www.b3.com.br/pt_br/noticias/calendario-de-negociacao-da-b3-confira-o-funcionamento-da-bolsa-em-2026.htm
- date-holidays — repositório e documentação: https://github.com/commenthol/date-holidays
- date-holidays — versões publicadas: https://www.npmjs.com/package/date-holidays?activeTab=versions


## 8. Implementação inicial — ANBIMA 2026

Após aprovação do calendário nacional ANBIMA como referência inicial para o CDB prefixado, foram adicionados:

- `js/infrastructure/calendars/data/anbima-national-holidays-br-2026.json`: os 13 feriados nacionais listados pela página oficial da ANBIMA para 2026, com metadados da fonte e data de consulta.
- `js/infrastructure/calendars/calendar-from-dataset.js`: adaptador que expõe `id` e `isBusinessDay(isoDate)`, valida datas e rejeita consultas fora do ano coberto.
- `tests/unit/calendar-from-dataset.test.js`: testes de feriado, dia útil, fim de semana, limite de cobertura e data inválida.

**Limites explícitos do dataset:** a própria ANBIMA informa que a lista não inclui feriados municipais, eleições nem o último dia do ano; o critério é a ausência de sensibilização das Reservas Bancárias. Portanto, o dataset não deve ser interpretado como calendário universal de expediente bancário, liquidação de todo produto ou pregão B3. A quarta-feira de cinzas e o último dia do ano têm tratamento operacional específico e não foram adicionados como feriados nacionais nessa lista.

Fonte oficial do dataset: https://www.anbima.com.br/feriados/fer_nacionais/2026.asp  
Data de consulta registrada: 2026-12-06.

O dataset marca 31/12/2026 como data sem classificação pela fonte e o adaptador lança erro ao consultá-la, em vez de presumir que seja dia útil. Datas fora do ano coberto também são rejeitadas. Feriados locais não são conhecidos por este dataset nacional.\n\nA função adaptadora ainda não está conectada ao motor de rentabilidade. Essa integração depende da confirmação da convenção específica do CDB prefixado.
