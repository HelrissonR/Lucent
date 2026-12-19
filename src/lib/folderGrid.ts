/** Size in CSS pixels. Reserve space for the title and a separate widget area. */
export function folderGrid(count: number, width: number, height: number, icon: number, widgets: boolean) {
  const available = Math.max(1, Math.floor(width) - 30);
  const room = Math.max(1, Math.floor(height) - 64 - (widgets ? 112 : 0));
  const preferred = Math.max(40, icon + 16);
  const minimum = Math.min(28, available, room);
  let cell = Math.min(preferred, available, room);
  const capacity = () => Math.floor(available / cell) * Math.floor(room / cell);
  while (cell > minimum && capacity() < count) cell--;
  const paged = capacity() < count;
  const rows = Math.max(1, Math.floor((room - (paged ? 34 : 0)) / cell));
  const cols = Math.min(Math.floor(available / cell),
    Math.max(1, count <= 6 ? count : Math.max(6, Math.ceil(Math.sqrt(count * 1.6))), Math.ceil(count / rows)));
  return {
    width: Math.min(width, Math.max(widgets ? 390 : 186, cols * cell + 30)),
    cell, cols, capacity: rows * cols,
  };
}

export function closestSlot(rects: {left:number;top:number;width:number;height:number}[], x:number, y:number) {
  const distance = (r:typeof rects[number]) => Math.hypot(r.left+r.width/2-x,r.top+r.height/2-y);
  return rects.reduce((best,r,i)=>distance(r)<distance(rects[best])?i:best,0);
}
