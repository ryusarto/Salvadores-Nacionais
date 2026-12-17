const VOICE_LIMIT = 10;
let context, bus, loading, effectsGain = 1;
let clips = {};

export function configureFighterAudio(library) { clips = library; }
const buffers = new Map(), voices = new Set();
const retiring = new Set();
const cuePriority = clip => /^(cue-|ko$|transform$|tremor-lock$)/.test(clip) ? 2 : /^(step|cloth|ui-tick)$/.test(clip) ? 0 : 1;
let played = 0, lastCue = null;
let dropped = 0, stolen = 0;
const errors = [], counts = new Map();

export function warmFighterAudio(a) {
  if (!a || loading) return loading;
  context = a;
  bus = a.createGain();
  bus.gain.value = effectsGain;
  const limiter = a.createDynamicsCompressor();
  limiter.threshold.value = -16;
  limiter.knee.value = 10;
  limiter.ratio.value = 4;
  limiter.attack.value = .003;
  limiter.release.value = .09;
  bus.connect(limiter).connect(a.destination);
  loading = Promise.all(Object.entries(clips).map(async ([id, url]) => {
    try {
      // Build embeds the WAV bytes. Decoding never waits for a request mid-match.
      const bytes = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), byte => byte.charCodeAt(0));
      buffers.set(id, await a.decodeAudioData(bytes.buffer));
    } catch { errors.push(id); }
  }));
  return loading;
}

export function fighterAudioBuffer(id) { return buffers.get(id); }

export function fighterAudioReady() {
  return buffers.size > 0 && buffers.size === Object.keys(clips).length;
}

export function setFighterAudioGain(value) {
  effectsGain = value;
  if (bus) bus.gain.setTargetAtTime(value, context.currentTime, .025);
}

function disconnectVoice(voice) {
  if(voice.disconnected)return;voice.disconnected=true;
  voices.delete(voice);retiring.delete(voice);
  voice.source.disconnect();
  voice.gain.disconnect();
  voice.pan?.disconnect();
}
function stopVoice(voice, fade = false) {
  voices.delete(voice);
  if(fade && voice.gain.gain.linearRampToValueAtTime){
    // Stealing a nonzero waveform abruptly can add a click. Retire it briefly.
    if(retiring.size>=VOICE_LIMIT)stopVoice(retiring.values().next().value);
    retiring.add(voice);const at=context.currentTime;
    voice.gain.gain.cancelScheduledValues(at);voice.gain.gain.setValueAtTime(voice.gain.gain.value,at);
    voice.gain.gain.linearRampToValueAtTime(0,at+.006);voice.source.stop(at+.006);
  }else{voice.source.stop();disconnectVoice(voice);}
}

export function stopFighterAudio() {
  for (const voice of [...voices,...retiring]) stopVoice(voice);
}

export function playFighterCue(cue) {
  if (!effectsGain || !context || context.state !== 'running' || !buffers.has(cue.clip)) return;
  const priority=cuePriority(cue.clip);
  if (voices.size >= VOICE_LIMIT) {
    const victim=[...voices].reduce((best,v)=>v.priority<best.priority?v:best);
    if(priority<victim.priority){dropped++;return;}
    stolen++;stopVoice(victim,true);
  }
  const source = context.createBufferSource();
  const gain = context.createGain();
  const pan = context.createStereoPanner?.();
  source.buffer = buffers.get(cue.clip);
  source.playbackRate.value = cue.rate ?? 1;
  gain.gain.value = cue.gain;
  source.connect(gain);
  if (pan) {
    pan.pan.value = cue.side === 0 ? -.18 : cue.side === 1 ? .18 : 0;
    gain.connect(pan).connect(bus);
  } else gain.connect(bus);
  const voice = { source, gain, pan, priority };
  voices.add(voice);
  source.onended = () => disconnectVoice(voice);
  source.start();
  played++;
  lastCue = cue.clip;
  counts.set(cue.clip, (counts.get(cue.clip) || 0) + 1);
}

export function fighterAudioStatus() {
  return { ready: fighterAudioReady(), decoded: buffers.size, active: voices.size, retiring:retiring.size, dropped, stolen, played, lastCue, counts: Object.fromEntries(counts), errors: [...errors] };
}
