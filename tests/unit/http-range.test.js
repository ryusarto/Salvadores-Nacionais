import test from 'node:test';import assert from 'node:assert/strict';
import {parseByteRange} from '../../tools/lib/http-range.mjs';
test('delivery serves only valid bounded single byte intervals',()=>{
 assert.equal(parseByteRange(undefined,100),null);assert.deepEqual(parseByteRange('bytes=0-9',100),{start:0,end:9});assert.deepEqual(parseByteRange('bytes=90-',100),{start:90,end:99});assert.deepEqual(parseByteRange('bytes=-10',100),{start:90,end:99});assert.deepEqual(parseByteRange('bytes=90-200',100),{start:90,end:99});
 for(const h of ['bytes=100-200','bytes=9-8','bytes=-0','bytes=-','bytes=0-1,3-4','bytes=1e3-','bytes=999999999999999999999-'])assert.equal(parseByteRange(h,100),false,h);
});
