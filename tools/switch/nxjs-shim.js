// Nintendo Switch (nx.js) direct 720p native-screen shim for Salvadores Nacionais
const BASE_URL = 'sdmc:/switch/salvadores-nacionais/';
globalThis.__SWITCH_MODE = true;

// Prevent Web Worker / Skia GPU cross-thread Data Abort (2168-0002) in nx.js
try { globalThis.Worker = undefined; } catch {}

const screenCanvas = globalThis.screen;
const screenCtx = screenCanvas.getContext('2d');
screenCtx.imageSmoothingEnabled = true;
screenCtx.imageSmoothingQuality = 'low';

// Usa o proprio screenCanvas 1280x720 do Switch (ZERO OffscreenCanvas 1080p, 2.25x mais leve)
screenCanvas.id = 'game';
screenCanvas.style = {};
screenCanvas.className = '';
screenCanvas.dataset = {};
screenCanvas.setAttribute = () => {};
screenCanvas.getAttribute = () => null;
screenCanvas.addEventListener = () => {};
screenCanvas.removeEventListener = () => {};
screenCanvas.getBoundingClientRect = () => ({
  left: 0, top: 0,
  width: screenCanvas.width || 1280,
  height: screenCanvas.height || 720,
  right: screenCanvas.width || 1280,
  bottom: screenCanvas.height || 720,
  x: 0, y: 0,
});

globalThis.__setSwitchLoadText = (sub) => {
  try {
    const sw = screenCanvas.width || 1280;
    const sh = screenCanvas.height || 720;
    screenCtx.setTransform(1, 0, 0, 1, 0, 0);
    screenCtx.fillStyle = '#0b0e17';
    screenCtx.fillRect(0, 0, sw, sh);
    screenCtx.fillStyle = '#f5c518';
    screenCtx.font = 'bold 42px sans-serif';
    screenCtx.textAlign = 'center';
    screenCtx.fillText('SALVADORES NACIONAIS v1.2', sw / 2, sh / 2 - 24);
    screenCtx.fillStyle = '#cbd5e1';
    screenCtx.font = '22px sans-serif';
    screenCtx.fillText(String(sub || 'Carregando...'), sw / 2, sh / 2 + 28);
    screenCtx.textAlign = 'left';
  } catch {}
};

globalThis.__showSwitchError = (err) => {
  const msg = String(err?.stack || err) + '\n';
  console.error('[SN-Switch] Error:', msg);
  try {
    Switch.writeFileSync('sdmc:/switch/salvadores-nacionais/error.log', new TextEncoder().encode(msg));
  } catch {}
  try {
    const sw = screenCanvas.width || 1280;
    const sh = screenCanvas.height || 720;
    screenCtx.setTransform(1, 0, 0, 1, 0, 0);
    screenCtx.fillStyle = '#1a0b0e';
    screenCtx.fillRect(0, 0, sw, sh);
    screenCtx.fillStyle = '#f87171';
    screenCtx.font = 'bold 26px sans-serif';
    screenCtx.fillText('Erro em Salvadores Nacionais:', 40, 70);
    screenCtx.fillStyle = '#f1f5f9';
    screenCtx.font = '17px monospace';
    msg.split('\n').slice(0, 16).forEach((line, i) => screenCtx.fillText(line.slice(0, 96), 40, 118 + i * 26));
  } catch {}
};

globalThis.__setSwitchLoadText('v1.2 — Inicializando motor 720p...');

try {
  Object.defineProperty(screenCanvas, 'orientation', {
    configurable: true,
    value: { type: 'landscape-primary', angle: 0, addEventListener() {}, removeEventListener() {} },
  });
} catch {}

// Native nx.js requestAnimationFrame + timestamp seguro
const nativeRAF = globalThis.requestAnimationFrame.bind(globalThis);
let rafLastNow = performance.now();
globalThis.requestAnimationFrame = (cb) => nativeRAF(() => {
  const now = Math.max(performance.now(), rafLastNow + 16.666);
  rafLastNow = now;
  try {
    cb(now);
  } catch (err) {
    globalThis.__showSwitchError(err);
  }
});

