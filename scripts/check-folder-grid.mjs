import assert from "node:assert/strict";
import {folderGrid, closestSlot} from "../src/lib/folderGrid.ts";
for (const [width,height] of [[1240,450],[440,880],[340,350],[440,540]]) {
  for (const widgets of [true,false]) for (const icon of [20,24,30,36]) for(let n=1;n<=512;n++) {
    const g=folderGrid(n,width,height,icon,widgets);
    assert.ok(g.width<=width && g.cell*g.cols+30<=g.width);
    assert.ok(Math.ceil(Math.min(n,g.capacity)/g.cols)*g.cell+64+(widgets?112:0)+(n>g.capacity?34:0)<=height);
    if(n<=48) assert.ok(g.capacity>=n);
  }
}
assert.ok(folderGrid(20,1080,450,30,false).width>folderGrid(4,1080,450,30,false).width);
assert.equal(closestSlot([{left:0,top:0,width:40,height:40},{left:0,top:40,width:40,height:40}],18,59),1);
console.log("Folder grid sizes and row drag passed");
