# Atualização do teto do INSS

## Fonte e dado publicado

O InvestLab usa a tabela de contribuição mensal publicada pelo INSS:

- Fonte oficial: https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal
- Valor de referência inicial: R$ 8.475,55
- Vigência inicial: 2026
- Publicação da tabela: 13/01/2026

O valor é mantido em \`data/inss-ceiling.json\`, separado das premissas editáveis de CDI e IPCA.

## Atualização automática

O workflow \`.github/workflows/update-inss-ceiling.yml\` executa semanalmente e também pode ser iniciado manualmente pelo GitHub Actions. Ele baixa a página oficial, identifica o ano vigente e extrai o maior limite monetário da seção da tabela atual.

A atualização falha de forma fechada: se não localizar a seção, o ano, a data de atualização ou os valores monetários, o script termina com erro e preserva o arquivo anterior. O workflow só publica uma alteração depois de uma execução bem-sucedida.

O campo \`verifiedAt\` é atualizado em toda verificação bem-sucedida, mesmo quando o valor não muda. Isso permite que o navegador saiba quando a fonte foi verificada pela última vez.

## Cache no navegador

\`js/inss-data.js\` aplica as seguintes regras:

1. Guarda o último valor válido no \`localStorage\`.
2. Reutiliza o cache por até sete dias.
3. Após sete dias, consulta novamente o arquivo versionado publicado pelo projeto, sem usar o cache HTTP.
4. Considera a fonte desatualizada quando \`verifiedAt\` tem mais de sete dias.
5. Se a consulta falhar, utiliza o último valor válido e marca o dado como desatualizado.
6. Se ainda não houver cache local, usa o snapshot versionado do projeto, também marcado como contingência.

A interface exibe o ano, a data de atualização da tabela oficial, a data da última verificação e um aviso quando estiver usando um valor de contingência.

## Limites

O navegador não consulta diretamente o HTML do INSS. A consulta oficial é executada pelo GitHub Actions, evitando dependência de CORS no navegador. A atualização depende de o workflow agendado estar habilitado e conseguir acessar a página oficial.

O comparativo com o teto do RGPS é uma referência nominal mensal. Não representa estimativa de benefício individual do INSS nem garante que o teto futuro permanecerá igual.
