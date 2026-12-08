# Retratos de chefes

Os sete chefes usam o mesmo enquadramento de rosto nos menus Versus/Treino, apresentação da luta, diálogos e HUD. Djabo tem retratos próprios para as formas política e demoníaca; a identidade de combate continua `djabo`.

`src/data/portrait-framing.js` registra âncoras faciais estimadas manualmente (centro do rosto, olhos, queixo), revisadas visualmente contra os oito heróis. Não são medidas automáticas de reconhecimento facial. O renderer aplica uma escala uniforme antes de reduzir a imagem ao cache pixelado. Caixas quadradas e estreitas recortam a imagem sem deformá-la. As fontes aprovadas dos outros chefes permanecem intactas.

O alvo do retrato é olhos em 28% e queixo em 50% da altura; para ícones, 42% e 73%. Coroas, topetes e chifres têm prioridade sobre a linha exata do queixo: o limite de topo preserva 2% de margem. O respiro inferior de alguns bustos é intencional; não esticar o corpo para preencher a caixa. O ícone de Pai do Fujão usa o retrato completo como fonte, pois o ícone antigo já cortava o queixo.

Os ícones mobile compartilham o renderer pixelado do PC. O cache distingue uma fonte provisória de retrato do ícone definitivo, permitindo a troca quando o carregamento termina. Os canvases são decorativos; os botões e nomes acessíveis continuam nativos.

## Artes do Djabo

Retratos 768×1024 e ícones 256×256, com alpha. O runtime usa WebP qualidade90 e alpha100:151644/171372bytes nos retratos e18378/22388bytes nos ícones. Fontes PNG e prompts completos foram preservados no workspace `arte-revisao/djabo-retratos-2026-12-06/`; `manifesto.json` registra proveniência, crop e hashes. A direção artística aprovou as duas formas e os ícones, depois conferiu as versões WebP e o enquadramento integrado.

## Verificação

- `node --test tests/unit/portrait-framing.test.js tests/unit/mobile-portrait-loading.test.js`: geometria uniforme, margens, clipping, forma2 e carregamento assíncrono.
- `tools/qa/portraits.html`, servido na raiz do repo: contato dos16retratos/ícones e renders reais de seleção, Versus e diálogo. É uma ferramenta isolada de revisão visual, não altera saves nem comprova desbloqueios.
- `tools/smoke-portraits.mjs`: CI com fixture explícita de campanha concluída, capturas dos sete chefes no Versus e diálogo e seletor mobile retrato/paisagem. Não certifica um aparelho físico.

Esta branch também integra o patch de posters de arenas produzido pelo chat de coordenação: os previews atuais são embutidos e decodificados antes dos menus. Esse patch foi revisado separadamente e não muda as artes dos retratos nem o combate.
