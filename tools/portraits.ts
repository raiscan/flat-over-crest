import type { Node, Part } from '../src/gfx/glb.ts';

function portrayed(p: Part, i: number) {
  const tile = p.color![i*4+3];
  return tile !== 20 && tile !== 79; // flag and rain hood use other pictures
}

/** Leave the old jackets off the picture. Follow the triangles to the edges
 * of each island, then move whole islands by whole pixels, with room for a seam. */
export function portraits(nodes: Node[], width: number, height: number) {
  const grid = 4, margin = 3; // four pixels to a square, three spare squares on each side for the smaller copies
  const w = width/grid, h = height/grid;
  if (!Number.isInteger(w) || !Number.isInteger(h)) return;
  const cells = new Int32Array(w*h);
  const parts = nodes.flatMap(n => n.parts);
  const lo = (x: number, y: number, z: number, n: number) => Math.max(0, Math.floor(Math.min(x,y,z)*n-.5));
  const hi = (x: number, y: number, z: number, n: number) => Math.min(n, Math.ceil(Math.max(x,y,z)*n+.5));
  for (const p of parts) for (let t = 0; t < p.index.length; t += 3) {
    const ix = p.index, a = p.uv!;
    if (!portrayed(p,ix[t])) continue;
    const i = ix[t]*2, j = ix[t+1]*2, k = ix[t+2]*2;
    const l = lo(a[i],a[j],a[k],w), r = hi(a[i],a[j],a[k],w);
    const top = lo(a[i+1],a[j+1],a[k+1],h), end = hi(a[i+1],a[j+1],a[k+1],h);
    for (let y = top; y < end; y++) cells.fill(-1,y*w+l,y*w+r);
  }

  // Number touching squares together so a triangle can never straddle two cuts.
  const boxes: { x: number; y: number; cols: number; rows: number; toX: number; toY: number }[] = [];
  for (let i = 0; i < cells.length; i++) if (cells[i] < 0) {
    const id = boxes.length+1, todo = [i];
    let x = w, y = h, r = 0, b = 0;
    cells[i] = id;
    for (const at of todo) {
      const u = at%w, v = Math.floor(at/w);
      x = Math.min(u,x); y = Math.min(v,y); r = Math.max(u+1,r); b = Math.max(v+1,b);
      for (const j of [u ? at-1 : -1, u<w-1 ? at+1 : -1, at-w, at+w]) if (cells[j] < 0) { cells[j] = id; todo.push(j); }
    }
    x = Math.max(0,x-margin); y = Math.max(0,y-margin);
    boxes.push({ x, y, cols: Math.min(w,r+margin)-x, rows: Math.min(h,b+margin)-y, toX: 0, toY: 0 });
  }

  // Tallest first. Slide each rectangle along the skyline to its lowest point.
  const sky = new Int32Array(w);
  for (const box of [...boxes].sort((a,b) => b.rows-a.rows || b.cols-a.cols)) {
    let best = Infinity;
    for (let x = 0; x <= w - box.cols; x++) {
      let y = 0;
      for (let p = x; p < x + box.cols; p++) y = Math.max(y,sky[p]);
      if (y < best) { best = y; box.toX = x; box.toY = y; }
    }
    sky.fill(best+box.rows,box.toX,box.toX+box.cols);
  }
  const high = Math.ceil(Math.max(...sky)*grid/64)*64; // even after six halvings
  if (!high || high >= height) return;

  for (const p of parts) for (let i = 0; i < p.uv!.length; i += 2) {
    if (!portrayed(p,i/2)) continue;
    const uv = p.uv!;
    const x = Math.min(w-1,Math.floor(uv[i]*w)), y = Math.min(h-1,Math.floor(uv[i+1]*h));
    const b = boxes[cells[y*w+x]-1];
    if (!b) throw Error('A face outside the picture');
    uv[i] += (b.toX-b.x)/w;
    uv[i+1] = (uv[i+1]*height + (b.toY-b.y)*grid)/high;
  }
  function move(rgba: Uint8Array) {
    if (rgba.length !== 4*width*height) throw Error('The picture of the crowd is the wrong size');
    const image = new Uint8Array(4*width*high);
    for (let i = 0; i < image.length; i += 4) { image[i] = image[i+1] = image[i+2] = 102; image[i+3] = 255; }
    for (const { x,y,cols,rows,toX,toY } of boxes) for (let i = 0; i < rows*grid; i++) {
      const at = 4*((y*grid+i)*width+x*grid);
      image.set(rgba.subarray(at,at+4*cols*grid),4*((toY*grid+i)*width+toX*grid));
    }
    return image;
  }
  return { width, height: high, move };
}
