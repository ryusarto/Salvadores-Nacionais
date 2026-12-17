import test from 'node:test';
import assert from 'node:assert/strict';
import * as audio from '../../src/ui/fighter-audio-player.js';

test('busy foley preserves KO/transform cues, fades stolen waveforms and stops both live and retiring voices on pause',async()=>{
 const sources=[],ramps=[];
 const param=()=>({value:1,setTargetAtTime(){},cancelScheduledValues(){},setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v,t){ramps.push([v,t]);}});
 const node=()=>({gain:param(),connect(n){return n;},disconnect(){this.disconnected=true;}});
 const context={currentTime:10,state:'running',destination:{},createGain:node,createDynamicsCompressor:()=>({...node(),threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()}),
  createBufferSource(){const source={...node(),playbackRate:param(),start(){},stop(at){this.stopAt=at??10;}};sources.push(source);return source;},decodeAudioData:async()=>({duration:1})};
 audio.configureFighterAudio(Object.fromEntries(['ko','transform','cloth','step','impact-heavy'].map(id=>[id,'data:audio/wav;base64,AA=='])));
 await audio.warmFighterAudio(context);
 audio.playFighterCue({clip:'ko',gain:.55});audio.playFighterCue({clip:'transform',gain:.57});
 for(let i=0;i<8;i++)audio.playFighterCue({clip:'cloth',gain:.1});
 audio.playFighterCue({clip:'impact-heavy',gain:.45});
 assert.equal(sources[0].stopAt,undefined);assert.equal(sources[1].stopAt,undefined);
 assert.equal(sources[2].stopAt,10.006);assert.deepEqual(ramps,[[0,10.006]]);
 assert.equal(audio.fighterAudioStatus().active,10);assert.equal(audio.fighterAudioStatus().retiring,1);
 sources[2].onended();assert.ok(sources[2].disconnected);assert.equal(audio.fighterAudioStatus().retiring,0);
 audio.stopFighterAudio();assert.equal(audio.fighterAudioStatus().active,0);assert.ok(sources.every(s=>s.disconnected));
 for(let i=0;i<10;i++)audio.playFighterCue({clip:'ko',gain:.55});
 const before=sources.length;audio.playFighterCue({clip:'step',gain:.1});assert.equal(sources.length,before);assert.equal(audio.fighterAudioStatus().dropped,1);
 // Delayed onended callbacks from a previous allocation cannot remove new voices.
 sources[2].onended();assert.equal(audio.fighterAudioStatus().active,10);audio.stopFighterAudio();assert.equal(audio.fighterAudioStatus().active,0);
});
