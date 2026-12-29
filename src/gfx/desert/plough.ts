import { lerp, smoothstep } from '../../shared/mathx.ts';
import { hash32 } from '../../shared/rng.ts';
import { BANK, STUFFS } from '../../stage/place/masonry.ts';
import type { Part } from '../glb.ts';

/**
 * Snow that a plough has pushed aside: where it is low a heap of lumps, where it is high a wall cut by the blade, one layer for every storm, and loose clods on it and at its foot.
 * The stage says where its foot, its top and the ground behind it lie (BANK numbers for each place along it). All this is only looked at; what a car can hit stands in the stage.
 */
const STEP = 0.5, SNOW = STUFFS.indexOf('snow'), /** tells the shader that this is a heap: vUV.x is this much more than how far back it lies, vUV.y how high above the ground */ HEAP = 6;
const rnd = (a: number, b: number): number => (hash32(a, b) >>> 0) / 4294967296;
/** lumps in space, -1..1 */
function lumps(x: number, y: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), c = w * w * (3 - 2 * w), at = (p: number, q: number, r: number) => rnd(hash32(i + p, j + q), k + r);
  return 2 * lerp(lerp(lerp(at(0, 0, 0), at(1, 0, 0), a), lerp(at(0, 1, 0), at(1, 1, 0), a), b), lerp(lerp(at(0, 0, 1), at(1, 0, 1), a), lerp(at(0, 1, 1), at(1, 1, 1), a), b), c) - 1;
}
/** across a heap: from its foot at the road (-1) over its ridge (0) to its foot behind */
const HEAPED = [-1, -0.84, -0.63, -0.4, -0.17, 0.04, 0.2, 0.36, 0.53, 0.7, 0.86, 1] as const, ROW = HEAPED.length;
/** across a wall: how far back each of its points lies. The first five go up the face */
const CUT = [-0.76, -0.75, -0.74, -0.73, -0.7, -0.56, -0.28, 0.3, 0.9, 1.7, 2.5, 3.4] as const;

/** a lump without its underside: the top, a ring of five, and a wider one of five that sits in the snow */
const LUMP: number[] = [0.1, 1, 0], ROUND: number[] = [];
for (let i = 0; i < 5; i++) { const a = i * 1.2566; LUMP.push(Math.cos(a) * 0.72, 0.62, Math.sin(a) * 0.72); }
for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 0.6283; LUMP.push(Math.cos(a), -0.35, Math.sin(a)); }
for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; ROUND.push(0, 1 + j, 1 + i, 1 + i, 1 + j, 6 + i, 1 + j, 6 + j, 6 + i); }

