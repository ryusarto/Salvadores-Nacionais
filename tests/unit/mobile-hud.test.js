import test from 'node:test';
import assert from 'node:assert/strict';
import { BOSSES } from '../../src/data/characters/index.js';
import { createMobileHud } from '../../src/ui/mobile-hud.js';
import { setup } from '../helpers/inert-app.js';

test('portrait HUD preserves active boss resource status, counts, combos and exhaustion', t => {
 const {app}=setup(t);app.mode='training';app.foe=BOSSES.find(ch=>ch.id==='laranjao');app.startFight();app.touchUI=true;
 const sync=createMobileHud(document.body),root=document.body.children.at(-1);
 app.st.f[1].res.armor=2;app.st.f[1].comboHits=3;app.st.f[1].comboDmg=456;app.st.f[0].burnout=true;app.st.f[0].state='dizzy';
 sync(app);
 const resource=root.querySelector('.fighter-1').querySelector('small').textContent;
 assert.match(resource,/TARIFADO/);assert.match(resource,/2\/3/);assert.doesNotMatch(resource,/SEM TARIFA/);
 const feedback=root.querySelector('.fighter-0').querySelector('output').textContent;
 assert.match(feedback,/3 ACERTOS · 456 DANO/);assert.match(feedback,/SEM FÔLEGO/);assert.match(feedback,/TONTO!/);
 assert.equal(app.hud.lastFrame,app.st.frame);
 app.st.f[1].res.armor=0;sync(app);assert.match(root.querySelector('.fighter-1').querySelector('small').textContent,/SEM TARIFA/);
});
