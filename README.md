# Calculadora de Investimentos

Simulador estático em HTML, CSS e JavaScript, preparado para GitHub Pages.

## Funcionalidades
- Investimento inicial e aportes mensais ou anuais.
- Prazo em meses ou anos.
- Comparação ilustrativa entre poupança, Tesouro Selic e CDB (% do CDI).
- Cenários de juros e desconto da inflação.
- Indicadores editáveis e tentativa de atualização pela API pública do Banco Central.

## Publicação
1. Abra Settings → Pages.
2. Em Build and deployment, selecione Deploy from a branch.
3. Escolha a branch main e a pasta /(root), depois salve.
4. URL esperada: https://eltonsandre.github.io/calculadora-investimentos/

## Limitações
Aplicação sem backend. Projeções educativas e simplificadas: não modelam integralmente TR, taxas de custódia, spread, marcação a mercado, vencimentos ou todas as regras tributárias. As séries do SGS precisam ser validadas antes de usar os valores como premissas. Confirme taxas e impostos nas fontes oficiais.

Licença MIT: consulte o arquivo LICENSE.
## Teto do INSS na Meta Financeira

O teto do RGPS é obtido da tabela oficial do INSS e sincronizado semanalmente pelo GitHub Actions. O navegador mantém cache local por sete dias, mostra a data da última verificação e usa o último snapshot válido com aviso quando a fonte estiver desatualizada. Consulte [a documentação do fluxo](docs/inss-ceiling-data-v1.md).
