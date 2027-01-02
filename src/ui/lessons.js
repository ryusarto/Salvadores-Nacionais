export const LESSONS = [
  { title: '1/7 · MOVIMENTO', text: 'Use o direcional para se aproximar do Obelga sem pular.', goal: 'Mova-se pelo menos 120 pontos.' },
  { title: '2/7 · DEFESA', text: 'Segure {G} para defender o golpe do Obelga.', goal: 'Defenda um golpe.' },
  { title: '3/7 · COMBO BÁSICO', text: 'Perto do Obelga, use ↓ + {L} → {M} → {H} → → + {S} para fazer quatro acertos.', goal: 'Acerte um combo de pelo menos 4 golpes.' },
  { title: '4/7 · COMBO AÉREO', text: 'Use ↓ + {H}. No acerto, segure ↑ e aperte {L} no ar.', goal: 'Acerte um golpe aéreo depois de lançar o parceiro.' },
  { title: '5/7 · GINGA', text: 'As barrinhas azuis são a Ginga. Segure {G} e aperte {S} para soltar o Golpe Turbinado. Ela volta sozinha.', goal: 'Solte um golpe turbinado.' },
  { title: '6/7 · AGARRÃO', text: 'Defesa não segura agarrão. Encoste no Obelga e aperte {T}.', goal: 'Agarre o parceiro.' },
  { title: '7/7 · SUPER', text: 'A barra de baixo enche quando você luta. Com ela carregada, aperte {X}.', goal: 'Solte um Super.' },
];
export function createLesson(x) { return { index: 0, startX: x, complete: false, lifted: false, passed: [], skipped: [] }; }
export function advanceLesson(lesson, st) {
  if (!lesson || lesson.complete) return false;
  const hits = st.events.filter(e => e.t === 'hit' && e.side === 0);
  const wasLifted = lesson.lifted;
  if (st.f[0].y <= 0 && hits.some(e => e.launch)) lesson.lifted = true;
  const done = [
    Math.abs(st.f[0].x - lesson.startX) >= 120,
    st.events.some(e => ['block', 'perfect'].includes(e.t) && e.side === 0),
    hits.some(e => e.combo >= 4),
    wasLifted && st.f[0].y > 0 && hits.some(e => e.launch),
    st.events.some(e => e.t === 'move' && e.side === 0 && e.turbo),
    hits.some(e => e.thrown),
    st.events.some(e => e.t === 'super' && e.side === 0),
  ][lesson.index];
  if (!done) return false;
  lesson.passed.push(lesson.index++); lesson.lifted = false;
  lesson.complete = lesson.index >= LESSONS.length;
  return true;
}
export function skipLesson(lesson) {
  if (!lesson || lesson.complete) return;
  lesson.skipped.push(lesson.index++); lesson.lifted = false;
  lesson.complete = lesson.index >= LESSONS.length;
}

export const TOUCH_LESSON_KEYS = { G: 'DEF', X: 'SUPER', L: 'LEVE', M: 'MÉDIO', H: 'FORTE', S: 'ESP', T: 'AGARRAR' };

export function lessonPrompt(lesson, keys) {
  const text = LESSONS[lesson?.index]?.text;
  if (!text) return `Etapas cumpridas: ${lesson?.passed.length || 0}/${LESSONS.length}. Pause e saia para começar o Modo História.`;
  return text.replace(/\{([A-Z])\}/g, (_, key) => keys[key] || TOUCH_LESSON_KEYS[key]);
}
