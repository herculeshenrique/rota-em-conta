# Rota em Conta

Aplicativo web progressivo (PWA) de controle de gastos para motorista de aplicativo.

- Interface mobile-first com painel, gráficos SVG, busca, filtros e registros detalhados.
- Funciona offline depois de carregado e pode ser instalado na tela inicial.
- **Privacidade:** o pacote de dados embutido em `js/data.js` é um texto cifrado com AES-256-GCM. A chave aleatória de 256 bits não está neste repositório; ela é fornecida separadamente ao proprietário no fragmento do link pessoal, que o navegador não envia ao GitHub.
- Ao abrir o link pessoal pela primeira vez, os dados são decriptografados localmente no aparelho. Novos registros ficam somente no armazenamento local do aparelho e não são enviados a servidores.

Publicado com GitHub Pages. O código do aplicativo é público; o conteúdo financeiro permanece protegido por criptografia.
