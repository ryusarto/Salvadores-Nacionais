import { EMPTY_INPUT } from '../core/input.js';
import { createInputQueue, logicalInput, captureInput, sampleInput, resetInputQueue } from './combat-input-queue.js';

const keyboardState = d => logicalInput(k => !!(d.held[k] || d.touch?.[k]));
const keyboardState2 = d => logicalInput(k => !!d.held2?.[k]);
export function captureCombatInput(d) {
  captureInput(d.combatKeyboard ||= createInputQueue(), keyboardState(d));
  if (d.split) captureInput(d.combatKeyboard2 ||= createInputQueue(), keyboardState2(d));
}
export function clearCombatInput(d) {
  resetInputQueue(d.combatKeyboard ||= createInputQueue(), keyboardState(d));
  if (d.combatKeyboard2) resetInputQueue(d.combatKeyboard2, keyboardState2(d));
  for (const p of Object.values(d.pads)) resetInputQueue(p.combat ||= createInputQueue(), logicalInput(k => !!p.now[k]));
}

/**
 * Teclado e controle. Converte os dispositivos nos botões lógicos do jogo.
 * Teclado: WASD/setas movem · J leve · K médio · L forte · I especial ·
 * U ginga · O agarrão · P super · Enter confirma/pausa · Esc volta.
 *
 * Controle (mapeamento padrão do navegador; DualSense/PS5, DualShock, Xbox):
 * □ leve · △ médio · ○ forte · ✕ especial · R1/L2 defesa (ginga) · L1 agarrão ·
 * R2 super · direcional ou analógico esquerdo movem · Options pausa · Create volta.
 * Nos menus: ✕ confirma, ○ volta.
 */
const KEYMAP = {
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  KeyW: 'up', ArrowUp: 'up', Space: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyJ: 'L', KeyK: 'M', KeyL: 'H', KeyI: 'S', KeyU: 'G', ShiftLeft: 'G', KeyO: 'T', KeyP: 'X',
  Enter: 'start', Escape: 'back', F1: 'boxes', F2: 'dummy', F3: 'level',
};
export const DEFAULT_PAD = { 2: 'L', 3: 'M', 1: 'H', 0: 'S', 5: 'G', 6: 'G', 4: 'T', 7: 'X', 9: 'start', 8: 'back', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const PAD_STORE = 'sn-controle', KEY_STORE = 'sn-teclado';
/** Dois jogadores no mesmo teclado: cada mão de cada um cai num lado. */
const SPLIT = {
  KeyA: [0, 'left'], KeyD: [0, 'right'], KeyW: [0, 'up'], KeyS: [0, 'down'],
  KeyF: [0, 'L'], KeyG: [0, 'M'], KeyH: [0, 'H'], KeyR: [0, 'S'], KeyT: [0, 'G'], KeyY: [0, 'T'], KeyV: [0, 'X'],
  ArrowLeft: [1, 'left'], ArrowRight: [1, 'right'], ArrowUp: [1, 'up'], ArrowDown: [1, 'down'],
  KeyJ: [1, 'L'], KeyK: [1, 'M'], KeyL: [1, 'H'], KeyI: [1, 'S'], KeyU: [1, 'G'], KeyO: [1, 'T'], KeyP: [1, 'X'],
  Numpad1: [1, 'L'], Numpad2: [1, 'M'], Numpad3: [1, 'H'], Numpad5: [1, 'S'], Numpad4: [1, 'G'], Numpad6: [1, 'T'], Numpad0: [1, 'X'],
  Enter: [1, 'start'], Escape: [0, 'back'],
};
const ATTACKS = ['L', 'M', 'H', 'S', 'G', 'T', 'X'];
const FIXED = Object.entries(KEYMAP).filter(([, a]) => !ATTACKS.includes(a)).map(([code]) => code);
const defaultKeys = () => ({ ...KEYMAP });
const loadKeys = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY_STORE) || 'null');
    if (!saved || typeof saved !== 'object') return defaultKeys();
    const map = Object.fromEntries(Object.entries(KEYMAP).filter(([, a]) => !ATTACKS.includes(a)));
    for (const a of ATTACKS) { const code = saved[a]; if (typeof code !== 'string' || FIXED.includes(code) || map[code]) return defaultKeys(); map[code] = a; }
    return map;
  } catch { return defaultKeys(); }
};
/** Rótulo curto de uma tecla física. */
export const keyName = code => code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'NUM ')
  .replace(/^(Shift|Control|Alt)(Left|Right)$/, (_, k, s) => `${k === 'Control' ? 'CTRL' : k.toUpperCase()} ${s === 'Left' ? 'ESQ' : 'DIR'}`).toUpperCase().slice(0, 12);

