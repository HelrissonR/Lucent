import assert from 'node:assert/strict';
import { dockContentExtent } from '../src/lib/dockExtent.ts';
assert.equal(dockContentExtent([40,40],6,30,10),126);
assert.equal(dockContentExtent([40,40,40],6,30,10),172);
assert.equal(dockContentExtent([40],6,30,10),80);
assert.equal(dockContentExtent([],6,30,10),40);
assert.equal(dockContentExtent([40,NaN,-2],6,30,10),80);
console.log('dock intrinsic growth and shrink checks passed');
