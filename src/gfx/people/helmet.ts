import type { Node, Part } from '../glb.ts';

/** The lower rings have a vertical axis. Over the brow the crown is roughly a flattened sphere.
 * Calculate the rise from positions alone. Two adjacent colours have different normals and UVs
 * on the same edge, but must give the same new edge, right down to the narrow rubber beading. */
function round(p: Part): Part {
  const pos = Array.from(p.position), norm = Array.from(p.normal), uv = p.uv && Array.from(p.uv), col = p.color && Array.from(p.color);
  const edges = new Map<number, number>(), out: number[] = [];
  function halfway(a: number, b: number) {
    const key = Math.max(a,b) * 65536 + Math.min(a,b), known = edges.get(key);
    if (known !== undefined) return known;
    const i = a*3, j = b*3, x = (pos[i] + pos[j]) * .5, y = (pos[i+1] + pos[j+1]) * .5, z = (pos[i+2] + pos[j+2]) * .5;
    const u = Math.max(0, pos[i+1] - .054), v = Math.max(0, pos[j+1] - .054);
    const radius = Math.hypot(x, .68 * (u + v), z);
    if (radius < .08) return -1;
    const r = .5 * (Math.hypot(pos[i], 1.36 * u, pos[i+2]) + Math.hypot(pos[j], 1.36 * v, pos[j+2]));
    const rise = r - radius;
    if (rise < .00052 || rise > .017) return -1;
    const index = pos.length / 3, scale = rise / radius;
    pos.push(x + x * scale, y + Math.max(0, y - .054) * scale, z + z * scale);
    const X = norm[i] + norm[j], Y = norm[i+1] + norm[j+1], Z = norm[i+2] + norm[j+2], length = Math.hypot(X,Y,Z);
    if (length > .01) norm.push(X / length, Y / length, Z / length);
    else norm.push(norm[i], norm[i+1], norm[i+2]);
    if (uv) for (let k = 0; k < 2; k++) uv.push(.5 * (uv[2*a+k] + uv[2*b+k]));
    if (col) for (let k = 0; k < 4; k++) col.push(Math.round(.5 * (col[4*a+k] + col[4*b+k])));
    edges.set(key, index); return index;
  }
  // Split the long edges, leaving the little fasteners alone.
  const split = (a: number, b: number, c: number, x: number, y: number, z: number) => {
    if (y >= 0) out.push(a,x,c, x,y,c, x,b,y);
    else if (z >= 0) out.push(a,x,z, x,b,c, x,c,z);
    else out.push(a,x,c, x,b,c);
  };
  for (let i = 0; i < p.index.length; i += 3) {
    const a = p.index[i], b = p.index[i+1], c = p.index[i+2], x = halfway(a,b), y = halfway(b,c), z = halfway(c,a);
    if (x >= 0 && y >= 0 && z >= 0) out.push(a,x,z, x,b,y, z,y,c, x,y,z);
    else if (x >= 0) split(a,b,c,x,y,z);
    else if (y >= 0) split(b,c,a,y,z,x);
    else if (z >= 0) split(c,a,b,z,x,y);
    else out.push(a,b,c);
  }
  return edges.size ? { material: p.material, position: Float32Array.from(pos), normal: Float32Array.from(norm), index: Uint32Array.from(out),
    uv: uv && Float32Array.from(uv), color: col && Uint8Array.from(col) } : p;
}

/** The fine and ordinary heads go either side of the body in the same buffer. One draw takes just one of them. */
export function roundHelmets(nodes: Node[]) {
  const near: Node[] = [], far: Node[] = [];
  let fine = 0, ordinary = 0;
  for (const n of nodes) {
    if (n.name !== 'crew_track' && !/^crew_\w+_head$/.test(n.name) || n.name === 'crew_pig_head') continue;
    const extra: Part[] = [], old: Part[] = [], keep: Part[] = [];
    for (const p of n.parts) {
      const next = round(round(p));
      if (p === next || p.material === 'lamp_glass' || p.material === 'glass') keep.push(next);
      else { extra.push(next); old.push(p); fine += next.index.length; ordinary += p.index.length; }
    }
    if (old.length) { near.push({ ...n, parts: extra }); far.push({ ...n, parts: old }); n.parts = keep; }
  }
  return { near, far, fine, ordinary };
}
