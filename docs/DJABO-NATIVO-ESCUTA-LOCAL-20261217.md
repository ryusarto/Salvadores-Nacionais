# Djabo: quadros HD e revisão de áudio local — 17/12/2026

## Comportamento entregue

O corpo do Djabo usa células independentes de 768 px. A seleção de ação, sentido e índice é estrita: o novo caminho não substitui um desenho pendente por poster, idle ou último quadro. As 156 ações/sentidos das duas formas mantêm os 1.872 desenhos originais, recortados apenas fora da transparência visível. A entrega aplica a mesma quantização RGB do site compacto, com erro máximo de 2/255 e alpha exato. Os masters continuam intactos. Não houve geração de arte nem uso de Higgsfield.

As células ficam em bundles versionados, acompanhados de hashes e posições. Isso permite decodificar um desenho sem abrir o atlas de 9.216×768 inteiro. Os bundles somam **276.856.038 bytes**, contra 418.229.320 no protótipo sem quantização. O build normal, o site compacto e o auditor de releases esparsos entendem o novo formato. O auditor independente compara cada pixel com o atlas aprovado e rejeita omissões e referências sem arquivo versionado.

O cache limita pixels a 216 MiB e dados comprimidos a 448 MiB; os dois contadores aparecem separadamente. Esses tetos não incluem herói, cenário, FX, GPU e transitórios. Demandas atuais precedem prefetch. Uma falha permanente só tenta novamente após retry explícito. Decodes têm prazo e fallback; cancelamento rejeita a operação lógica e fecha resultados tardios. Depois de um caminho nativo ficar preso ou ser abandonado, novos trabalhos usam o decoder cancelável por imagem, evitando acumular bitmaps pendentes.

Se uma célula ainda não existe, a apresentação aguarda o desenho correto. Esse tempo não vira ticks de combate acumulados. Cues de áudio do tick acompanham a apresentação e são descartadas ao pausar, ocultar a aba ou sair da luta. Esperas prolongadas mostram um painel com retorno ao menu; erros também oferecem retry. Sair libera os dois caches.

## Áudio

O limite antigo de dez vozes roubava sempre a mais antiga. Agora nocaute, transformação e sinais de round/resultado têm prioridade sobre foley; passos/roupa não podem expulsar uma voz mais importante. O roubo usa uma rampa de 6 ms para evitar cortar uma forma de onda abruptamente. Vozes em retirada têm limite próprio e são desconectadas ao terminar; pausa encerra todas imediatamente. Isso corrige arbitragem e transientes de corte, sem alegar aprovação do timbre.

`tools/listen-local.html` permite ouvir arquivos locais, comparar versões no mesmo instante, anotar e exportar observações. Não possui envio, serviços externos ou dependências remotas. As sete capturas de aproximadamente 20 segundos e a página preenchida foram mantidas fora da pasta sincronizada do Dropbox, no diretório local de artefatos da conversa. Não estão neste commit.

Nas capturas, o maior pico medido foi **−4,03 dBFS**, sem amostras acima de ±1. A variação de RMS entre os sete trechos foi 1,83 dB. A correlação estéreo variou de 0,79 a 0,97. São medidas de sinal de cenas específicas; não comprovam ausência de distorção perceptiva, mascaramento, repetição, fadiga ou qualidade em celular.

**A escuta crítica perceptiva permanece sem aprovação.** O modelo desta sessão não recebe áudio diretamente. Dois analisadores locais foram testados com controles; o mais recente, em 8 bits, inventou um tom em silêncio digital e identificou bipes como vocalização. Seus comentários sobre o jogo foram descartados como evidência. O envio da captura real a um serviço externo foi bloqueado pela revisão automática por falta de autorização explícita; o usuário escolheu manter o áudio local. Esse limite foi respeitado, sem novas tentativas de envio da captura real. Nenhuma medição ou resposta de modelo reprovado é apresentada como escuta humana.

## Evidências e limites

- Auditor independente: **156 bundles / 1.872 desenhos**, alpha exato, RGB dentro de 2/255, inventário completo em ambas as formas/sentidos.
- Chromium com Web Audio inicializado: interrupção durante decode mantém o áudio pendente silencioso; o botão de voltar libera bytes comprimidos e pixels; imagens tardias não reabrem a luta. Fixture diagnóstica, sem progresso de campanha alterado.
- Revisão independente dos caches, retries, pausa e arbitragem de vozes, com testes focados. O achado de cancelamento do bitmap foi corrigido com controles de abort antes/durante o decode.
- A campanha foi concluída manualmente em uma versão anterior. Os testes de transformação e troca de apresentação desta entrega usam fixtures; não equivalem a uma nova campanha manual nesta build.

**Lançamento público ainda não aprovado.** Faltam escuta perceptiva confiável da mixagem e validação em hardware móvel/controles físicos. Testes automáticos não substituem esses aceites.