// Minimal DOM stubs
function makeClassList() {
  const set = new Set();
  return {
    add: (...cls) => cls.forEach((c) => set.add(c)),
    remove: (...cls) => cls.forEach((c) => set.delete(c)),
    contains: (c) => set.has(c),
    toggle: (c, force) => {
      const on = force !== undefined ? !!force : !set.has(c);
      if (on) set.add(c); else set.delete(c);
      return on;
    },
  };
}

function makeStyle() {
  const map = new Map();
  return new Proxy({
    setProperty: (k, v) => map.set(k, String(v)),
    getPropertyValue: (k) => map.get(k) || '',
    removeProperty: (k) => map.delete(k),
  }, {
    set(target, prop, val) { target[prop] = val; return true; },
  });
}

const byId = new Map([['game', screenCanvas]]);

class FakeElement {
  constructor(tag = 'div') {
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.classList = makeClassList();
    this.style = makeStyle();
    this.dataset = {};
    this.attributes = new Map();
    this.hidden = false;
    this.disabled = false;
    this.textContent = '';
    this.innerHTML = '';
    this.className = '';
    this._id = '';
  }
  get id() { return this._id; }
  set id(v) {
    if (this._id) byId.delete(this._id);
    this._id = v;
    if (v) byId.set(v, this);
  }
  setAttribute(k, v) {
    this.attributes.set(k, String(v));
    if (k === 'id') this.id = String(v);
  }
  getAttribute(k) { return this.attributes.get(k) ?? null; }
  removeAttribute(k) { this.attributes.delete(k); }
  append(...nodes) { this.children.push(...nodes); }
  prepend(...nodes) { this.children.unshift(...nodes); }
  appendChild(node) { this.children.push(node); return node; }
  replaceChildren(...nodes) { this.children = [...nodes]; }
  remove() {}
  focus() {}
  blur() {}
  showModal() {}
  close() {}
  addEventListener() {}
  removeEventListener() {}
  querySelector() { return new FakeElement('div'); }
  querySelectorAll() { return []; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 }; }
}

const docEl = new FakeElement('html');
const bodyEl = new FakeElement('body');

globalThis.document = {
  baseURI: BASE_URL,
  documentElement: docEl,
  body: bodyEl,
  head: new FakeElement('head'),
  hidden: false,
  visibilityState: 'visible',
  fullscreenEnabled: false,
  fullscreenElement: null,
  activeElement: null,
  fonts: globalThis.fonts || { add() {}, ready: Promise.resolve() },
  getElementById: (id) => byId.get(id) || null,
  querySelector: () => null,
  querySelectorAll: () => [],
  createElement: (tag) => {
    const t = String(tag).toLowerCase();
    if (t === 'canvas') {
      const c = new OffscreenCanvas(300, 150);
      c.style = makeStyle();
      c.classList = makeClassList();
      c.dataset = {};
      c.className = '';
      c.setAttribute = () => {};
      c.getAttribute = () => null;
      c.addEventListener = () => {};
      c.removeEventListener = () => {};
      return c;
    }
    if (t === 'img') return new globalThis.Image();
    return new FakeElement(t);
  },
  addEventListener: () => {},
  removeEventListener: () => {},
};

globalThis.window = globalThis;
globalThis.innerWidth = screenCanvas.width || 1280;
globalThis.innerHeight = screenCanvas.height || 720;
globalThis.devicePixelRatio = 1;
globalThis.location = {
  href: BASE_URL + 'index.html',
  origin: 'sdmc:',
  pathname: '/switch/salvadores-nacionais/index.html',
  search: '',
  hash: '',
};
globalThis.matchMedia = () => ({
  matches: false,
  media: '',
  addEventListener() {},
  removeEventListener() {},
  addListener() {},
  removeListener() {},
});
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '0px' });
if (typeof globalThis.addEventListener !== 'function') {
  globalThis.addEventListener = () => {};
  globalThis.removeEventListener = () => {};
} else {
  try {
    globalThis.addEventListener('error', (e) => globalThis.__showSwitchError?.(e?.error || e?.message || e));
    globalThis.addEventListener('unhandledrejection', (e) => globalThis.__showSwitchError?.(e?.reason || e));
  } catch {}
}

