import { hudValues, updateHud } from '../render/hud.js';
import { SYS } from '../data/system.js';

// Native pixels keep names and resources readable when the arena is phone-width.
export function createMobileHud(root) {
  const hud = document.createElement('div'); hud.id = 'mobile-hud';
  hud.innerHTML = [0, 1].map(i => `<section class="fighter-meter fighter-${i}"><strong></strong><div class="health-track"><i></i></div><div class="meter-labels"><span>GINGA</span><span>SUPER <b>0</b></span></div><div class="resource-tracks"><div class="ginga-track"><i></i></div><div class="super-track"><i></i></div></div><small></small><output class="combat-feedback"></output></section>`).join('') + '<div class="round-clock"><b></b><span></span></div>';
  hud.setAttribute('aria-label', 'Vida, Ginga, Super e tempo da luta'); root.append(hud);
  const sides = [0, 1].map(i => {
    const box = hud.querySelector(`.fighter-${i}`);
    return { name: box.querySelector('strong'), hp: box.querySelector('.health-track i'), ginga: box.querySelector('.ginga-track i'), super: box.querySelector('.super-track i'), stocks: box.querySelector('b'), resource: box.querySelector('small'), feedback: box.querySelector('output') };
  });
  const clock = hud.querySelector('.round-clock b'), round = hud.querySelector('.round-clock span');
  const label = (el, value) => { if (el.textContent !== String(value)) el.textContent = String(value); };
  const fill = (el, value) => { const width = `${Math.round(value * 100)}%`; if (el.style.width !== width) el.style.width = width; };
  return app => {
    if (!app.st || !app.touchUI || app.screen !== 'fight') return;
    updateHud(app.st, app.hud);
    app.st.f.forEach((f, i) => {
      const nodes = sides[i], v = hudValues(f), m = f.ch.mech?.hud?.(f, app.st.f[1-i], app.st);
      label(nodes.name, f.ch.name); fill(nodes.hp, v.hp); fill(nodes.ginga, v.ginga.reduce((a,b) => a+b,0)/6); fill(nodes.super, v.super); label(nodes.stocks, v.stocks);
      const resource = m ? [m.label, m.ready && m.readyText ? m.readyText : m.text, m.pips && `${m.value}/${m.pips}`].filter(Boolean).join(' · ') : '';
      const combo = app.hud.combo[i], feedback = [];
      if(combo.t>0&&combo.n>=2)feedback.push(`${combo.n} ACERTOS · ${combo.dmg} DANO`);
      if(f.burnout)feedback.push('SEM FÔLEGO');
      if(f.state==='dizzy')feedback.push('TONTO!');
      else if(f.dizzyM>0)feedback.push(`TONTURA ${Math.round(f.dizzyM/SYS.DIZZY_METER.max*100)}%`);
      label(nodes.feedback,feedback.join(' · '));
      label(nodes.resource, `${'★'.repeat(f.rounds)}${'☆'.repeat(Math.max(0,(app.st.roundsToWin??SYS.ROUNDS_TO_WIN)-f.rounds))}${resource ? ' · '+resource : ''}`);
    });
    label(clock, app.st.training ? '∞' : Math.max(0, Math.ceil(app.st.timer / SYS.FPS)));
    label(round, app.st.training ? 'TREINO' : `ROUND ${app.st.round}`);
  };
}
