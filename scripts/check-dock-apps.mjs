// Self-check for src/lib/dockApps.ts (Node >= 23 strips the TypeScript types): node scripts/check-dock-apps.mjs
import assert from "node:assert/strict";
import { exeKey, moveId, orderApps, stepVolume } from "../src/lib/dockApps.ts";

// Volume step: wheel up = louder, clamped to 0..100, only 1 / 2 / 5.
assert.equal(stepVolume(40, -100, 5), 45);
assert.equal(stepVolume(40, 100, 2), 38);
assert.equal(stepVolume(98, -100, 5), 100);
assert.equal(stepVolume(1, 100, 5), 0);
assert.equal(stepVolume(0, 100, 1), 0);
assert.equal(stepVolume(100, -100, 1), 100);
assert.equal(stepVolume(50, 0, 5), 50);
assert.equal(stepVolume(50, -1, 7), 55); // unknown step -> 5
assert.equal(stepVolume(44.6, -1, 1), 46);

assert.equal(exeKey("C:\\Apps\\Spotify.exe"), "spotify");
assert.equal(exeKey("Microsoft.ZuneMusic_8wekyb3d8bbwe!Microsoft.ZuneMusic"), "microsoft.zunemusic");

// Order: saved ids first, the rest keep the backend order; max keeps the first N.
const apps = ["a", "b", "c", "d"].map((id) => ({ id }));
const ids = (list) => list.map((x) => x.id).join("");
assert.equal(ids(orderApps(apps, [])), "abcd");
assert.equal(ids(orderApps(apps, ["c", "a"])), "cabd");
assert.equal(ids(orderApps(apps, ["gone", "d"])), "dabc");
assert.equal(ids(orderApps(apps, ["c", "a"], 2)), "ca");
assert.equal(ids(orderApps(apps, [], 10)), "abcd");

assert.deepEqual(moveId(["a", "b", "c", "d"], 0, 2), ["b", "c", "a", "d"]);
assert.deepEqual(moveId(["a", "b", "c", "d"], 3, 0), ["d", "a", "b", "c"]);
assert.deepEqual(moveId(["a", "b"], 1, 9), ["a", "b"]);

console.log("dock apps: ok");

// Pins stay distinct from unpinned running apps, even with a custom order.
import { sectionApps, reorderVisible } from '../src/lib/dockApps.ts';
const pin={id:'p',pinnedPath:'pin.lnk',windows:[]};
const livePin={id:'q',pinnedPath:'q.lnk',windows:[{}]};
const live={id:'r',pinnedPath:null,windows:[{}]};
const stopped={id:'s',pinnedPath:null,windows:[]};
assert.deepEqual(sectionApps([live,pin,livePin,stopped],['r','q','p']).map(a=>a.id),['q','p','r']);
assert.deepEqual(sectionApps([live],[]).map(a=>a.id),['r']);
assert.deepEqual(sectionApps([pin],[]).map(a=>a.id),['p']);
assert.deepEqual(sectionApps([],[]),[]);
assert.deepEqual(sectionApps([live,pin,livePin],[],2).map(a=>a.id),['p','q']);
assert.deepEqual(reorderVisible(['a','b','c','d'],['b','d'],0,1),['a','d','c','b']);
console.log('automatic pin/running section checks passed');
