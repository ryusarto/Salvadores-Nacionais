/**
 * Brincadeiras entre personagens. Franco e Chapuh são IRMÃOS, e o pinscher do
 * Chapuh, o ANTÔNIO, é o cachorro dos dois. Quando os irmãos lutam, aparecem
 * falas especiais. Só texto: a lógica fica em src/ui/banter.js.
 */
export const BROTHERS = ['franco', 'chapuh'];

/** Falas no começo de cada round (uma de cada irmão, em ordem). */
export const BROTHER_INTRO = [
  [{ who: 'franco', str: 'BRIGA DE IRMÃO É EM CASA, CHAPUH!' }, { who: 'chapuh', str: 'HOJE O ANTÔNIO TÁ DO MEU LADO!' }],
  [{ who: 'chapuh', str: 'QUEM PERDER LAVA A LOUÇA!' }, { who: 'franco', str: 'E LEVA O ANTÔNIO PRA PASSEAR!' }],
  [{ who: 'franco', str: 'VOU CONTAR PRA MÃE!' }, { who: 'chapuh', str: 'CONTA, DEDO-DURO!' }],
];

/** O Antônio morde o Franco. */
export const DOG_BITES_FRANCO = ['ANTÔNIO?! EU QUE TE DOU RAÇÃO!', 'TRAÍRA, ANTÔNIO!', 'ANTÔNIO, SOU EU, SEU DONO!'];

/** O Franco acerta o Antônio de volta… e se arrepende. */
export const FRANCO_HITS_DOG = 'FOI MAL, ANTÔNIO!';

/** Quem venceu a briga de irmão. */
export const BROTHER_WIN = {
  franco: 'MAIS VELHO É MAIS VELHO!',
  chapuh: 'O ANTÔNIO VEM COMIGO PRA CASA!',
};

/** O Chapuh chama o pinscher pelo nome (em qualquer luta, às vezes). */
export const DOG_CALLS = ['VAI, ANTÔNIO!', 'PEGA, ANTÔNIO!', 'ANTÔNIO, ATAQUE!'];
export const DOG_AWAY = 'CADÊ O ANTÔNIO?';

/** Batalha de rima entre os irmãos no Modo História. */
export const BROTHER_RHYME = {
  franco: [
    { who: 'franco', say: 'Meu próprio irmão na roda? A mãe não te deu educação, não?' },
    { who: 'chapuh', say: 'Deu a mesma que a sua. E o Antônio prefere a minha rima.' },
  ],
  chapuh: [
    { who: 'chapuh', say: 'Ô Franco, essa roda é minha. Vai fotografar outra coisa.' },
    { who: 'franco', say: 'Quem te ensinou a rimar fui eu, moleque. E quem alimenta o Antônio também.' },
  ],
};

/**
 * Outras duplas com falas próprias: `intro` no começo dos rounds (em ordem) e `win`
 * para quem vence. A chave é o par em ordem alfabética.
 */
export const PAIR_LINES = {
  'cica|majis': {
    intro: [[{ who: 'majis', str: 'SEU MICROFONE CONTRA A MINHA GUITARRA!' }, { who: 'cica', str: 'SOBE O VOLUME, QUE EU CANTO POR CIMA!' }],
      [{ who: 'cica', str: 'CUIDADO COM O EXTINTOR!' }, { who: 'majis', str: 'CUIDADO COM O AMPLIFICADOR!' }]],
    win: { cica: 'QUEM TEM VOZ NÃO PRECISA DE TOMADA!', majis: 'ESSE SOLO FOI PRA VOCÊ, CIÇA!' } },
  'dney|ryuchi': {
    intro: [[{ who: 'dney', str: 'LÂMINA CONTRA BALA? CORAGEM.' }, { who: 'ryuchi', str: 'SEIS BALAS. EU SEI CONTAR.' }],
      [{ who: 'ryuchi', str: 'RECARREGA. EU ESPERO.' }, { who: 'dney', str: 'JÁ RECARREGUEI.' }]],
    win: { dney: 'FALTOU CONTAR A SÉTIMA!', ryuchi: 'SILÊNCIO TAMBÉM É RIMA.' } },
  'mdep|trunks': {
    intro: [[{ who: 'mdep', str: 'BOTA NOVA. NÃO MORDE.' }, { who: 'trunks', str: 'COURO BOM É O QUE EU MAIS GOSTO.' }],
      [{ who: 'trunks', str: 'OS CACHORROS APOSTARAM EM MIM!' }, { who: 'mdep', str: 'ENTÃO VÃO FICAR SEM OSSO!' }]],
    win: { mdep: 'E A BOTA NEM SUJOU!', trunks: 'DEVOLVO A BOTA AMANHÃ!' } },
  'belga|trunks': {
    intro: [[{ who: 'belga', str: 'TRÊS SOCOS E UM VINIL.' }, { who: 'trunks', str: 'UMA MORDIDA E TCHAU.' }]],
    win: { belga: 'ESSE É O LADO B, PARCEIRO!', trunks: 'PULOU A FAIXA, BELGA!' } },
  'belga|ryuchi': {
    intro: [[{ who: 'ryuchi', str: 'SEU GRAVE É LENTO.' }, { who: 'belga', str: 'LENTO ATÉ ENCAIXAR.' }]],
    win: { belga: 'ENCAIXOU.', ryuchi: 'CORTEI A AGULHA.' } },
  'chapuh|mdep': {
    intro: [[{ who: 'chapuh', str: 'DEIXA EU PINTAR ESSA BOTA?' }, { who: 'mdep', str: 'ENCOSTA NELA E VOCÊ VOA!' }]],
    win: { chapuh: 'FICOU LINDA DE VERDE!', mdep: 'AVISEI DA BOTA!' } },
};

/** Roda de rima do rival secreto. {rival} e {hero} viram os nomes. */
export const SECRET_TALK = [
  { who: null, say: 'O capítulo está vencido. Mas a caixa de som não desliga, e alguém do próprio time abre a roda.' },
  { who: '$rival', say: 'Passou pelo chefe sem cair nenhuma vez? Então aguenta uma comigo, {hero}. Rima e punho.' },
  { who: '$hero', say: 'Na amizade, {rival}. Quem perder serve a próxima mesa.' },
  { who: null, say: 'RIVAL SECRETO. Vencer ou perder não muda o capítulo: ele já é seu.' },
];
