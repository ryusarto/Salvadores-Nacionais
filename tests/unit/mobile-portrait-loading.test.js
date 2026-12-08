import test from 'node:test';
import assert from 'node:assert/strict';
import { loadComicUi } from '../../src/render/comic-ui.js';
import { createMobileMenu } from '../../src/ui/mobile-menu.js';

// Runs the real loader, pixel renderer and mobile adapter with inert DOM/canvas.
// Controlled decoding reproduces portrait-before-icon arrival without a browser.
test('mobile fighter icon replaces a temporary portrait when its dedicated icon finishes decoding', async t => {
  const keys = ['document', 'OffscreenCanvas', 'innerHeight', 'innerWidth', 'Image'];
  const previous = keys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
  t.after(() => {
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  const noop = () => {}, pending = new Map();
  const context = () => new Proxy({ draws: [] }, {
    get: (object, key) => key === 'drawImage' ? image => object.draws.push(image)
      : key === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) })
      : key === 'measureText' ? () => ({ width: 10 }) : object[key] ?? noop,
    set: (object, key, value) => (object[key] = value, true),
  });
  class Element {
    constructor(tag = 'div') {
      this.tag = tag; this.dataset = {}; this.style = {}; this.children = [];
      this.hidden = false; this.textContent = ''; this.context = context();
    }
    setAttribute() {}
    append(...children) { for (const child of children) { this.children.push(child); child.parent = this; } }
    replaceChildren(...children) { this.children = []; this.append(...children); }
    getContext() { return this.context; }
    querySelector(selector) {
      return this.children.find(child => selector === 'img' ? child.tag === 'img' : child.className === selector.slice(1)) ?? null;
    }
    querySelectorAll() { return this.buttons ?? []; }
    after(child) { this.parent.append(child); }
  }
  globalThis.document = { createElement: tag => new Element(tag), documentElement: { classList: { contains: () => true } } };
  globalThis.OffscreenCanvas = class extends Element {
    constructor(width, height) { super('canvas'); this.width = width; this.height = height; }
  };
  globalThis.innerHeight = 844; globalThis.innerWidth = 390;
  globalThis.Image = class {
    constructor() { this.width = 768; this.height = 1024; }
    set src(url) { this.url = url; }
    decode() { return new Promise(resolve => pending.set(this.url, resolve)); }
  };
  const portraitUrl = 'unit-mobile-portrait-franco.png', iconUrl = 'unit-mobile-icon-franco.png';
  await loadComicUi({ assets: { 'portrait-franco': { url: portraitUrl }, 'icon-franco': { url: iconUrl } } });
  const decoded = async url => { pending.get(url)(); await Promise.resolve(); await Promise.resolve(); };
  const root = new Element(), button = new Element('button'), image = new Element('img'), label = new Element('canvas');
  button.dataset.action = 'pick-0'; label.className = 'mobile-button-label';
  button.append(image, label); root.buttons = [button];
  const sync = createMobileMenu(root, new Element('h1'), new Element('p'), new Element('nav'), new Element('nav'));
  const paint = () => sync({ screen: 'select' }, 'Escolha', [{ id: 'pick-0', label: 'Franco', icon: iconUrl }]);
  paint();
  const icon = button.querySelector('.mobile-fighter-icon');
  assert.equal(icon.hidden, true); assert.equal(image.hidden, false, 'native image remains available while neither source is decoded');
  await decoded(portraitUrl); paint();
  assert.equal(icon.hidden, false); assert.equal(image.hidden, true);
  assert.equal(icon.context.draws.length, 1);
  assert.equal(icon.context.draws[0].context.draws[0].url, portraitUrl, 'first paint uses the available portrait fallback');
  await decoded(iconUrl); paint();
  assert.equal(icon.context.draws.length, 2, 'arrival of the dedicated icon must invalidate the mobile canvas');
  assert.equal(icon.context.draws[1].context.draws[0].url, iconUrl, 'replacement comes from the dedicated icon');
  paint(); paint();
  assert.equal(icon.context.draws.length, 2, 'unchanged ready artwork is not redrawn every frame');
  assert.equal(button.children.filter(child => child.className === 'mobile-fighter-icon').length, 1, 'loading does not duplicate canvases');
});
