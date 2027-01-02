import { SYS } from '../data/system.js';

const LIGHTS = {
  rio: { rim: 'rgba(255,244,216,.35)', brightness: 1.015, veil: '20,26,66', depth: 0.34 },
  inferno: { rim: 'rgba(255,180,116,.7)', brightness: 1.08, veil: '20,2,6', depth: 0.22 },
  mansao: { rim: 'rgba(255,222,164,.48)', brightness: 1.025, veil: '18,14,30', depth: 0.26 },
  palco: { rim: 'rgba(170,195,255,.5)', brightness: 1.035, veil: '8,8,26', depth: 0.26 },
  banheiros: { rim: 'rgba(188,189,255,.4)', brightness: 1.025, veil: '14,12,30', depth: 0.28 },
  aeroporto: { rim: 'rgba(255,199,165,.4)', brightness: 1.02, veil: '24,14,40', depth: 0.28 },
  washington: { rim: 'rgba(255,242,203,.35)', brightness: 1.015, veil: '18,20,44', depth: 0.3 },
  belem: { rim: 'rgba(252,216,166,.35)', brightness: 1.015, veil: '30,16,58', depth: 0.34 },
};
export const arenaLighting = id => {
  const light = LIGHTS[id] || LIGHTS.belem;
  // A per-draw drop-shadow forces dense sprite atlases through an expensive
  // filtered surface in Chromium. Keep the arena exposure; ground shadows,
  // authored shading and the alternate-player halo are rendered separately.
  return { ...light, filter: `brightness(${light.brightness})` };
};

/**
 * Véu entre o cenário e os lutadores: escurece e esfria o fundo na faixa dos corpos,
 * deixa o céu e o chão mais livres. `contrast` é a opção de contorno destacado.
 */
export function drawArenaVeil(c, id, width, { contrast = false } = {}) {
  const light = LIGHTS[id] || LIGHTS.belem, depth = light.depth + (contrast ? .2 : 0);
  const veil = c.createLinearGradient(0, 0, 0, SYS.VIEW_H);
  for (const [at, part] of [[0, .45], [.3, .9], [.62, 1], [.82, .75], [1, .35]]) veil.addColorStop(at, `rgba(${light.veil},${(depth * part).toFixed(3)})`);
  c.fillStyle = veil; c.fillRect(0, 0, width, SYS.VIEW_H);
}

/** Cor do contorno: tinta escura na arte normal, amarelo e azul quando o jogador pede destaque. */
export const fighterOutline = (side, contrast) => contrast
  ? { color: side ? '#35b6ff' : '#ffd21f', width: 9 } : { color: '#0b0616', width: 5 };

export function fighterShadow(f, presentation) {
  if (f.ghost) return null;
  const altitude = Math.max(0, presentation?.y ?? f.y);
  const height = Math.min(1, altitude / 600);
  const down = ['knockdown', 'ko'].includes(f.state) && altitude === 0;
  return { x: presentation?.x ?? f.x, y: SYS.GROUND_Y + 6,
    rx: down ? 178 : 104 - height * 25,
    ry: down ? 16 : 15 + height * 5, alpha: .36 * (1 - height * .76), softness: .46 + height * .36 };
}

export function drawFighterShadow(c, f, presentation) {
  const s = fighterShadow(f, presentation); if (!s) return;
  c.save(); c.translate(s.x, s.y); c.scale(s.rx, s.ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(10,5,15,${s.alpha})`);
  g.addColorStop(s.softness, `rgba(10,5,15,${s.alpha * .65})`);
  g.addColorStop(1, 'rgba(10,5,15,0)'); c.fillStyle = g;
  c.beginPath(); c.arc(0, 0, 1, 0, Math.PI * 2); c.fill(); c.restore();
}

/** Painted poses already contain anticipation/landing; preserve their proportions. */
export function bodyCompression(_f) {
  return { x: 1, y: 1 };
}
