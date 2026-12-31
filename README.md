# Rota em Conta

Aplicativo web progressivo (PWA) para acompanhar os custos e os recebimentos de quem dirige por aplicativo.

## Versão 1.1.1 — Backup dos lançamentos adicionados

Em **Mais → Privacidade e seus registros**, o usuário pode exportar um arquivo JSON com os abastecimentos e custos que adicionou no aparelho e restaurá-lo depois. O backup contém apenas os lançamentos locais; a base original continua embutida no app. O arquivo **não é criptografado** e deve ser guardado em local seguro.

## Novidade da versão 1.1.0 — Recebimentos 99Pay

O extrato 99Pay de 19/09/2026 a 29/12/2026 foi importado com **128 movimentações**:

| Movimento no extrato | Lançamentos | Total |
| --- | ---: | ---: |
| Saque (valor positivo) | 86 | **R$ 17.894,31** |
| Pagamento com Pix enviado (valor negativo) | 42 | **R$ 17.610,02** |
| Entradas − Pix enviados | 128 | **R$ 284,29** |

Os saques aparecem em **Recebidos** como valores creditados. Os Pix enviados são listados como saídas da 99Pay e não entram nos custos do veículo. A diferença de R$ 284,29 é apenas o resultado das movimentações do extrato: não é lucro.

O extrato não detalha faturamento bruto das corridas, comissões, gorjetas, incentivos, custos fixos ou depreciação. Por isso o app ainda não calcula lucro ou margem.

## O aplicativo

- **Início:** cartão principal com R$ 17.894,31 recebidos em saques, custos registrados, combustível, litros, preço médio e gráficos de custos.
- **Recebidos:** 128 movimentações 99Pay, filtros Todos/Saques/Pix enviados, agrupamento mensal e detalhe de cada lançamento.
- **Abastecer:** 86 registros com busca, filtros, detalhes e inclusão local de novos gastos.
- **Custos:** 12 lançamentos de lavagem, manutenção e pneus, com totais e filtros.
- **Mais:** qualidade dos dados, jornadas, anotações históricas e explicações sobre privacidade e limites dos números.
- Botão **+** nas abas Abastecer e Custos para incluir novos registros somente no aparelho.

## Privacidade e publicação

- O pacote de dados embutido em `js/data.js` é cifrado com **AES-256-GCM**. A chave aleatória de 256 bits não está neste repositório; ela é fornecida ao proprietário em um link pessoal, no fragmento que o navegador não envia ao GitHub.
- Ao abrir o link pessoal pela primeira vez, os dados são descriptografados localmente no aparelho. Novos registros ficam somente no armazenamento local e não são enviados a servidores.
- O app funciona offline depois de carregado e pode ser instalado na tela inicial.

Publicado com GitHub Pages. O código do aplicativo é público; o conteúdo financeiro permanece protegido por criptografia.