/** Troca a tecla de um golpe. Se a tecla já era de outro golpe, os dois trocam. */
export function remapKey(d, action, code) {
  if (!ATTACKS.includes(action) || FIXED.includes(code)) return false;
  const mine = Object.keys(d.keyMap).find(c => d.keyMap[c] === action), other = d.keyMap[code];
  for (const c of Object.keys(d.keyMap)) if (d.keyMap[c] === action) delete d.keyMap[c];
  if (other && other !== action) { for (const c of Object.keys(d.keyMap)) if (d.keyMap[c] === other) delete d.keyMap[c]; d.keyMap[mine] = other; }
  d.keyMap[code] = action;
  const saved = Object.fromEntries(ATTACKS.map(a => [a, Object.keys(d.keyMap).find(c => d.keyMap[c] === a)]));
  try { localStorage.setItem(KEY_STORE, JSON.stringify(saved)); } catch { /* vale só nesta sessão */ }
  return true;
}
export function resetKeys(d) {
  d.keyMap = defaultKeys();
  try { localStorage.removeItem(KEY_STORE); } catch { /* nada a apagar */ }
}

/** Liga ou desliga o teclado dividido entre 1P ('kb') e 2P ('kb2'). */
export function setKeyboardSplit(d, on) {
  if (!!d.split === !!on) return;
  d.split = !!on; d.held = {}; d.held2 = {}; d.kbPressed = {}; d.kbPressed2 = {};
  clearCombatInput(d);
}
/** Nome de cada botão do controle no padrão PlayStation (índices do mapeamento padrão). */
export const PS_NAMES = { 0: '✕', 1: '○', 2: '□', 3: '△', 4: 'L1', 5: 'R1', 6: 'L2', 7: 'R2', 8: 'Create', 9: 'Options', 10: 'L3', 11: 'R3', 12: '↑', 13: '↓', 14: '←', 15: '→', 16: 'PS', 17: 'Touchpad' };
const loadPad = () => {
  try {
    const m = JSON.parse(localStorage.getItem(PAD_STORE) || 'null');
    return m && typeof m === 'object' ? m : { ...DEFAULT_PAD };
  } catch {
    return { ...DEFAULT_PAD };
  }
};

/** Troca o botão do controle de uma ação e salva no navegador. */
export function remapPad(d, action, button) {
  for (const [b, a] of Object.entries(d.padMap)) if (a === action && !['up', 'down', 'left', 'right'].includes(a)) delete d.padMap[b];
  d.padMap[button] = action;
  try {
    localStorage.setItem(PAD_STORE, JSON.stringify(d.padMap));
  } catch { /* sem armazenamento: vale só nesta sessão */ }
}

/** Volta o controle ao mapeamento padrão. */
export function resetPad(d) {
  d.padMap = { ...DEFAULT_PAD };
  try {
    localStorage.removeItem(PAD_STORE);
  } catch { /* nada a apagar */ }
}

/** Vibração do controle (DualSense e outros que aceitam). */
export function rumble(d, strong = 0.6, weak = 0.4, ms = 90) {
  const p = d.gamepad;
  try {
    p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak });
  } catch { /* controle sem vibração */ }
}

