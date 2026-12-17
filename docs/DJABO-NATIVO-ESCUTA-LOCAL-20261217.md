# Djabo: quadros HD e revisão de áudio local — 17/12/2026

## Comportamento entregue

O corpo do Djabo usa células independentes de 768 px. A seleção de ação, sentido e índice é estrita: o novo caminho não substitui um desenho pendente por poster, idle ou último quadro. As 156 ações/sentidos das duas formas mantêm os 1.872 desenhos originais, recortados apenas fora da transparência visível. A entrega aplica a mesma quantização RGB do site compacto, com erro máximo de 2/255 e alpha exato. Os masters continuam intactos. Não houve geração de arte nem uso de Higgsfield.

As células ficam em bundles versionados, acompanhados de hashes e posições. Isso permite decodificar um desenho sem abrir o atlas de 9.216×768 inteiro. Os bundles somam **276.856.038 bytes**, contra 418.229.320 no protótipo sem quantização. O build normal, o site compacto e o auditor de releases esparsos entendem o novo formato. O auditor independente compara cada pixel com o atlas aprovado e rejeita omissões e referências sem arquivo versionado.

A entrega aceita intervalos HTTP com SHA por célula e preserva um bundle completo quando o servidor responde 200. O CDN público foi conferido com um intervalo de 100 bytes e respondeu 206 corretamente. Porém o teste frio a 20 Mbps revelou que carregar células durante o combate causava esperas de até 898,8 ms. Por isso a luta agora exige os **156 bundles comprimidos completos antes de começar**, com progresso percentual/MB no VS e na interface acessível. A transferência usa dois trabalhos paralelos, prazo absoluto de três minutos e watchdog de vinte segundos sem um novo bundle concluído. Esses vinte segundos não medem bytes em trânsito dentro de um bundle.

O retry da mesma seleção preserva bundles e desenhos válidos; aborta e renova apenas pendências/erros. Uma regressão com um pack saudável e outro 404 confirma que o saudável não é buscado novamente. Abandonar/trocar a luta continua liberando tudo. Idle sozinho não abre o gate enquanto falta arte comprimida.

O cache limita pixels a 216 MiB e dados comprimidos a 448 MiB; os dois contadores aparecem separadamente. Esses tetos não incluem herói, cenário, FX, GPU e transitórios. Demandas atuais precedem prefetch. Uma falha permanente só tenta novamente após retry explícito. Decodes têm prazo e fallback; cancelamento rejeita a operação lógica e fecha resultados tardios. Depois de um caminho nativo ficar preso ou ser abandonado, novos trabalhos usam o decoder cancelável por imagem, evitando acumular bitmaps pendentes.

Se uma célula ainda não existe, a apresentação aguarda o desenho correto. Esse tempo não vira ticks de combate acumulados. Cues de áudio do tick acompanham a apresentação e são descartadas ao pausar, ocultar a aba ou sair da luta. Esperas prolongadas mostram um painel com retorno ao menu; erros também oferecem retry. Sair libera os dois caches.

## Áudio

O limite antigo de dez vozes roubava sempre a mais antiga. Agora nocaute, transformação e sinais de round/resultado têm prioridade sobre foley; passos/roupa não podem expulsar uma voz mais importante. O roubo usa uma rampa de 6 ms para evitar cortar uma forma de onda abruptamente. Vozes em retirada têm limite próprio e são desconectadas ao terminar; pausa encerra todas imediatamente. Isso corrige arbitragem e transientes de corte, sem alegar aprovação do timbre.

`tools/listen-local.html` permite ouvir arquivos locais, comparar versões no mesmo instante, anotar e exportar observações. Não possui envio, serviços externos ou dependências remotas. As sete capturas de aproximadamente 20 segundos e a página preenchida foram mantidas fora da pasta sincronizada do Dropbox, no diretório local de artefatos da conversa. Não estão neste commit.

Nas capturas, o maior pico medido foi **−4,03 dBFS**, sem amostras acima de ±1. A variação de RMS entre os sete trechos foi 1,83 dB. A correlação estéreo variou de 0,79 a 0,97. São medidas de sinal de cenas específicas; não comprovam ausência de distorção perceptiva, mascaramento, repetição, fadiga ou qualidade em celular.

**A escuta crítica perceptiva permanece sem aprovação.** O modelo desta sessão não recebe áudio diretamente. Dois analisadores locais foram testados com controles; o mais recente, em 8 bits, inventou um tom em silêncio digital e identificou bipes como vocalização. Seus comentários sobre o jogo foram descartados como evidência. O envio da captura real a um serviço externo foi bloqueado pela revisão automática por falta de autorização explícita; o usuário escolheu manter o áudio local. Esse limite foi respeitado, sem novas tentativas de envio da captura real. Nenhuma medição ou resposta de modelo reprovado é apresentada como escuta humana.

## Evidências e limites

- Auditor independente: **156 bundles / 1.872 desenhos**, alpha exato, RGB dentro de 2/255, inventário completo em ambas as formas/sentidos.
- Suíte completa em Node 22: **1.426/1.426 testes aprovados**, sem falhas, cancelamentos ou casos pulados (219,49 s na última execução sob carga do host).
- Pacote compacto validado: **827.716.107 bytes locais**, abaixo do teto de 900 MB; 2.896 assets conferidos, incluindo 1.872 desenhos nativos. Outros 610.382.068 bytes de heróis usam fontes imutáveis remotas. Isso não certifica disponibilidade das URLs remotas nem representa download inicial de todo o elenco.
- Smoke real do pacote compacto: **154 cenas** do Djabo nas duas formas/sentidos, incluindo transformação, ataques e estados; zero erros. Capturas foram inspecionadas visualmente. Fixture de treino, não vitória manual.
- Rede simulada de 20 Mbps/40 ms: a preparação completa levou **144,49 s**. Na luta, 100% dos desenhos corporais eram os solicitados em HD, sem previews; maior espera por decode **7,7 ms**, P99 entre desenhos **19,7 ms**, máximo **57,8 ms** e um long task de 56 ms.
- Repetições sob pressão de memória/disco/CPU do computador tiveram decode de até **897 ms** e apresentação de até **1.982 ms**, apesar de **zero requisições corporais iniciadas durante o combate**. Portanto eliminar transferência em luta não comprova estabilidade universal. Um experimento de decode por canvas de software piorou os long tasks e foi descartado; não integra a build.
- Chromium com Web Audio inicializado: interrupção durante decode mantém o áudio pendente silencioso; o botão de voltar libera bytes comprimidos e pixels; imagens tardias não reabrem a luta. Fixture diagnóstica, sem progresso de campanha alterado.
- Revisão independente dos caches, retries, pausa e arbitragem de vozes, com testes focados. O achado de cancelamento do bitmap foi corrigido com controles de abort antes/durante o decode.
- A campanha foi concluída manualmente em uma versão anterior. Os testes de transformação e troca de apresentação desta entrega usam fixtures; não equivalem a uma nova campanha manual nesta build.

**Lançamento público ainda não aprovado.** Permanecem bloqueadores a escuta perceptiva confiável, o peso do primeiro carregamento, a estabilidade sob pressão do host e a validação em hardware móvel/controles físicos. Testes automáticos não substituem esses aceites. A nota crítica anterior de 72/100 continua provisória.
