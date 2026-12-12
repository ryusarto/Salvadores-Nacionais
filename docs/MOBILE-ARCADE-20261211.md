# Mobile arcade — 11/12/2026

Implementação na branch `codex/mobile-arcade-20261211`, baseada em `a2adc30b22642625f59a2f06cfb87125e03e9b3a`. Checkout de arte compartilhado preservado. Nenhum push, merge ou deploy realizado.

## Experiência

- Lutas iniciam em retrato e paisagem; girar mantém a mesma partida. Perda de foco/aba oculta pausa e exige retomada.
- Retrato usa arena 16:9 acima de um painel arcade, sem controles cobrindo a arena. Vida, tempo, Ginga, Super, recurso do personagem, rounds, combo/dano, burnout e tontura têm representação mobile.
- Botões identificados por função, Super disponível destacado, controle para canhotos e tamanho maior preservados. Ferramentas de treino ficam em painel recolhível.
- Gestos na partida não devem mover/selecionar a página nem ampliar a tela. Menus mantêm rolagem vertical e alvos nativos.
- Backing store mobile acompanha tamanho CSS e DPR limitado a 2, largura entre 768 e 1280. Em 390×844/DPR 2: 784×441, aproximadamente 83% menos pixels que 1920×1080. Não é uma medição de ganho de FPS. Simulação e coordenadas lógicas continuam 60 Hz/1920×1080.

Referência de organização: tela e painel separados como controles do [Delta](https://faq.deltaemulator.com/using-delta/controller-skins), mantendo a identidade e os comandos existentes de Salvadores.

## Direção artística

Skin desenvolvida com o diretor artístico solicitado pelo autor. Após a referência visual do Delta enviada pelo autor, o retrato passou a usar tela superior com bezel preto e painel físico grafite separado, controles dentro do painel e switches discretos de Pausa/Treino com alvos de 44px. Paleta e letras dos menus, molduras douradas/vermelhas, barras em blocos, botões com degraus e joystick vermelho. `src/ui/arcade-skin.css` é a fonte única da skin, injetada pelo build. Letras dos botões usam o mesmo renderer `ptext` dos menus, desenhadas uma vez, com nome completo acessível. O diretor revisou e aprovou as capturas finais 390×844 e 320×568, sem cortes ou sobreposições relevantes.

## Evidências

- 20/20 testes direcionados passaram: `mobile-hud`, `mobile-pause`, `runtime-inputs`, `story`, `versus-roster-layout`, `versus-warmup`.
- Revisão independente identificou e confirmou correção da seleção de estado de recurso e da atualização/feedback da HUD vertical. 3/3 testes de HUD/pausa também executados pelo revisor.
- `tools/smoke-mobile-arcade.mjs`: passou em Chrome com toque emulado, 320×568, 375×667, 390×844, 430×932, 768×1024 e 844×390. Verifica alvos >=44px, ausência de sobreposição, limites da tela, arena desobstruída no retrato, movimento+ataque CDP simultâneos, soltura, toques rápidos/pinça, treino e pausa/retomada.
- Capturas e JSON estão em `../mobile-arcade-20261211/artifacts/mobile-arcade/`. Essas capturas usam `?sprites=off&stage=off`: testam interface/input e não certificam a arte dos lutadores.
- O smoke dos menus também passou com `MOBILE_MENU_QUERY="&sprites=off&stage=off"`, cobrindo seletores, rolagem, pausa/listas, História e regressão desktop. Relatório: `../mobile-arcade-20261211/artifacts/mobile-menus-input-only/result.json`.
- Código compilado/minificado com esbuild; a prévia em `../mobile-arcade-20261211/dist/salvadores-nacionais.html` reutiliza as declarações de assets do build integrado de partida.

## Limites

O build padrão que lê/hashifica toda a arte local e a suíte completa não concluíram durante esta rodada, com leituras de arquivos de arte sincronizados demorando. O smoke completo com sprites ficou no carregamento de lutadores; não é declarado aprovado. O smoke específico de interface/input acima passou. A prévia não constitui build de publicação validado. Safari/iOS e Android físicos, conforto dos polegares, gestos do sistema e desempenho sustentado ainda precisam de playtest.

Antes de publicar: executar `npm run build`, a suíte completa e `node tools/smoke-mobile-menus.mjs` com os assets disponíveis; depois testar fisicamente retrato/paisagem em iOS e Android.
