import test from 'node:test';
import assert from 'node:assert/strict';
import {assertCompleteSpriteIndexes} from '../../tools/build-stage-release.mjs';
test('sparse releases require both approved atlas provenance and tracked native delivery; stale posters cannot replace cells',()=>{
 const sourceSha='a'.repeat(64),bundleSha='b'.repeat(64),body='production/sprites/final/djabo-politico/parado.webp',poster=body.replace('parado.webp','__first-parado.webp'),bundle=`production/sprites/native-cells-v1/${sourceSha}.snframes`,meta=bundle.replace('.snframes','.json');
 const source={kind:'native-cells-v1',sourcePath:body,sourceSha256:sourceSha,bundleSha256:bundleSha,cellSize:768,frames:Array(12).fill({}),url:'../'+bundle+'?v='+bundleSha.slice(0,12)};
 const indexes={__SPRITES:{'djabo-politico':{parado:source}},__SPRITEPOSTERS:{}};
 assert.equal(assertCompleteSpriteIndexes(indexes,[body,poster,bundle,meta]).__SPRITES.references,1);
 assert.throws(()=>assertCompleteSpriteIndexes(indexes,[body,poster,meta]),/must be tracked/);
 assert.throws(()=>assertCompleteSpriteIndexes(indexes,[poster,bundle,meta]),/must exist in Git/);
 assert.throws(()=>assertCompleteSpriteIndexes({...indexes,__SPRITEPOSTERS:{'djabo-politico':{parado:'../'+poster+'?v=bbbbbbbbbbbb'}}},[body,poster,bundle,meta]),/missing file or wrong asset type/);
});
