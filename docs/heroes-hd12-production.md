# Novos desenhos de Majis, Chapuh e Dney

Produção iniciada em 06/12/2026. A integração agora é por movimento aprovado, conforme a orientação do usuário de 10/12. Ações e direções ainda sem entrega revisada conservam seu caminho de arte anterior completo. Gerar fontes ou exportar candidatos não ativa um perfil global de doze quadros.

As fontes, prompts, referências aprovadas, tentativas rejeitadas e prévias ficam em `Dropbox/T&H/Assets/Salvadores Nacionais/heroes-hd12-20261206/<personagem>/`. Cada personagem tem escritor exclusivo. A coordenação de outros chats mantém Belga e retratos dos inimigos separados desses arquivos.

## Contrato de imagem

- Doze desenhos distintos por ação e por direção; esquerda nativa preserva mãos, objetos e escrita.
- Células finais de 768×768, raiz (384,700), fontes em torno de 700 px de altura em pé; a exportação nunca amplia.
- Uma única escala física por personagem, declarada em `registration.json` (`fixedScale: 0.88` no lote atual). Agachar e dobrar pernas reduz a altura ocupada sem alterar essa escala.
- Grupos 4×1 ou 3×1 conforme largura necessária; não reduzir o corpo para encaixar arma/passada. Fontes pequenas não são recuperadas por aumento artificial.
- Alpha real, anatomia coerente, figurino/rosto aprovados. Fontes pequenas, opacas, cortadas ou com membros extras são rejeitadas.
- Flash, projétil, laser e outros FX têm entrega própria; não embutir disparos no corpo durante recuperação/munição vazia.

## Exportação para revisão

`inventory.json` enumera todas as ações reais do jogo. `registration.json` define os grupos selecionados, dimensões, grid, doze raízes em coordenadas da fonte e escala fixa. Raízes corrigem posicionamento da prancheta, sem recentrar a silhueta por bbox ou alterar o tamanho de cada quadro. Voos conservam a linha de chão conceitual; nunca plantar a bota aérea automaticamente.

`selection.json` identifica a versão exata de cada matriz por caminho e SHA256. Registros novos prendem esse hash e recusam bytes alterados antes de exportar; trocar um desenho exige revisar novamente a fonte e sua raiz. Uma raiz lógica pode ficar fora do canvas de origem quando o desenho aéreo foi empacotado com margem; a figura inteira ainda precisa caber na célula final. Acrescentar margem a uma fonte já cortada não restaura a anatomia e não serve como aprovação.

```sh
node tools/export-heroes-hd12.mjs --source="/pasta/majis" --out="/pasta/candidatos/majis" --action=parado
```

O exportador produz PNG de 9216×768, WebP sem perdas, poster exato e manifesto com hashes por desenho. Ele não escreve em `production/` automaticamente e recusa duplicatas visíveis, fontes opacas, cortes, figuras que se tocam, ampliações e repousos abaixo de 500 px. `pending`, `rejected` e `candidate-needs-visual-review` são estados diferentes de entrega.

A margem externa continua sendo recusada por padrão se houver alpha acima de8. Uma exceção técnica manual pode reconhecer apenas franja de antialias de contorno completo: SHA256 exato da fonte, evidência da inspeção, lista exata de coordenadas/RGBA, no máximo16 pixels, alpha até32 e opaco a até4 pixels. `source-edge-review.mjs` não altera pixels, não acrescenta margem e não aceita contorno opaco cortado ou ruído distante. A decisão é registrada em `edgeReview` do grupo e segue na proveniência; não aprova anatomia, escala ou runtime da ação.

Doze hashes não provam fluidez. A revisão verifica troca anatômica das pernas, cruzamentos/oclusões, continuidade entre grupos e último→primeiro, estabilidade dos apoios e ausência de variação de volume. A caminhada original de Majis/Chapuh precisou de redesenho por repetir uma meia passada; as versões rejeitadas permanecem fora da seleção.

## Sincronismo antes de ativar

`authored-twelve-timing.js` aceita mapas opcionais em `spriteArtTimelines`, por `right`, `left` ou `both`, indexados pelo nome da tira (`golpe-5L`, `golpe-5S-turbo` etc.). Cada `sfToDrawing` contém um índice de 0–11 para cada SF de simulação. `hold:{drawings:[...],sfPerDrawing:1}` define um subciclo somente enquanto o contador real está em `move.hold.at`. A saída volta ao mapa normal quando o SF avança.

O suporte não ativa mapas nos personagens atuais. Preencher mapas exige revisar as poses e os eventos reais, validar duração/cobertura com `validateAuthoredTwelveTimeline(timeline, move)` usando o objeto real do golpe (incluindo turbo), e conferir cada hit/spawn no jogo. Nunca alongar golpe, hitstop, recuperação, cancel ou projétil para mostrar mais desenhos. SA1 do Dney dispara seis tiros; SA3 é o laser dos olhos. Recarga 2S mantém SF 13 durante o hold, portanto não pode usar uma timeline linear que conclua a recarga durante a espera.

Para hold e fases de agarrão, a validação exige o objeto real do golpe: só contam desenhos alcançáveis até `hold.max`, e o desenho normal no SF parado é substituído pelo subciclo. `phases.throwing.sfToDrawing` tem14 entradas e `phases.throwEnd.sfToDrawing`22: o core reinicia SF e limpa move/moveKey nesses estados; nenhuma fase deve repetir a preparação do agarrão.

