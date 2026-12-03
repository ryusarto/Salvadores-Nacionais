import { SYS } from '../data/system.js';
import { DJABO_FX_BOUNDS } from '../data/djabo-fx-bounds.js';
import { drawSpriteLayer, drawSpriteMapped } from './sprites.js';
import { drawFireColumn } from './boss-art.js';

const GY = SYS.GROUND_Y;
const phase = (t, duration) => Math.max(0, Math.min(11, Math.floor(t / Math.max(1, duration) * 12)));
const loop = (t, duration = 24) => phase(((t % duration) + duration) % duration, duration);

/** Stable strip crops, shared between emergence and destruction of the same wall. */
export function drawDjaboLayer(c, name, index, box) {
  const crop = DJABO_FX_BOUNDS[name === 'muralha-destruida' ? 'muralha-surge' : name];
  if (!crop) return false;
  if (!box.stretch) return drawSpriteLayer(c, 'djabo-fx', name, index, { ...box, crop });
  c.save(); c.translate(box.x, box.y); c.scale(box.face || 1, 1);
  const drawn = drawSpriteMapped(c, 'djabo-fx', name, index, crop,
    { x: -box.w / 2, y: box.anchor === 'bottom' ? -box.h : -box.h / 2, w: box.w, h: box.h });
  c.restore(); return drawn;
}

/** Only artwork dimensions; all collision, timing and ownership come from the simulation. */
export function djaboEntityArt(e, owner) {
  if (owner !== 'djabo') return null;
  const age = e.age || 0, face = e.dir || 1;
  const floor = { x: e.x, y: GY, w: e.w, h: e.h, anchor: 'bottom', stretch: true };
  if (e.kind === 'carimbo') return { name: 'carimbo-voo', index: loop(age), box: { x: e.x, y: GY - e.y - e.h / 2, w: e.w * 1.5, h: e.h * 1.5, face } };
  if (e.kind === 'mala') return { name: 'mala-no-chao', index: phase(age, 36), box: { ...floor, h: e.h + 8 } };
  if (e.kind === 'muralha') return { name: 'muralha-surge', index: phase(age, 24), box: floor };
  if (e.kind === 'fogo') return { name: Math.abs(e.vx) > 15 ? 'bola-de-fogo-turbo' : 'bola-de-fogo', index: loop(age), box: { x: e.x - face * 20, y: GY - e.y - e.h / 2, w: e.w * 1.8, h: e.h * 1.5, face } };
  if (e.kind === 'tridente') {
    const w = 640;
    return { name: 'tridente-voo', index: loop(age), box: { x: e.x - face * (w / 2 - e.w / 2), y: GY - e.y - e.h / 2, w, h: 224, face } };
  }
  if (e.kind === 'coluna') {
    const warning = e.delay > 0;
    return { name: warning ? 'coluna-aviso' : 'coluna-erupcao',
      index: warning ? phase(age, e.delay0 || 34) : Math.min(8, 4 + Math.floor(Math.max(0, age - (e.delay0 || 0)) / 2)),
      box: { ...floor, h: warning ? 150 : e.h } };
  }
  if (e.kind === 'chao-fogo') return { name: e.delay > 0 ? 'coluna-aviso' : 'chao-inferno',
    index: e.delay > 0 ? phase(age, e.delay0 || 20) : loop(Math.max(0, age - (e.delay0 || 20)), 36),
    box: { ...floor, h: e.delay > 0 ? 70 : e.h * 1.5 },
    // Never paint even a soft flame inside Inferno Nacional's actual safe gap.
    clip: { x: e.x - e.w / 2, y: GY - 250, w: e.w, h: 260 } };
  return null;
}

export function drawDjaboEntity(c, e, owner) {
  const a = djaboEntityArt(e, owner); if (!a) return false;
  c.save();
  if (a.clip) { c.beginPath(); c.rect(a.clip.x, a.clip.y, a.clip.w, a.clip.h); c.clip(); }
  const drawn = drawDjaboLayer(c, a.name, a.index, a.box);
  if (e.kind === 'coluna' && e.delay > 0 && e.delay <= 4) {
    drawDjaboLayer(c, 'coluna-erupcao', 4 - e.delay, { x: e.x, y: GY, w: e.w, h: e.h, anchor: 'bottom', stretch: true });
  }
  c.restore(); return drawn;
}

