/** Development harness only. Never imported by the public game entrypoint. */
export function mountPlaytestControls(app) {
  const root = document.createElement('details'); root.id = 'playtest-capture';
  Object.assign(root.style, { position:'fixed', top:'8px', left:'8px', zIndex:40, maxWidth:'260px', background:'#080b51', color:'#f2e6c4', border:'2px solid #f8c820', padding:'6px', font:'12px monospace' });
  root.addEventListener('keydown', event => event.stopPropagation());
  const focusGame = () => { const canvas = document.getElementById('game'); if (canvas) { canvas.tabIndex = 0; canvas.focus({ preventScroll: true }); } };
  const title = document.createElement('summary'); title.textContent = 'PLAYTEST · PARADO'; title.style.cursor = 'pointer';
  const status = document.createElement('p'); status.setAttribute('aria-live', 'polite'); status.textContent = 'Dados da luta, sem voz ou vídeo.';
  const button = (id, text, fn) => {
    const el = document.createElement('button'); el.type = 'button'; el.dataset.playtest = id; el.textContent = text;
    Object.assign(el.style, { display:'block', width:'100%', minHeight:'44px', marginTop:'6px', border:'2px solid #f2e6c4', background:'#1c1c66', color:'#f2e6c4', font:'12px monospace' });
    el.onclick = fn; return el;
  };
  let lastStatus = '';
  const update = () => {
    const s = app.playtest.status(), signature = `${s.active}:${s.hasData}:${s.limited}`;
    if (signature === lastStatus) return; lastStatus = signature; title.textContent = `PLAYTEST · ${s.active ? 'CAPTURANDO' : s.limited ? 'LIMITE ATINGIDO' : 'PARADO'}`;
    start.disabled = s.active; end.disabled = !s.active; mark.disabled = !s.active; download.disabled = !s.hasData;
  };
  const start = button('start', 'INICIAR CAPTURA', () => {
    app.playtest.begin({ source:'human-local', version:'versus-review-20261210', fps:60 });
    app.playtest.transition(app.screen);
    if (app.screen === 'fight' && app.st) app.playtest.startMatch(app.st, { partial:true, seed:null, mode:app.mode, difficulty:app.diff, stageId:app.stageId });
    status.textContent = 'Captura ativa. Marque um momento quando notar um problema.';
    root.open = false; update(); focusGame();
  });
  const mark = button('mark', 'MARCAR ESTE MOMENTO', () => { app.playtest.mark(); status.textContent = 'Momento marcado para revisão.'; focusGame(); });
  const end = button('stop', 'ENCERRAR CAPTURA', () => { app.playtest.stop(); status.textContent = 'Captura encerrada. Baixe os dados para análise.'; update(); });
  const download = button('download', 'BAIXAR DADOS DO PLAYTEST', () => {
    const data = app.playtest.export(); if (!data) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type:'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = `salvadores-playtest-${new Date(data.startedAt).toISOString().replaceAll(':','-')}.json`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  root.append(title, status, start, mark, end, download); document.body.append(root); update();
  const render = app.onRender; app.onRender = () => { render?.(); update(); };
  return root;
}
