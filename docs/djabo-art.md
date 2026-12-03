# Arte do Djabo em 12 quadros

O pacote tem duas formas e desenhos próprios para cada direção. A integração usa a mesma simulação de combate: colisões, dano, velocidade e os instantes de liberação dos golpes continuam definidos pelo jogo.

## Contrato dos arquivos

- 174 sequências: 154 de corpo, duas transformações e 18 efeitos.
- 12 desenhos por sequência, totalizando 2.088 quadros.
- Células de 768 × 768; tiras de 9.216 × 768.
- Pivô do corpo em `(384, 700)`. Efeitos centrais usam `(384, 384)`.
- Transparência real. Escala de produção única, sem ampliar poses agachadas ou caídas para preencher a célula.
- PNGs e matrizes de produção ficam na entrega de arte. O jogo recebe WebP sem perda e um primeiro quadro para carregamento.

Os packs são `djabo-politico`, `djabo-politico-esquerda`, `djabo-demonio`, `djabo-demonio-esquerda` e `djabo-fx`. A transformação física pertence aos packs do demônio; sua sequência começa somente no evento real de transformação.

## Importação

```sh
npm run art:djabo -- "/caminho/djabo-v1-12quadros/candidatos"
```

O importador exige os inventários completos e `visual-review.json`. Cada revisão fica vinculada ao SHA-256 do PNG e precisa aprovar anatomia, proporções e movimento. Arquivos pendentes, recortados, repetidos ou com revisões antigas impedem a importação. Todos os arquivos são conferidos antes da primeira gravação no diretório do jogo.

O registro público da importação fica em `production/sprites/manifests/djabo.json`. Ele contém dimensões, escala, hashes e a origem de cada quadro dentro das matrizes, sem caminhos privados do computador de produção.

## Prévias para revisão

Estas imagens de contato são menores para facilitar a revisão. Os assets do jogo mantêm as células originais de 768 × 768.

| Conteúdo | Prévias |
| --- | --- |
| Forma política | [Direita](art/djabo/previa-politico-right.webp), [esquerda](art/djabo/previa-politico-left.webp) |
| Forma demoníaca | [Direita](art/djabo/previa-demonio-right.webp), [esquerda](art/djabo/previa-demonio-left.webp) |
| Efeitos e transformação | [Contato](art/djabo/previa-efeitos-transformacao.webp) |

## Animação e carregamento

As animações usam 12 quadros e mantêm os momentos de impacto e de criação das entidades. A continuação visual após um impacto ou disparo ocupa também quadros intermediários da recuperação. Os golpes `2H`, `6M` e `jL` usam os pontos de contato específicos dos desenhos definidos em `DJABO_CONTACT_DRAWINGS`; todos os golpes mostram os 12 quadros sem alterar a simulação. Caminhada e recuo do Djabo percorrem 12 desenhos em 36 ticks; corrida, em 24 ticks. A velocidade da simulação e as cadências dos outros personagens permanecem iguais.

Os primeiros quadros permitem iniciar a luta sem decodificar todas as tiras. A forma futura é conhecida pelo carregador; as asas procedurais deixam de aparecer quando o pack pintado está disponível. Os recortes de efeitos são fixos ao longo de cada sequência para evitar variações artificiais de escala.

## Efeitos

| Ação ou entidade | Tiras |
| --- | --- |
| Carimbo | `carimbo-voo`, `carimbo-impacto` |
| Laço e sucção | `laco-estendido`, `sugada-vortice` |
| Mala | `mala-no-chao` |
| Muralha | `muralha-surge`, `muralha-destruida` |
| Fogo normal e turbo | `bola-de-fogo`, `bola-de-fogo-turbo`, `fogo-impacto` |
| Tridente | `tridente-voo`, `tridente-impacto` |
| Colunas | `coluna-aviso`, `coluna-erupcao` |
| Inferno Nacional | `chao-inferno` |
| Transformação e supers | `transformacao-aura`, `aura-super` |
| Mergulho | `mergulho-trilha` |

Os efeitos seguem as entidades da simulação. O chão em chamas respeita a área segura do golpe. Impactos mantêm o tipo original do projétil mesmo se o dono tiver mudado de forma. A coluna evita sobrepor uma partícula de erupção à entidade ainda ativa.

## Verificação

```sh
node --test tests/unit/djabo-art.test.js tests/unit/djabo.test.js tests/unit/twelve-frame-timing.test.js
npm run check:campaign
DJABO_ARTIFACT_DIR="/caminho/T&H/Assets/Salvadores Nacionais/qa-djabo" npm run test:djabo
```

O teste no navegador percorre golpes, formas e direções, provoca a transformação pelo combate e registra também uma captura em formato móvel. As capturas são evidências de teste; as tiras individuais continuam sendo os assets usados pelo jogo.
