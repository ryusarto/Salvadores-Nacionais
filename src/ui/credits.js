import { RETRO as R, ptext, pixelBox, navyBackground } from '../render/retro-ui.js';
import { HEROES } from '../data/characters/index.js';

/** Músicas do jogo com quem canta, na ordem do elenco. */
export function creditTracks(library = globalThis.__SOUNDTRACK || {}) {
  const order = HEROES.map(h => h.id);
  return Object.values(library).filter(t => t.title)
    .sort((a, b) => order.indexOf(a.hero) - order.indexOf(b.hero))
    .map(t => ({ title: t.title, artist: t.artist || HEROES.find(h => h.id === t.hero)?.name || '' }));
}
export const CREDIT_LINES = [
  'PROJETO SALVADORES NACIONAIS • BELÉM, PARÁ',
  'MÚSICAS USADAS COM AUTORIZAÇÃO DOS ARTISTAS',
];

export function drawCredits(c, keys) {
  navyBackground(c);
  ptext(c, 'CRÉDITOS', 960, 78, 9, 'gold');
  const tracks = creditTracks(), rows = Math.ceil(tracks.length / 2);
  tracks.forEach((track, i) => {
    const x = 60 + Math.floor(i / rows) * 910, y = 205 + (i % rows) * 108;
    pixelBox(c, x, y, 890, 94, '#000428', '#5878ff', 4);
    ptext(c, track.title.toUpperCase(), x + 28, y + 32, 4, 'creamOut', 'left', 834);
    ptext(c, track.artist.toUpperCase(), x + 28, y + 68, 3, 'cyan', 'left', 834);
  });
  ptext(c, 'TRILHA SONORA', 960, 165, 5, 'cyan');
  CREDIT_LINES.forEach((line, i) => ptext(c, line, 960, 905 + i * 44, 4, i ? 'silver' : 'gold', 'center', 1800));
  ptext(c, `${keys.pad ? '○' : 'ESC'} VOLTAR`, 960, 1030, 4, 'blue');
}

const SHOW = 260;
/** Nome da música e do artista no começo da luta e a cada troca de faixa. */
export function createNowPlaying() {
  let id = null, t = SHOW;
  return {
    reset() { id = null; t = SHOW; },
    tick(status) {
      if (status.playing && status.title && status.track !== id) { id = status.track; t = 0; }
      else if (t < SHOW) t++;
    },
    draw(c, status, { x = 40, y = 205, scale = 1 } = {}) {
      if (t >= SHOW || !status.title) return;
      const enter = Math.min(1, t / 18, (SHOW - t) / 18), w = 560;
      c.save(); c.globalAlpha = enter; c.translate(x - (1 - enter) * 80, y); c.scale(scale, scale);
      c.fillStyle = 'rgba(0,4,40,.8)'; c.fillRect(0, 0, w, 84);
      c.fillStyle = R.yellow; c.fillRect(0, 0, 8, 84);
      ptext(c, status.title.toUpperCase(), 30, 28, 4, 'creamOut', 'left', w - 50);
      ptext(c, (status.artist || '').toUpperCase(), 30, 62, 3, 'gold', 'left', w - 50);
      c.restore();
    },
  };
}
