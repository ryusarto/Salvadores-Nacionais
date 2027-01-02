/**
 * Bounded encounter preparation. A timer alone never makes missing artwork playable.
 * `timeoutMs` counts from the last download that arrived (`progress` changed), so a
 * slow connection keeps loading; `maxMs` bounds the whole wait.
 * `percent()` mixes finished tasks and finished downloads; it never goes back and only
 * reaches 100 when the fight can start.
 */
export function createMatchLoading({ tasks, canStart, onChange = () => {},
  graceMs = 2000, timeoutMs = 20000, maxMs = 300000, pollMs = 100, progress = () => 0, pending = () => 0,
  now = () => performance.now(), schedule = setTimeout, unschedule = clearTimeout }) {
  let cancelled = false, timer = null, settled = 0;
  const started = now(), errors = [];
  let seen = progress(), movedAt = started, shown = 0;
  const first = seen;
  let status = { phase: 'loading', degraded: false, errors: [], elapsedMs: 0 };
  const publish = next => { status = next; onChange({ ...status, errors: [...status.errors] }); };
  function inspect() {
    if (cancelled || status.phase !== 'loading') return;
    if (timer !== null) { unschedule(timer); timer = null; }
    const elapsedMs = Math.max(0, now() - started), at = progress();
    if (at !== seen) { seen = at; movedAt = now(); }
    const leftMs = Math.min(timeoutMs - (now() - movedAt), maxMs - elapsedMs);
    let readiness;
    try { readiness = canStart(); }
    catch (error) { errors.push({ task: 'readiness', message: String(error?.message || error) }); readiness = { ready: false }; }
    const ready = readiness === true || readiness?.ready === true;
    if (ready && (settled === tasks.length || elapsedMs >= graceMs)) {
      publish({ phase: 'ready', degraded: settled !== tasks.length || errors.length > 0 || !!readiness?.degraded,
        errors: [...errors], elapsedMs, readiness });
    } else if (leftMs <= 0) {
      publish({ phase: 'failed', degraded: false, errors: [...errors], elapsedMs, readiness });
    } else timer = schedule(inspect, Math.min(pollMs, leftMs));
  }
  for (const [index, task] of tasks.entries()) {
    Promise.resolve().then(() => typeof task === 'function' ? task() : task).then(
      () => { settled++; inspect(); },
      error => { settled++; errors.push({ task: index, message: String(error?.message || error) }); inspect(); });
  }
  inspect();
  return {
    get status() { return { ...status, errors: [...status.errors] }; },
    percent() {
      if (status.phase === 'ready') return 100;
      const got = progress() - first, left = pending();
      const downloads = got + left > 0 ? got / (got + left) : 0;
      const done = tasks.length ? settled / tasks.length : 1;
      return shown = Math.max(shown, Math.min(99, Math.round(100 * (downloads * 0.7 + done * 0.3))));
    },
    cancel() { cancelled = true; if (timer !== null) unschedule(timer); timer = null; },
  };
}