`sourceAttachments` opcional em `registration.json` tem12 objetos com pontos observados na matriz inteira, por exemplo `{eyes:[x,y]}`. O exportador projeta cada ponto pelo bbox e dimensões arredondadas efetivamente usadas, e preserva a ordem ao reordenar quadros. Ele não inventa olhos ou bocas de arma.

## Integração por ação

`tools/import-heroes-hd12.mjs --source=/pasta/candidatos --review=/pasta/aceites.json` valida hashes, alpha/dimensões de entrega, igualdade PNG/WebP, poster, escala e timeline de uma lista explícita de aceites. Só escreve depois de validar a lista inteira. A proveniência fica em `production/sprites/heroes-hd12-manifest.json`; o registro de apresentação é gerado em `src/data/hero-art-actions.js`. Os PNGs e matrizes continuam no workspace de arte. Pacotes `*-hd12` e `*-hd12-esquerda` preservam integralmente os pacotes legados.

O renderer escolhe somente a ação/direção aprovada, com escala e timeline próprias. Uma imagem que chega tarde aguarda a próxima execução; ciclos podem trocar na próxima volta. Perder o bitmap durante a ação trava o legado até o próximo episódio, evitando voltar ao novo modelo no meio do golpe. O lado esquerdo nativo cancela somente o espelhamento de apresentação. Nenhum dado de combate é alterado.

Os dois lados de cada herói novo compartilham um limite de4 tiras decodificadas, em vez de manter duas cotas independentes. O versus aquece as ações básicas sem baixar todas as futuras nem decodificar antecipadamente toda a biblioteca de posters. Os posters exatos continuam na entrega; durante carregamento, o caminho legado permanece até uma execução compatível da ação. As paletas usam a identidade do personagem, inclusive nos pacotes novos.

Primeiro incremento: seis sequências de postura,12 desenhos em cada direção de Majis/Chapuh/Dney, escala de exportação0.88 e runtime0.768. Houve inspeção dos12 desenhos, junções e amostragem do renderer em SF0/20/40/60/79/80. Isso não aprova automaticamente ataques, transições entre kits, efeitos ou o restante das fontes.

Para cada incremento: conferir hashes/aprovação visual, exportar somente as fontes selecionadas, testar P1/P2/troca de lado/hold/multihits pertinentes, medir memória e carregamento e reconstruir a distribuição compacta. Completar corpos e FX continua sendo o escopo de produção. Nenhum pacote incompleto deve ser anunciado como final.

## Efeitos em doze desenhos

`tools/export-hero-fx-hd12.mjs --source=/pasta/chapuh --out=/pasta/candidatos-fx --effect=fx-bomba-tinta` lê `registration-fx.json` e exporta somente candidatos. Cada efeito declara uma escala fixa sem ampliação, seu pivô óptico/de chão e doze desenhos em grupos com SHA e âncoras observadas. Todas as ações do Antônio compartilham `pinscherFixedScale`.

Efeitos desconectados podem usar retângulos explícitos disjuntos com bordas transparentes; efeitos atravessando divisórias podem usar extração de componentes inteiros. Em ambos os casos, a ferramenta exige que **cada pixel de glow/partícula com alpha acima de8 seja atribuído exatamente uma vez**. Recortar apenas o núcleo opaco não é prova de cobertura. Alpha1–8 não atribuído fica quantificado para revisão. A fonte permanece intacta; toda saída dentro da pasta de origem é recusada. O manifesto tem checkpoint atômico por efeito e preserva os outros candidatos na exportação incremental.

Cada efeito ainda precisa de revisão visual, escala física, fase e integração de doze índices no renderer; os descritores legados de quatro índices permanecem até esse aceite. Exportar não os ativa.

## Entrega HD sob demanda

A distribuição compacta mantém posters e o restante do acervo em arquivos locais. As tiras grandes dos novos pacotes Majis/Chapuh/Dney HD12 podem usar o master WebP integral do próprio repositório, com URL raw fixada no SHA completo do commit publicado. O optimizer e o checker verificam caminho permitido, árvore/blob Git e identidade dos bytes. Referências móveis como `main`, arquivos não commitados e origens externas são recusados. Essa rota não reduz resolução nem altera os pixels do master.

O manifesto contabiliza bytes remotos separadamente: o limite de900MB aplica ao pacote local do site, não à soma de tudo que pode ser transferido durante todas as partidas. O checker verifica as referências e os masters; disponibilidade HTTP/CORS exige smoke no navegador. Imagens usam CORS anônimo antes de `src` para permitir as paletas alternativas também no fallback sem worker.

A preparação das imagens HD suplementares deixa de bloquear após8s; a preparação do kit legado continua obrigatória. Uma resposta HD tardia permanece disponível para o próximo episódio compatível. Esse prazo não encerra nem aprova a geração de artes pendentes.

## Pontos ópticos do quadro desenhado

O importador exige `attachmentReview: "pass"` para aceitar landmarks exportados. `getSpriteAttachment` lê somente a amostra que efetivamente chegou ao canvas, com seu índice, escala e direção; mudança de estado, SF, move ou lado invalida a amostra antiga. O lado esquerdo nativo cancela o espelho do chamador também nessa conversão. Isso fornece a coordenada para ligar olhos e boca da arma aos FX, mas não prova o alinhamento visual até o consumidor e as artes serem integrados e testados.
