/** Bounded encounter preparation. A timer alone never makes missing artwork playable. */
export function matchLoadingLabel(status){
 const n=status?.readiness?.native;
 if(!n?.total||n.ready)return 'Carregando lutadores…';
 return `Arte HD do Djabo: ${Math.floor(n.loadedBytes/n.totalBytes*100)}% (${Math.round(n.loadedBytes/1e6)}/${Math.round(n.totalBytes/1e6)} MB)`;
}
export function createMatchLoading({ tasks, canStart, onChange = () => {}, onProgress = () => {},
  graceMs = 2000, timeoutMs = 20000, progressTimeoutMs = Infinity, pollMs = 100,
  now = () => performance.now(), schedule = setTimeout, unschedule = clearTimeout }) {
  let cancelled = false, timer = null, settled = 0;
  const started = now(), errors = [];
  let lastProgressAt=started,lastProgress=0;
  let status = { phase: 'loading', degraded: false, errors: [], elapsedMs: 0 };
  const publish = next => { status = next; onChange({ ...status, errors: [...status.errors] }); };
  function inspect() {
    if (cancelled || status.phase !== 'loading') return;
    if (timer !== null) { unschedule(timer); timer = null; }
    const elapsedMs = Math.max(0, now() - started);
    let readiness;
    try { readiness = canStart(); }
    catch (error) { errors.push({ task: 'readiness', message: String(error?.message || error) }); readiness = { ready: false }; }
    const ready = readiness === true || readiness?.ready === true;
    if(Number.isFinite(readiness?.progress)&&readiness.progress>lastProgress){lastProgress=readiness.progress;lastProgressAt=now();}
    if (ready && (settled === tasks.length || elapsedMs >= graceMs)) {
      publish({ phase: 'ready', degraded: settled !== tasks.length || errors.length > 0 || !!readiness?.degraded,
        errors: [...errors], elapsedMs, readiness });
    } else if (elapsedMs >= timeoutMs || now()-lastProgressAt>=progressTimeoutMs) {
      publish({ phase: 'failed', degraded: false, errors: [...errors], elapsedMs, readiness });
    } else {
      status={phase:'loading',degraded:false,errors:[...errors],elapsedMs,readiness};onProgress({...status});
      timer = schedule(inspect, Math.min(pollMs, timeoutMs - elapsedMs,progressTimeoutMs-(now()-lastProgressAt)));
    }
  }
  for (const [index, task] of tasks.entries()) {
    Promise.resolve().then(() => typeof task === 'function' ? task() : task).then(
      () => { settled++; inspect(); },
      error => { settled++; errors.push({ task: index, message: String(error?.message || error) }); inspect(); });
  }
  inspect();
  return {
    get status() { return { ...status, errors: [...status.errors] }; },
    cancel() { cancelled = true; if (timer !== null) unschedule(timer); timer = null; },
  };
}
