import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSourceEdges } from '../../tools/lib/source-edge-review.mjs';
const hash = 'a'.repeat(64);
const sample = () => { const p = new Uint8ClampedArray(10*10*4);p.set([113,85,85,9],5*4);p.set([20,20,20,255],(2*10+5)*4);return p; };
const review = () => ({ type:'manual-aa-fringe',sourceSha256:hash,opaqueContourComplete:true,reviewer:'independent-reviewer',evidence:'native contour inspection',pixels:[{x:5,y:0,rgba:[113,85,85,9]}] });
test('unreviewed edge ink still fails, exact tiny fringe may pass without changing pixels', () => {
  const px=sample(),before=px.slice();assert.throws(()=>validateSourceEdges(px,10,10,undefined,hash));
  validateSourceEdges(px,10,10,review(),hash);assert.deepEqual(px,before);
});
test('a fringe review cannot whitelist changed bytes, opaque clipping, extra pixels or detached noise', () => {
  assert.throws(()=>validateSourceEdges(sample(),10,10,review(),'b'.repeat(64)));
  for(const mutate of [p=>p[5*4+3]=33,p=>p[5*4+3]=255,p=>p.set([113,85,85,9],4*4),p=>p[(2*10+5)*4+3]=0]){
    const px=sample();mutate(px);assert.throws(()=>validateSourceEdges(px,10,10,review(),hash));
  }
});