export function createDevices(target = window) {
  const d = { held: {}, held2: {}, split: false, keyMap: loadKeys(), lastKey: null, kbPressed2: {}, pressed: {}, padPrev: {}, padMap: loadPad(), padName: null, rawPrev: [], lastRaw: null, notice: null, kind: 'teclado', kbPressed: {}, pads: {} };
  target.addEventListener('keydown', (e) => {
    if (!e.repeat) d.lastKey = e.code;
    const [player, k] = d.split ? SPLIT[e.code] || [] : [0, d.keyMap[e.code]];
    if (!k) return;
    d.kind = 'teclado';
    e.preventDefault();
    const held = player ? d.held2 : d.held;
    if (!held[k]) {
      d.pressed[k] = true;
      (player ? d.kbPressed2 : d.kbPressed)[k] = true;
    }
    held[k] = true;
    captureCombatInput(d);
  });
  target.addEventListener('keyup', (e) => {
    const [player, k] = d.split ? SPLIT[e.code] || [] : [0, d.keyMap[e.code]];
    if (k) { (player ? d.held2 : d.held)[k] = false; captureCombatInput(d); }
  });
  target.addEventListener('blur', () => { d.held = {}; d.held2 = {}; d.touch = {}; clearCombatInput(d); });
  // Events preserve a disconnect/reconnect that happens between two polls,
  // including two physical controllers reporting the same model id.
  target.addEventListener('gamepaddisconnected', ({ gamepad }) => {
    const previous = d.pads[gamepad.index];
    if (!previous) return;
    (d.lostPads ||= []).push({ index: gamepad.index, id: previous.id });
    delete d.pads[gamepad.index];
  });
  return d;
}

/**
 * Lê todos os controles conectados. Cada controle tem seu próprio estado em
 * `d.pads[índice]` (usado no versus de dois jogadores); a soma de todos vai
 * para `d.pad`, que serve os menus e o jogo de um jogador.
 * Chame uma vez por quadro de tela.
 */
export function pollPad(d) {
  d.padPolled = true;
  const list = typeof navigator !== 'undefined' && navigator.getGamepads ? [...navigator.getGamepads()].filter((x) => x && x.connected) : [];
  const first = list[0] || null;
  const name = first ? first.id : null;
  const seen = new Set(), replaced = new Set();
  for (const p of list) {
    const previous = d.pads[p.index];
    if (previous && previous.id !== p.id) {
      (d.lostPads ||= []).push({ index: p.index, id: previous.id });
      delete d.pads[p.index];
      replaced.add(p.index);
    }
    (d.padIdentities ||= {})[p.index] = p.id;
    seen.add(p.index);
    if (!d.pads[p.index]) {
      d.pads[p.index] = { id: p.id, now: {}, prev: {}, pressed: {}, raw: [] };
      d.notice = { text: `CONTROLE ${p.index + 1} CONECTADO: ${padLabel(p.id)}`, t: 240 };
    }
  }
  for (const idx of Object.keys(d.pads)) {
    if (!seen.has(+idx)) {
      (d.lostPads ||= []).push({ index: +idx, id: d.pads[idx].id });
      delete d.pads[idx];
      d.notice = { text: `CONTROLE ${+idx + 1} DESCONECTADO`, t: 180 };
    }
  }
  d.padName = name;
  d.gamepad = first;
  d.gamepads = list;
  const union = {}, menuUnion = {};
  for (const p of list) {
    const s = d.pads[p.index];
    const now = {};
    const raw = p.buttons.map((b) => b.pressed || b.value > 0.5);
    raw.forEach((on, i) => {
      if (on && !s.raw[i] && !replaced.has(p.index)) {
        d.lastRaw = i;
        d.kind = 'controle';
        if (i === 0) {
          d.pressed.ok = true;
          s.pressed.ok = true;
        }
        if (i === 1) {
          d.pressed.cancel = true;
          s.pressed.cancel = true;
        }
      }
      const act = d.padMap[i];
      if (on && act) now[act] = true;
    });
    s.raw = raw;
    if (p.axes[0] < -0.45) now.left = true;
    if (p.axes[0] > 0.45) now.right = true;
    if (p.axes[1] < -0.55) now.up = true;
    if (p.axes[1] > 0.55) now.down = true;
    for (const k of Object.keys(now)) {
      if (!s.prev[k] && !replaced.has(p.index)) s.pressed[k] = true;
      union[k] = true;
      if (!replaced.has(p.index)) menuUnion[k] = true;
    }
    s.now = now;
    s.prev = now;
    const input = logicalInput(k => !!now[k]);
    if (replaced.has(p.index)) resetInputQueue(s.combat ||= createInputQueue(), input);
    else captureInput(s.combat ||= createInputQueue(), input);
  }
  for (const k of Object.keys(menuUnion)) if (!d.padPrev[k]) d.pressed[k] = true;
  d.pad = union;
  d.padPrev = union;
}

