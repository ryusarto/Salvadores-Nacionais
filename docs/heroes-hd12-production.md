# Novos desenhos de Majis, Chapuh e Dney

Produção iniciada em 06/12/2026. Os três kits continuam no formato anterior no jogo até a entrega completa ser revisada. Gerar fontes ou exportar candidatos não ativa um perfil de doze quadros.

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

O exportador produz PNG de 9216×768, WebP sem perdas, poster exato e manifesto com hashes por desenho. Ele não escreve em `production/` automaticamente e recusa duplicatas visíveis, fontes opacas, cortes, sobreposição, ampliações e repousos abaixo de 500 px. `pending`, `rejected` e `candidate-needs-visual-review` são estados diferentes de entrega.

Doze hashes não provam fluidez. A revisão verifica troca anatômica das pernas, cruzamentos/oclusões, continuidade entre grupos e último→primeiro, estabilidade dos apoios e ausência de variação de volume. A caminhada original de Majis/Chapuh precisou de redesenho por repetir uma meia passada; as versões rejeitadas permanecem fora da seleção.

## Sincronismo antes de ativar

`authored-twelve-timing.js` aceita mapas opcionais em `spriteArtTimelines`, por `right`, `left` ou `both`, indexados pelo nome da tira (`golpe-5L`, `golpe-5S-turbo` etc.). Cada `sfToDrawing` contém um índice de 0–11 para cada SF de simulação. `hold:{drawings:[...],sfPerDrawing:1}` define um subciclo somente enquanto o contador real está em `move.hold.at`. A saída volta ao mapa normal quando o SF avança.

O suporte não ativa mapas nos personagens atuais. Preencher mapas exige revisar as poses e os eventos reais, validar duração/cobertura com `validateAuthoredTwelveTimeline`, e conferir cada hit/spawn no jogo. Nunca alongar golpe, hitstop, recuperação, cancel ou projétil para mostrar mais desenhos. SA1 do Dney dispara seis tiros; SA3 é o laser dos olhos. Recarga 2S mantém SF 13 durante o hold, portanto não pode usar uma timeline linear que conclua a recarga durante a espera.

Antes da integração final: completar corpos e FX, conferir hashes/aprovação visual, exportar somente as fontes selecionadas, testar P1/P2/troca de lado/hold/multihits, medir memória e carregamento e reconstruir a distribuição compacta. Nenhum pacote incompleto deve ser anunciado como final.