/** Events retain their original entity kind even if the caster has changed forms. */
export function djaboEventArt(e, st) {
  const actor = st.f[e.side]; if (actor?.ch.id !== 'djabo') return [];
  const face = actor.face || 1, impact = name => [{ name, x: e.x, y: GY - (e.y || 300), w: 240, h: 240, face, dur: 18 }];
  if (e.t === 'transform') return [{ name: 'transformacao-aura', x: actor.x, y: GY, w: 600, h: 760, anchor: 'bottom', back: true, dur: 100 }];
  if (e.t === 'super') return [{ name: 'aura-super', x: actor.x, y: GY - actor.y, w: 650, h: 740, anchor: 'bottom', back: true, dur: Math.max(24, Math.min(45, (st.freeze || 0) + 20)) }];
  if (e.t === 'barrierDown' && e.kind === 'muralha') return [{ name: 'muralha-destruida', x: e.x, y: GY, w: e.w ?? 110, h: e.h ?? 640, anchor: 'bottom', stretch: true, dur: 24 }];
  if (e.t === 'strike' && e.kind === 'coluna') return [{ name: 'coluna-erupcao', x: e.x, y: GY, w: e.w ?? 200, h: e.h ?? 760, anchor: 'bottom', stretch: true, entityId: e.entityId, dur: 22 }];
  if (e.t !== 'hit') return [];
  if (e.kind === 'carimbo') return impact('carimbo-impacto');
  if (['fogo', 'coluna', 'chao-fogo'].includes(e.kind)) return impact('fogo-impacto');
  if (e.kind === 'tridente' || (actor.ch.form === 2 && ['5H', 'jH'].includes(e.key))) return impact('tridente-impacto');
  return [];
}

export function drawDjaboParticle(c, p, st) {
  if (p.name === 'coluna-erupcao' && st?.ents.some(e => e.id === p.entityId && !e.dead)) return true;
  const index = p.name === 'coluna-erupcao' ? p.t < 10 ? Math.min(8, 4 + Math.floor(p.t / 2)) : Math.min(11, 9 + Math.floor((p.t - 10) / 4)) : phase(p.t, p.dur);
  const drawn = drawDjaboLayer(c, p.name, index, p);
  if (!drawn && p.name === 'coluna-erupcao') {
    c.save(); c.globalAlpha *= p.t < 10 ? 1 : Math.max(0, 1 - (p.t - 10) / 12);
    drawFireColumn(c, { x: p.x, w: p.w, h: p.h, delay: 0, age: p.t }, GY, p.t); c.restore();
    return true;
  }
  return drawn;
}

export function drawDjaboAttack(c, f) {
  if (f.ch.id !== 'djabo' || f.state !== 'attack' || !f.move) return false;
  const m = f.move, t = f.sf, first = m.hits[0]?.from ?? m.startup;
  const last = m.hits.at(-1)?.to ?? m.startup + m.active;
  if (f.ch.form === 1 && f.moveKey === '6S') {
    if (t >= first && t <= last + 6) return drawDjaboLayer(c, 'laco-estendido', phase(t - first, last - first + 7), { x: 390, y: -300, w: 660, h: 220, stretch: true });
    return true;
  }
  if (f.ch.form === 1 && f.moveKey === '4S') {
    if (t >= first && t <= last + 6) return drawDjaboLayer(c, 'sugada-vortice', phase(t - first, last - first + 7), { x: 155, y: -320, w: 320, h: 300, face: -1 });
    return true;
  }
  if (f.ch.form === 2 && f.moveKey === '4S') {
    if (f.y > 10 && f.vy < 0) return drawDjaboLayer(c, 'mergulho-trilha', loop(t, 24), { x: -60, y: -360, w: 460, h: 420 });
    return true;
  }
  return ['5S', '6S', '2S', 'SA1', 'SA3'].includes(f.moveKey);
}