/**
 * Fontes de entrada para o versus: 'kb' (teclado) ou o índice de um controle.
 */
export function readInputFrom(d, src) {
  if (src == null) return { ...EMPTY_INPUT };
  if (src === 'kb') return sampleInput(d.combatKeyboard ||= createInputQueue(), keyboardState(d));
  if (src === 'kb2') return sampleInput(d.combatKeyboard2 ||= createInputQueue(), keyboardState2(d));
  const pad = d.pads[src];
  return pad ? sampleInput(pad.combat ||= createInputQueue(), logicalInput(k => !!pad.now[k])) : { ...EMPTY_INPUT };
}

/** Apertos novos de uma fonte (teclado ou um controle), para menus por jogador. Limpa a lista. */
export function takePressedFrom(d, src) {
  if (src === 'kb') {
    const p = d.kbPressed;
    d.kbPressed = {};
    return p;
  }
  if (src === 'kb2') {
    const p = d.kbPressed2;
    d.kbPressed2 = {};
    return p;
  }
  const s = d.pads[src];
  if (!s) return {};
  const p = s.pressed;
  s.pressed = {};
  return p;
}

/** Limpa os apertos guardados de todas as fontes (ao trocar de tela). */
export function clearPressed(d) {
  d.kbPressed = {};
  d.kbPressed2 = {};
  for (const s of Object.values(d.pads)) s.pressed = {};
}

/** Vibração de um controle específico. */
export function rumbleOn(d, src, strong, weak, ms) {
  const p = (d.gamepads || []).find((g) => g.index === src);
  try {
    p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak });
  } catch { /* controle sem vibração */ }
}

/** Nome curto do controle a partir do identificador do navegador. */
export function padLabel(id) {
  if (/dualsense|0ce6|0df2/i.test(id)) return 'DUALSENSE (PS5)';
  if (/dualshock|054c/i.test(id)) return 'DUALSHOCK (PS4)';
  if (/xbox|xinput|045e/i.test(id)) return 'XBOX';
  if (/switch|057e/i.test(id)) return 'SWITCH';
  return id.replace(/\(.*?\)/g, '').trim().slice(0, 28).toUpperCase() || 'CONTROLE';
}

/** Rótulos dos botões do jogo no dispositivo em uso (para listas de golpes e combos). */
export function glyphs(d) {
  if (d.kind === 'controle' && d.padName) {
    const g = {};
    for (const [b, a] of Object.entries(d.padMap)) if (!g[a]) g[a] = PS_NAMES[b] || `B${b}`;
    return g;
  }
  const g = { start: 'ENTER', back: 'ESC' };
  for (const [code, a] of Object.entries(d.keyMap || KEYMAP)) if (ATTACKS.includes(a) && !g[a]) g[a] = keyName(code);
  return g;
}

const on = (d, k) => !!(d.held[k] || d.pad?.[k] || d.touch?.[k]);

/** Entrada do jogador para a simulação. */
export function readInput(d) {
  const inputs = [readInputFrom(d, 'kb'), ...Object.keys(d.pads).map(i => readInputFrom(d, +i))];
  const out = { ...EMPTY_INPUT };
  for (const k of ['L','M','H','S','G','T','X']) out[k] = +inputs.some(i => i[k]);
  out.x = +inputs.some(i => i.x > 0) - +inputs.some(i => i.x < 0);
  out.y = +inputs.some(i => i.y > 0) - +inputs.some(i => i.y < 0);
  return out;
}

/** Apertos novos desde a última leitura (para menus). Limpa a lista. */
export function takePressed(d) {
  const p = d.pressed;
  d.pressed = {};
  return p;
}
