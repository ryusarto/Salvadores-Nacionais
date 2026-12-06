# Revisão de Majis, Chapuh e Dney

Revisão do pacote existente em 5 de dezembro de 2026, tomando o contrato do Franco como referência. O inventário foi obtido por `tools/audit-hero-art.mjs`; retratos e poses foram comparados visualmente. Esta revisão não declara produzidas novas animações de doze desenhos.

| Personagem | Tiras corporais | FX | Quadros reais por tira corporal | Célula nativa | Direção esquerda própria |
| --- | ---: | ---: | --- | --- | --- |
| Majis | 40 | 8 | 4 | 768×768 | Não |
| Chapuh | 40 | 8 | 4 | 768×768 | Não |
| Dney | 42 | 7 | 1, 3 ou 4 | 512×512 | Não |

Todos os estados e golpes básicos definidos nas fichas têm arquivos. Isso não significa que tenham desenhos suficientes para a fluidez do Franco.

## Correções de apresentação

- Os três usam a postura para escolher dano alto/baixo. Um segundo acerto em pé não troca mais para a arte de dano agachado.
- Idle, caminhada e corrida usam o tempo local do estado, evitando iniciar a sequência em uma pose arbitrária por causa do tempo passado no menu.
- Dney segura o terceiro desenho de agachar enquanto o comando continua pressionado. O quarto desenho inicia a subida e não deve ser a pose mantida.
- Os golpes de Dney passam a alinhar o desenho de contato à janela real de impacto ou disparo, incluindo as variantes turbo. Os dados da simulação permanecem iguais.
- A imagem de reserva do Dney usa afro, manga curta e ausência de óculos, coerentes com o personagem aprovado.
- A imagem de reserva do Chapuh usa o boné escuro do kit, em vez do cabelo espetado do modelo anterior.

## Pendências de arte comprovadas

**Majis:** roupa, guitarra e silhueta acompanham o retrato, mas faltam os intermediários de aproximação, contato e recuperação. A guitarra deve continuar ligada às duas mãos e à correia; poses com o instrumento elevado não podem ser reduzidas automaticamente pela altura da caixa de pixels. O corpo parado tem aproximadamente 466–469 pixels nativos, abaixo dos 500 solicitados para a nova produção.

**Chapuh:** preserva jaqueta, cargo, spray e identidade do retrato. A sequência de queda começa com o personagem já sentado; precisa de transição real da perda de equilíbrio até o chão. O corpo parado mede aproximadamente 467–468 pixels nativos. A próxima produção deve aproximar os traços faciais do retrato e acrescentar intermediários, sem ampliar artificialmente as imagens atuais.

**Dney:** é a maior divergência estética. O rosto e a roupa estão reconhecíveis, mas o desenho atual é pixel art de menor definição, enquanto o retrato e Franco seguem ilustração de HQ. O corpo parado mede aproximadamente 310–317 pixels nativos. `caido`, `dano-alto`, `dano-baixo`, as três defesas e `golpe-click` contêm somente um desenho; `dano-no-ar` contém três células, com dois desenhos distintos. Essas limitações exigem nova arte, não uma troca de número de frames no código.

O SA1 de Dney também precisa de recuperação sem clarão: as três últimas células atuais já têm o flash impresso na arma. Os efeitos de recarga devem distinguir o carregador da cápsula ejetada. Majis mantém a linguagem ciano/violeta dos efeitos sonoros; Chapuh mantém a tinta e o pinscher caramelo. Todos esses FX ainda têm quatro desenhos por tira.

Para alcançar o mesmo contrato de doze quadros com esquerda própria e variantes turbo separadas, o inventário de produção é de 44 ações por direção para Majis, 44 para Chapuh e 45 para Dney, além dos efeitos de cada personagem. Poses baixas e deitadas devem conservar a mesma escala corporal, sem serem ampliadas para ocupar a célula.

## Critérios para a próxima produção

Usar células 768×768, apoio (384,700), alpha real e ao menos doze desenhos independentes por ação; corpo em pé com mais de 500 pixels de detalhe nativo. Rosto e figurino devem seguir os retratos aprovados. Mãos, braços, arma/instrumento e acessórios precisam permanecer coerentes entre os desenhos. Dney conserva afro, barba curta, branco/lilás e ausência de óculos; o laser vermelho sai dos olhos.

As tiras atuais continuam identificadas pela quantidade real de desenhos. Não foram esticadas, duplicadas nem anunciadas como pacotes novos de doze quadros.

Na entrega compacta, o navegador percorreu as 122 sequências corporais atuais, verificando a quantidade real de células e a escala de destino fixa. As 21 páginas de contato do corpo e as três páginas de efeitos foram inspecionadas; as capturas de combate e os retratos foram conferidos. Isso não equivale a um playtest humano nem conclui a produção das novas animações.