function resolveLocalUrl(val) {
  if (typeof val !== 'string' || !val) return val;
  if (/^(sdmc:|romfs:|file:|data:|blob:|https?:)/i.test(val)) return val;
  return BASE_URL + val.replace(/^\.?\//, '');
}

const OrigFetch = globalThis.fetch ? globalThis.fetch.bind(globalThis) : null;
globalThis.fetch = async (input, init) => {
  const rawUrl = typeof input === 'string' ? input : (input && input.url ? input.url : '');
  const resolved = resolveLocalUrl(rawUrl);
  if (resolved && resolved.startsWith('sdmc:/') && typeof Switch !== 'undefined' && typeof Switch.readFileSync === 'function') {
    const data = Switch.readFileSync(resolved);
    if (!data) return new Response(null, { status: 404, statusText: 'Not Found' });
    return new Response(data, { status: 200 });
  }
  if (OrigFetch) return OrigFetch(resolved || input, init);
  throw new Error('fetch unavailable for ' + rawUrl);
};

const OrigImage = globalThis.Image;
if (OrigImage) {
  const srcDesc = Object.getOwnPropertyDescriptor(OrigImage.prototype, 'src');
  if (srcDesc && srcDesc.set) {
    Object.defineProperty(OrigImage.prototype, 'src', {
      configurable: true,
      get() { return srcDesc.get ? srcDesc.get.call(this) : this._src; },
      set(val) {
        const resolved = resolveLocalUrl(val);
        this._src = resolved;
        srcDesc.set.call(this, resolved);
      },
    });
  }
}

// Polyfill unimplemented Web Audio nodes in nx.js (e.g. createDynamicsCompressor, createStereoPanner, createBiquadFilter)
// using pass-through GainNodes so audio plays cleanly without throwing "Not implemented".
(function patchWebAudio() {
  const makeParam = (init = 0) => ({
    value: init,
    setValueAtTime(v) { this.value = v; return this; },
    linearRampToValueAtTime(v) { this.value = v; return this; },
    exponentialRampToValueAtTime(v) { this.value = v; return this; },
    setTargetAtTime(v) { this.value = v; return this; },
    setValueCurveAtTime() { return this; },
    cancelScheduledValues() { return this; },
    cancelAndHoldAtTime() { return this; },
  });
  const makePassThrough = (ctx) => {
    let node;
    try { node = ctx.createGain(); } catch {
      node = { connect(dest) { return dest; }, disconnect() {} };
    }
    const defaults = {
      threshold: -16, knee: 10, ratio: 4, attack: 0.003, release: 0.09,
      pan: 0, frequency: 1000, Q: 1, detune: 0, delayTime: 0,
    };
    for (const [k, v] of Object.entries(defaults)) {
      if (!(k in node)) node[k] = makeParam(v);
    }
    if (!('type' in node)) node.type = 'lowpass';
    if (!('curve' in node)) node.curve = null;
    if (!('oversample' in node)) node.oversample = 'none';
    return node;
  };
  const protos = [
    globalThis.BaseAudioContext?.prototype,
    globalThis.AudioContext?.prototype,
    globalThis.webkitAudioContext?.prototype,
  ].filter(Boolean);
  const methods = [
    'createDynamicsCompressor',
    'createStereoPanner',
    'createBiquadFilter',
    'createWaveShaper',
    'createDelay',
    'createConvolver',
    'createPanner',
    'createChannelSplitter',
    'createChannelMerger',
    'createMediaElementSource',
    'createMediaStreamSource',
    'createMediaStreamDestination',
    'createAnalyser',
    'createScriptProcessor',
    'createIIRFilter',
    'createConstantSource',
  ];
  for (const proto of protos) {
    for (const m of methods) {
      const orig = proto[m];
      proto[m] = function (...args) {
        if (typeof orig === 'function') {
          try { return orig.apply(this, args); } catch {}
        }
        return makePassThrough(this);
      };
    }
  }
  if (typeof globalThis.Audio !== 'function') {
    globalThis.Audio = class FakeAudio {
      constructor() { this.preload = 'none'; this.loop = false; this._src = ''; }
      get src() { return this._src; }
      set src(v) { this._src = String(v || ''); }
      getAttribute(k) { return k === 'src' ? (this._src || null) : null; }
      setAttribute(k, v) { if (k === 'src') this._src = String(v || ''); }
      load() {}
      pause() {}
      play() { return Promise.reject(new Error('Audio element unavailable')); }
      addEventListener() {}
      removeEventListener() {}
    };
  }
})();
