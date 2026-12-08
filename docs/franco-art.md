# Franco em doze quadros

O Franco usa 44 sequências corporais para cada direção, desenhadas separadamente, e 18 efeitos compartilhados: **106 tiras e 1.272 desenhos**. Roupa bege, calça larga escura, tênis claros, boné e rosto seguem o modelo aprovado. Retrato e ícone acompanham esse rosto.

## Contrato

- Células de 768 × 768, tiras de 9.216 × 768 e transparência real.
- Apoio do corpo em `(384, 700)`, sem ampliar poses agachadas ou caídas.
- Escala única de exportação `.86` e escala única de apresentação `.768`; desenhos em pé conservam pelo menos 500 pixels de detalhe nativo.
- Packs `franco`, `franco-esquerda` e `fx-franco`. Não há espelhamento dos desenhos corporais.
- PNGs e matrizes permanecem na entrega de produção; a build de edição usa WebP sem perda e primeiros quadros exatos. A [distribuição compacta](compact-site.md) preserva resolução e alpha, com erro RGB limitado a 2/255 e primeiros quadros coerentes com a tira.
- Manifesto auditável: `production/sprites/manifests/franco.json`.

## Movimento

Cada golpe percorre os doze desenhos, incluindo antecipação, contato, continuidade e recuperação. Impactos e disparos continuam nos instantes definidos pela simulação. Nenhum tempo de golpe, hitbox, dano, cancelamento ou velocidade foi alterado.

Caminhada e recuo percorrem os doze desenhos em 36 passos; corrida, em 24. A correção do Ginga do Sir usa a matriz mais recente, que mantém o tronco na mesma perspectiva durante a extensão do soco.

O carregador conserva até três tiras corporais recentes por direção e quatro efeitos simultâneos. A tela VS aguarda os primeiros quadros e as poses essenciais; não exige baixar o pacote completo. O material e a recoloração da paleta alternativa mantêm o tamanho das células.

## Importação

```sh
npm run art:franco -- \
  --source="/caminho/candidatos" \
  --review="/caminho/review.json" \
  --effects="/caminho/efeitos-selecionados" \
  --effects-manifest="/caminho/effects-manifest.json" \
  --portrait="/caminho/retrato" \
  --overlay="/caminho/reparo-c1/candidatos" \
  --overlay-review="/caminho/reparo-c1/review.json" \
  --audit="/caminho/validacao.json" \
  --apply
```

O importador confere o inventário inteiro antes de gravar no jogo. Ele exige revisão visual ligada ao hash de cada PNG, doze desenhos distintos, dimensões, alpha, limites da célula, escala fixa e igualdade dos pixels visíveis entre PNG e WebP. Os primeiros quadros precisam ser cópias exatas do quadro zero.

As correções ficam em uma pasta separada, preservando as fontes anteriores. `--verified="/caminho/validacao-anterior.json"` reutiliza uma validação completa anterior somente quando os hashes de PNG, WebP, primeiros quadros e desenhos continuam iguais; arquivos alterados passam novamente pela conferência de pixels.

## Verificação

```sh
node --test --test-concurrency=1 tests/unit/franco-art.test.js tests/unit/franco-v6-contract.test.js tests/unit/twelve-frame-timing.test.js tests/unit/sprite-posters.test.js
FRANCO_ARTIFACT_DIR="/caminho/qa-franco" npm run test:franco
```

O teste de navegador percorre as 88 sequências corporais no renderer de produção, verifica os doze índices e o tamanho constante, roda combate real e confere a paleta do espelho no layout móvel. Informe `CHROMIUM_PATH` quando o Chromium não estiver em `/usr/bin/chromium`.

Prévias de revisão são imagens de contato reduzidas; os assets usados pelo jogo são as tiras individuais na resolução declarada.

## Resultado da revisão de 5 de dezembro de 2026

- 55 testes direcionados passaram: contrato da arte, temporização, carregamento, primeiros quadros, exportação com alpha e regressões de combate e Djabo.
- O navegador percorreu as 88 sequências corporais e os 1.056 índices de desenho, conferindo o tamanho constante da célula renderizada. Combate real, paleta alternativa no espelho móvel e pausa em orientação vertical passaram, sem erros JavaScript ou HTTP.
- A simulação terminou as 56 partidas da campanha, sem estado numérico inválido ou partida travada.
- Os 18 efeitos passaram pela validação de pixels e transparência; o teste de cache mantém as quatro camadas simultâneas do SA3. Isso não equivale a uma medição de FPS em aparelhos físicos.
- A entrega PNG contém 106 tiras verificadas por SHA-256. O ZIP fica na pasta de assets, fora do repositório; este recebe as imagens WebP sem perda, o manifesto e a prévia.

Esta etapa conclui o Franco. Majis, Chapuh e Dney ainda precisam receber a mesma revisão de quantidade de desenhos e continuidade visual.
