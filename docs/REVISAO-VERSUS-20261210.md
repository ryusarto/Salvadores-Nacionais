# Seleção Versus e revisão de combate — 10/12/2026

A seleção de herói e a seleção de rival usam o mesmo padrão clássico: fundo preto, louros roxos, títulos dourados, molduras creme e cartões compactos. Todos os espaços ficam visíveis; chefes bloqueados exibem silhueta, cadeado e o capítulo da História necessário. Clique, confirmação e sorteio respeitam o desbloqueio existente.

O mapa aleatório percorre os sete mapas em0,5–0,8s, sorteia uma vez e permite cancelar. Efeitos reduzidos selecionam imediatamente. Progresso salvo e etapas da campanha permanecem compatíveis.

## Combate

- Ryuchi: sequência de katana com menor dano/avanço e maior recuperação; alcance preservado. Agudo Supremo cria cinco frentes sônicas progressivas até1500px, com preparação18f, invencibilidade até20f, custo3000 e defesa permitida.
- Majis: Riff mais responsivo e com alcance útil, mantendo dano500; Power Chord e Onda Grave revisados com guarda, salto e trocas testados.
- Belga: três leves fazem Jab → Corpo → Gancho Final com poses existentes distintas e apoio no chão; final punível. Rota Três Batidas incluída nos combos.
- Trunks: Chamada em120f; metadados da SA3 seguem o primeiro cão sem alterar duração. Ambulância e explosão usam os sprites dedicados, sem partículas antigas sobrepostas.
- Franco: super de três barras usa quadro/sucção/impactos ilustrados, sem bolinhas de tinta procedurais duplicadas.

## Captura de desenvolvimento

O jogo público não monta o painel PLAYTEST, inclusive com o parâmetro antigo. O gravador interno permanece inativo e a interface fica isolada em `tools/qa/playtest-controls.js`, usada explicitamente pelo teste de navegador. Não há coleta automática, envio de dados, voz ou vídeo.

## Validação

Foram exercitados381 variantes de golpes em2667 sondagens antes/depois da revisão inicial; a rodada de feedback acrescentou378 sondagens de Majis/Belga. O benchmark final comparou896 partidas por variante, com16 seeds e lados invertidos. Também passaram44 testes dirigidos de integração,33 combos e168 encontros de campanha nos três níveis, além da revisão independente e dos testes visuais em navegador.

Esses números medem o escopo automatizado. A captura humana de20min permitiu revisar navegação e uso de entradas, mas não forneceu dano/acertos por quadro. Não equivale a aprovação de equilíbrio humano de todo o elenco. Detalhes do método estão em `PLAYTEST-20261210.md`.
