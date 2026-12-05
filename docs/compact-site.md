# Entrega compacta do site

As matrizes aprovadas em `production/sprites/final` e os PNGs de produção permanecem intactos. A distribuição do site é gerada separadamente, sem gravar cópias de imagens compactadas no repositório.

## Qualidade e tamanho

O RGB dos sprites candidatos é arredondado para uma grade de quatro níveis. A diferença máxima permitida é **2 em 255 por canal visível**; o alpha é preservado bit a bit. O resultado é codificado em WebP sem perdas adicionais. Portanto a entrega é visualmente próxima da matriz, mas não é uma cópia RGB sem perdas. Não há redução de resolução, recorte, mudança de pivô, remoção ou interpolação de quadros.

Só se aceita uma redução de pelo menos 5% por tira, incluindo seu primeiro quadro quando houver. Arquivos pequenos e resultados que cresceriam permanecem originais. Posters usam o mesmo tratamento da tira para evitar uma troca de cor durante o carregamento. Se a quantização fizer dois desenhos diferentes se tornarem iguais, a tira original é mantida.

A montagem usa somente as imagens, fontes e áudios efetivamente referenciados pela build. As URLs usam hashes de conteúdo, com deduplicação de arquivos idênticos. Fontes de produção, prompts, pranchas, testes e ferramentas não entram no site publicado. O orçamento é de **900.000.000 bytes**, com margem em relação ao limite do Pages.

Isso reduz transferência e armazenamento do site. A memória de uma imagem decodificada continua dependendo da resolução; a compactação não reduz o tamanho das texturas em RAM.

Na montagem de 5 de dezembro de 2026, os arquivos referenciados passaram de 1.141.513.978 para 813.741.574 bytes (28,7% de redução). A deduplicação e o empacotamento produziram um site de aproximadamente 804 MB, com 1.687 assets únicos. Os PNGs aprovados não foram modificados.

## Gerar e verificar

```sh
npm run build:site -- --out="/caminho/entrega-nova" --cache="/caminho/cache" --jobs=2
CHROMIUM_PATH="/caminho/chrome" node tools/smoke-compact-site.mjs --root="/caminho/entrega-nova" --output="/caminho/evidencias"
```

A pasta de saída deve ser nova: a ferramenta não limpa pastas existentes. O cache é identificado pelo hash da matriz e pela versão do algoritmo. Alterar uma matriz invalida sua entrada automaticamente.

Antes de montar, a ferramenta cruza o checkout com os arquivos rastreados no Git, impedindo omissão silenciosa de personagens ou manifestos. `check-site.mjs` compara a entrega com as matrizes, verificando hashes, dimensões, alpha, limite de erro RGB, identidade de cada desenho e igualdade dos primeiros quadros. Também confere todos os links do HTML e rejeita arquivos extras no diretório de assets.

Os relatórios `summary.json` e `quality.json` ficam na pasta irmã `<entrega>-build`. O site contém `asset-manifest.json`, sem caminhos privados do cache.

## Publicação

`compact-site.yml` monta e valida a entrega em cada PR. O PR exercita o site compacto real, sem publicar. Em `main`, após build, auditoria e testes de navegador aprovados, somente a pasta de entrega é enviada ao GitHub Pages.

O Pages precisa usar a origem **GitHub Actions**, em vez de publicar a raiz do repositório. O fluxo legado inclui matrizes e arquivos de produção, ultrapassando o orçamento mesmo quando o jogo não os baixa. O servidor local de edição e `npm run build` continuam usando as matrizes sem quantização.

Links antigos para `dist/salvadores-nacionais.html` são redirecionados ao jogo novo, preservando query string e fragmento.

## Revisão de Majis, Chapuh e Dney

A revisão de arte está em [art-review-heroes.md](art-review-heroes.md). A compactação preserva os desenhos existentes; ela não transforma uma animação de quatro poses em uma animação de doze poses reais.
