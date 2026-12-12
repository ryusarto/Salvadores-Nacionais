# Tela cheia e Tela de Início

O menu inicial, as opções e a pausa oferecem **Tela cheia** e **Adicionar à tela inicial**. Os atalhos não cobrem os controles durante a luta. Ambos preservam a pausa ao abrir interfaces do navegador; fechar o guia exige retomar a partida explicitamente.

Tela cheia usa `requestFullscreen` diretamente no gesto do usuário e acompanha `fullscreenchange`, incluindo a saída pelo navegador. Se a API estiver indisponível ou for recusada, o jogo explica como abrir pela Tela de Início. No iPhone/iPad, o guia indica Safari → Compartilhar → Adicionar à Tela de Início → Abrir como App da Web (quando disponível).

Quando o navegador fornece `beforeinstallprompt`, o botão apresenta sua instalação nativa uma única vez por evento. Caso contrário, exibe instruções. `appinstalled` e modo standalone ocultam a opção de instalação. Não há cache offline; o jogo continua exigindo internet.

O build gera manifest com `display: standalone`, URLs relativas ao diretório do site e ícones de 180, 192 e 512 px na paleta arcade. A publicação compacta inclui esses arquivos no orçamento e na auditoria. O build de desenvolvimento usa caminhos que funcionam tanto em `/` quanto em `/dist/salvadores-nacionais.html`.

Validação: suíte de 426 testes; `tools/smoke-play-options.mjs` cobre manifesto/ícones, alvos de toque, pedido real de tela cheia e alternativa quando recusado, sucesso/saída de tela cheia com API simulada, teclado, guia iOS simulado, eventos de instalação, pausa/fechamento/retomada. A instalação física no iOS/Android depende da interface do sistema e precisa de validação no aparelho; emulação Chromium não certifica Safari real.