/** `path` lies around this point. The lumps ask where they are in the world, so that one bank goes on where the one before it ends */
export function plough(path: readonly number[], x0: number, y0: number, z0: number): [Part, Uint8Array] {
  const cuts = path.length / BANK, fine = Math.max(1, Math.round(2.5 / STEP)), rows = (cuts - 1) * fine + 1, p: number[] = [], uv: number[] = [], extra: number[] = [], index: number[] = [], v = new Float64Array(BANK);
  const place = (row: number): void => { const at = Math.min(cuts - 2, Math.floor(row / fine)), t = row / fine - at; for (let i = 0; i < BANK; i++) v[i] = lerp(path[at * BANK + i]!, path[(at + 1) * BANK + i]!, t); };
  const point = (a: number, y: number, cut: number, up: number) => { p.push(v[0]! + v[2]! * a, y, v[1]! + v[3]! * a); uv.push(HEAP + a, up); extra.push(SNOW, 0, Math.round(cut * 255), 90); };
  for (let row = 0; row < rows; row++) {
    place(row); const [x, z, ox, oz, foot, top, back] = v as unknown as [number, number, number, number, number, number, number], near = foot + 0.4, far = back + 0.3, X = x0 + x, Z = z0 + z, ground = (a: number) => lerp(near, far, saturateLine(a));
    // the ridge goes up and down a little, more so where it is only a heap
    const tall = top - near, wall = smoothstep(0.75, 1.5, tall), high = Math.max(0, tall) * (1 + lerp(0.3, 0.05, wall) * lumps(X * 0.21, 3, Z * 0.21) + lerp(0.22, 0.02, wall) * lumps(X * 0.62, 9, Z * 0.62)), wide = Math.min(0.95, 0.3 + 0.75 * high), deep = Math.min(3.4, 0.45 + 1.9 * high);
    for (let i = 0; i < ROW; i++) {
      const t = HEAPED[i]!, a1 = -0.12 + t * (t < 0 ? wide : deep), round = 1 - Math.abs(t) ** 1.55, y1 = ground(a1) + (high + 0.1) * round - 0.1, face = high - 0.4;
      const a2 = CUT[i]!, y2 = i === 0 ? foot : i < 5 ? near + face * i / 4 : i === 5 ? near + high - 0.14 : i === 6 ? near + high - 0.02 : i === 7 ? near + high : i === 8 ? near + high - 0.06 : i === 9 ? Math.min(near + high - 0.3, (near + high + back) / 2 + 0.2) : i === 10 ? lerp(Math.min(near + high - 0.3, (near + high + back) / 2 + 0.2), back, 0.55) : Math.min(back, near + high - 0.3);
      let a = lerp(a1, a2, wall), y = lerp(y1, y2, wall); const w = [X + ox * a, y0 + y, Z + oz * a] as const, n = lumps(w[0] * 0.95, w[1] * 1.1, w[2] * 0.95) * 0.65 + lumps(w[0] * 2.1 + 40, w[1] * 2.3, w[2] * 2.1) * 0.35, edge = i === 0 || i === ROW - 1 ? 0 : 1;
      // out of the face where it is steep, upwards where it lies: the face of a wall stays nearly smooth, its edge and its back do not
      const rough = edge * lerp(0.3 * Math.min(1, high * 1.4) + 0.03 * round, i < 5 ? 0.05 : i < 8 ? 0.13 : 0.2, wall), steep = i < 5 ? lerp(0.6, 1, wall) : 0; a -= n * rough * steep; y += n * rough * (1 - steep * 0.75);
      point(a, y, wall * (i < 7 ? 1 : 0.2), y - ground(a));
    }
    if (row) for (let i = 0, o = (row - 1) * ROW; i + 1 < ROW; i++) index.push(o + i, o + i + 1, o + ROW + i, o + i + 1, o + ROW + i + 1, o + ROW + i);
  }
  const n = smooth(p, rows); clods(); return [{ material: '', position: new Float32Array(p), normal: new Float32Array(n), uv: new Float32Array(uv), color: null, index: new Uint32Array(index) }, new Uint8Array(extra)];

  /** what fell off: lumps with worn edges, from a hand to a football, most of them sunk in */
  function clods(): void {
    for (let row = 0; row < rows - 1; row++) for (let k = 0; k < 2; k++) {
      place(row); const [x, z, ox, oz, foot, top, back] = v as unknown as [number, number, number, number, number, number, number], near = foot + 0.4, tall = Math.max(0, top - near), X = Math.round((x0 + x) * 8), Z = Math.round((z0 + z) * 8), r = (i: number) => rnd(hash32(X * 2 + k, Z), 71 + i), wall = smoothstep(0.75, 1.5, tall);
      if (r(0) > lerp(0.7, 0.34, wall) * smoothstep(0.02, 0.3, tall)) continue;
      const crumb = r(1) < lerp(0.5, 0.75, wall), size = crumb ? 0.04 + 0.08 * r(2) : (0.08 + 0.17 * r(2) ** 3) * (0.7 + 0.3 * Math.min(1, tall * 1.6)), a = crumb ? -1.35 + 0.6 * r(3) : wall > 0.5 ? -0.42 + 1.1 * r(3) : -0.75 + (0.9 + tall) * r(3), on = row * ROW; let y = lerp(near, back + 0.3, saturateLine(a));
      if (!crumb) { for (let i = 0; i + 1 < ROW; i++) { const q = uv[(on + i) * 2]! - HEAP, s = uv[(on + i + 1) * 2]! - HEAP; if (a >= q && a <= s) { y = lerp(p[(on + i) * 3 + 1]!, p[(on + i + 1) * 3 + 1]!, (a - q) / Math.max(1e-3, s - q)); break; } } }
      const turn = r(4) * Math.PI, c = Math.cos(turn) * size, d = Math.sin(turn) * size, long = 0.8 + 0.6 * r(5), low = 0.7 + 0.35 * r(6), up = y - near, o = p.length / 3;
      for (let i = 0; i < LUMP.length; i += 3) {
        const far = 0.72 + 0.5 * r(10 + i / 3), sx = LUMP[i]! * long * far, sy = LUMP[i + 1]! * low * far, sz = LUMP[i + 2]! * far, nx = LUMP[i]! * c - LUMP[i + 2]! * d, nz = LUMP[i]! * d + LUMP[i + 2]! * c, l = Math.hypot(nx / size, LUMP[i + 1]! + 0.35, nz / size);
        p.push(x + ox * a + sx * c - sz * d, y + sy * size - size * 0.18, z + oz * a + sx * d + sz * c); n.push(nx / size / l, (LUMP[i + 1]! + 0.35) / l, nz / size / l); uv.push(HEAP + a, Math.max(0, up)); extra.push(SNOW, 0, 0, 90);
      }
      for (const i of ROUND) index.push(o + i);
    }
  }
}
/** how far one is from the foot at the road to the ground behind, 0..1 */
const saturateLine = (a: number): number => Math.min(1, Math.max(0, (a + 0.75) / 4.15));
/** normals of a cloth of points, `rows` long and ROW wide, that look away from the road and up */
function smooth(p: readonly number[], rows: number): number[] {
  const n: number[] = [], at = (r: number, i: number) => (Math.min(rows - 1, Math.max(0, r)) * ROW + Math.min(ROW - 1, Math.max(0, i))) * 3;
  for (let r = 0; r < rows; r++) for (let i = 0; i < ROW; i++) {
    const a = at(r - 1, i), b = at(r + 1, i), c = at(r, i - 1), d = at(r, i + 1), ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!, vx = p[d]! - p[c]!, vy = p[d + 1]! - p[c + 1]!, vz = p[d + 2]! - p[c + 2]!;
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = 1 / (Math.hypot(x, y, z) || 1); x *= l; y *= l; z *= l; n.push(x, y, z);
  }
  // both sides of the road have one, so its cloth may be woven the other way round: the ridge looks up
  let up = 0; for (let k = 1; k < n.length; k += 3) up += n[k]!; if (up < 0) for (let k = 0; k < n.length; k++) n[k] = -n[k]!; return n;
}
