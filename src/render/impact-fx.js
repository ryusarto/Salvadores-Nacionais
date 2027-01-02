import { burst, text } from './draw.js';
import { pixelPortrait } from './retro-ui.js';
import { faceFlip } from '../ui/retro-screens.js';
import { portraitId } from './portrait-framing.js';

/** Cor e forma do impacto de cada lutador. `points` muda o desenho da estrela. */
const STYLE = {
  franco: { color: '#f2c318', edge: '#e2483d', points: 9, mark: 'paint' },
  belga: { color: '#ffb13d', edge: '#7a2cff', points: 12, mark: 'ring' },
  majis: { color: '#c77bff', edge: '#4b1b9c', points: 7, mark: 'wave' },
  trunks: { color: '#ffe9a8', edge: '#ff4b2e', points: 6, mark: 'claw' },
  ryuchi: { color: '#d9f4ff', edge: '#2b8cff', points: 4, mark: 'slash' },
  mdep: { color: '#ffd24a', edge: '#ff6a00', points: 10, mark: 'dust' },
  chapuh: { color: '#7dff8a', edge: '#109a52', points: 8, mark: 'paint' },
  dney: { color: '#fff1a0', edge: '#ff8a1e', points: 5, mark: 'ring' },
  cica: { color: '#ff9fc4', edge: '#d21f5b', points: 8, mark: 'petal' },
};
const BOSS = { color: '#ffd0a0', edge: '#c81e2b', points: 8, mark: 'ring' };
/** Raio, duração e quantidade de riscos por força: o Forte tem que parecer forte. */
const STRENGTH = {
  L: { r: 36, dur: 10, marks: 3, ring: false }, M: { r: 60, dur: 13, marks: 5, ring: false },
  H: { r: 84, dur: 18, marks: 9, ring: true }, S: { r: 76, dur: 18, marks: 8, ring: true },
  X: { r: 124, dur: 22, marks: 12, ring: true },
};
export const heroStyle = id => STYLE[id] || BOSS;
export function impactStyle(id, event) {
  const level = STRENGTH[event.super ? 'X' : event.power] || STRENGTH.M;
  return { ...heroStyle(id), ...level, ...(event.ctr ? { r: level.r * 1.25 } : {}) };
}

export function drawImpact(c, p, t) {
  const grow = .55 + (1 - (1 - t) ** 3) * .65;
  burst(c, p.x, p.y, p.r * grow * 1.25, p.points, p.edge, .42, p.rot);
  burst(c, p.x, p.y, p.r * grow * .95, p.points, p.color, .46, p.rot + .2);
  if (t < .45) burst(c, p.x, p.y, p.r * .6 * (1 - t), p.points, '#fff', .5, p.rot);
  if (p.ring) {
    c.strokeStyle = p.color; c.lineWidth = 8 * (1 - t) + 1;
    c.beginPath(); c.arc(p.x, p.y, p.r * (.7 + t * 1.1), 0, Math.PI * 2); c.stroke();
  }
  c.fillStyle = p.color; c.strokeStyle = p.color; c.lineCap = 'round';
  for (let i = 0; i < p.marks; i++) {
    const a = p.rot + i * 6.283 / p.marks + (i % 2) * .25, d = p.r * (.8 + t * (1.1 + (i % 3) * .25));
    const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d, s = p.r * .16 * (1 - t) + 3;
    c.beginPath();
    if (p.mark === 'paint' || p.mark === 'dust') { c.fillStyle = i % 2 ? p.color : p.edge; c.arc(x, y + t * t * 50, s, 0, 7); c.fill(); }
    else if (p.mark === 'petal') { c.fillStyle = i % 2 ? p.color : p.edge; c.ellipse(x, y + t * t * 40, s * 1.5, s * .7, a + t * 4, 0, 7); c.fill(); }
    else if (p.mark === 'wave') { c.lineWidth = s; c.arc(p.x, p.y, d, a - .2, a + .2); c.stroke(); }
    else if (p.mark === 'claw') { if (i > 2) break; c.lineWidth = s * 1.3; const o = (i - 1) * p.r * .5; c.moveTo(p.x - p.r * .8 + o, p.y - p.r * .9); c.lineTo(p.x + p.r * (.8 * t) + o, p.y + p.r * .9 * Math.min(1, t * 2)); c.stroke(); }
    else if (p.mark === 'slash') { if (i) break; c.lineWidth = s * 1.6; c.moveTo(p.x - p.r * 1.7, p.y + p.r * .7); c.lineTo(p.x + p.r * 1.7, p.y - p.r * .7); c.stroke(); }
    else { c.lineWidth = s * .8; c.moveTo(x, y); c.lineTo(p.x + Math.cos(a) * d * 1.35, p.y + Math.sin(a) * d * 1.35); c.stroke(); }
  }
}

/**
 * Entrada do Super de três barras: o retrato do lutador atravessa a tela numa faixa
 * da cor dele enquanto a luta está congelada. `still` tira os riscos em movimento.
 */
export function drawSuperEntrance(c, b, W, H, still = false) {
  const style = heroStyle(b.ch.id), dir = b.side === 0 ? 1 : -1;
  const enter = Math.min(1, b.t / 9), leave = Math.max(0, (b.t - b.freeze + 2) / 14);
  if (leave >= 1) return;
  const ease = 1 - (1 - enter) ** 3, half = 250 * ease * (1 - leave), mid = H * .47;
  c.save();
  c.globalAlpha = 1;
  c.beginPath(); c.moveTo(0, mid - half + 50); c.lineTo(W, mid - half - 50); c.lineTo(W, mid + half - 50); c.lineTo(0, mid + half + 50); c.closePath();
  c.save(); c.clip();
  const back = c.createLinearGradient(0, 0, W, 0);
  back.addColorStop(dir > 0 ? 0 : 1, style.edge); back.addColorStop(dir > 0 ? 1 : 0, '#0b0616');
  c.fillStyle = back; c.fillRect(0, 0, W, H);
  c.fillStyle = style.color;
  for (let i = 0; i < 22; i++) {
    const w = 180 + (i * 137) % 420, span = W + w, move = still ? 0 : b.t * (38 + (i * 11) % 30);
    const x = ((i * 311 + move) % span + span) % span - w, y = mid - 290 + (i * 83) % 580;
    c.globalAlpha = .16 + (i % 4) * .08; c.fillRect(dir > 0 ? W - x - w : x, y, w, 4 + (i % 3) * 4);
  }
  c.globalAlpha = 1;
  const size = 620, slide = (1 - ease) * 700 + (still ? 0 : -b.t * 1.2);
  const center = W * (dir > 0 ? .25 : .75) - dir * slide;
  pixelPortrait(c, portraitId(b.ch), center - size / 2, mid - 270, size, size * 4 / 3, faceFlip(b.ch.id, dir));
  c.restore();
  c.strokeStyle = '#fff'; c.lineWidth = 8;
  for (const edge of [-1, 1]) { c.beginPath(); c.moveTo(0, mid + edge * half + 50); c.lineTo(W, mid + edge * half - 50); c.stroke(); }
  if (b.t > 7 && leave < .5) {
    const words = b.name.toUpperCase(), fit = Math.min(112, W * .5 / (words.length * .46));
    const pop = 1 + Math.max(0, 1 - (b.t - 7) / 7) * .8;
    c.translate(W * (dir > 0 ? .69 : .31), mid + 10); c.rotate(-.05);
    text(c, (b.ch.shortName || b.ch.name).toUpperCase(), 0, -fit * .95, 44, style.color);
    text(c, words, 0, 0, fit * pop, '#fff');
  }
  c.restore();
}
