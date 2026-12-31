/**
 * Makes hand.json, the hand the game keeps, out of the detailed one of hand.py: bun art/props/people/thin.ts DETAILED.json [OUT.json]
 *
 * Corners go one at a time, always the one that is missed least in all the grips of src/gfx/props/grip.ts at once; every corner that stays is
 * one of the old ones. A row of hand.json is a corner: place, normal, two joints, the share of the second and the share of the forearm
 * (0 to 255), place in the picture of the skin. Then come the triangles for near by and those for a little further away.
 */
import { bent, Grip } from '../../../src/gfx/props/grip.ts';

const [from, to = import.meta.dir + '/hand.json'] = process.argv.slice(2);
const high = await Bun.file(from).json() as { position: number[][]; weights: number[][]; fore: number[]; quads: number[][]; uv: number[][][] };
const { hypot, max, min, round, atan2, cos, sin, PI } = Math, n = high.position.length;

/** At most two joints to a corner. The forearm counts as palm. */
const joints = high.weights.map((w, i) => {
  const [a, b] = w.map((share, j) => ({ share, j })).sort((p, q) => q.share - p.share);
  return high.fore[i] > .5 || a.share < .02 ? [0, 0, 0] : [a.j, b.j, b.share / (a.share + b.share)];
});
/** The hand at rest and in every grip, in millimetres. */
const shapes = [null, ...bent].map(m => {
  const out = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) for (let r = 0; r < 3; r++) {
    const [x, y, z] = high.position[i], [a, b, t] = joints[i], at = (j: number) => m![j*12+r*4]*x + m![j*12+r*4+1]*y + m![j*12+r*4+2]*z + m![j*12+r*4+3];
    out[i*3+r] = 1e3 * (m ? at(a)*(1-t) + at(b)*t : high.position[i][r]);
  }
  return out;
});

// A corner of the picture is a wedge: a corner of the hand together with its place on the skin.
const wedges: { v: number; uv: number[] }[] = [], known = new Map<string, number>();
const wedge = (v: number, uv: number[]) => { const key = [v, ...uv].join(); let w = known.get(key); if (w === undefined) { known.set(key, w = wedges.length); wedges.push({ v, uv }); } return w; };
const V = (w: number) => wedges[w].v;
interface Face { w: number[]; gone?: boolean }
const faces: Face[] = [], around = Array.from({ length: n }, () => new Set<Face>());
high.quads.forEach((q, i) => {
  if (q.every(v => high.position[v][1] < -.047)) return; // of the forearm only a stub stays
  const far = (a: number, b: number) => shapes.reduce((s, p) => s + hypot(p[a*3]-p[b*3], p[a*3+1]-p[b*3+1], p[a*3+2]-p[b*3+2]), 0);
  for (const cut of q.length < 4 ? [[0,1,2]] : far(q[0],q[2]) > far(q[1],q[3]) ? [[0,1,3],[1,2,3]] : [[0,1,2],[0,2,3]]) {
    const f = { w: cut.map(k => wedge(q[k], high.uv[i][k])) };
    faces.push(f); for (const k of cut) around[q[k]].add(f);
  }
});

/** Normal and size of a triangle. */
const plane = (p: Float64Array, [a, b, c]: number[]) => {
  const d = (i: number, k: number) => p[i*3+k] - p[a*3+k], x = d(b,1)*d(c,2)-d(b,2)*d(c,1), y = d(b,2)*d(c,0)-d(b,0)*d(c,2), z = d(b,0)*d(c,1)-d(b,1)*d(c,0), l = hypot(x,y,z) || 1e-9;
  return [x/l, y/l, z/l, l/2];
};
const normal = new Float64Array(n * 3);
for (const q of high.quads) for (let k = 2; k < q.length; k++) { const [x, y, z, size] = plane(shapes[0], [q[0],q[k-1],q[k]]); for (const v of [q[0],q[k-1],q[k]]) { normal[v*3] += x*size; normal[v*3+1] += y*size; normal[v*3+2] += z*size; } }

// How far a corner would miss the planes that once met there, for each shape (quadric error).
const errors = shapes.map(() => new Float64Array(n * 10));
const add = (e: Float64Array, v: number, p: number[], k: number) => { for (let i = 0, o = v*10; i < 4; i++) for (let j = i; j < 4; j++) e[o++] += k*p[i]*p[j]; };
const off = (e: Float64Array, v: number, x: number, y: number, z: number) => {
  const o = v*10; return e[o]*x*x + 2*e[o+1]*x*y + 2*e[o+2]*x*z + 2*e[o+3]*x + e[o+4]*y*y + 2*e[o+5]*y*z + 2*e[o+6]*y + e[o+7]*z*z + 2*e[o+8]*z + e[o+9];
};
const sides = new Map<string, number>(), rim = new Set<number>();
for (const f of faces) {
  const t = f.w.map(V);
  shapes.forEach((p, g) => { const [x, y, z, size] = plane(p, t), d = -(x*p[t[0]*3] + y*p[t[0]*3+1] + z*p[t[0]*3+2]); for (const v of t) add(errors[g], v, [x,y,z,d], size/3); });
  for (let k = 0; k < 3; k++) { const key = [t[k], t[(k+1)%3]].sort().join(); sides.set(key, (sides.get(key) ?? 0) + 1); }
}
for (const [key, count] of sides) if (count === 1) for (const v of key.split(',')) rim.add(+v);
/** People look at the ends of the fingers more than at the wrist. */
const weight = joints.map(([a, b, t], i) => { const j = t > .5 ? b : a; return !j ? high.position[i][1] < -.004 ? .25 : 1 : (j-1)%3 === 2 ? 1.9 : 1.4; });
const miss = (u: number, v: number) => {
  let s = 0, l = 0; shapes.forEach((p, g) => s += off(errors[g], u, p[v*3], p[v*3+1], p[v*3+2]));
  for (const p of [shapes[0], shapes[1 + Grip.Fist]]) l += hypot(p[u*3]-p[v*3], p[u*3+1]-p[v*3+1], p[u*3+2]-p[v*3+2]);
  return (s/shapes.length + l*l*.012) * weight[u];
};

const ring = (u: number) => new Set([...around[u]].flatMap(f => f.w.map(V)).filter(v => v !== u));
let least = 10;
/** Which wedge takes over from each one of u when it moves to v, or nothing when that would tear the skin or fold it over. */
function heirs(u: number, v: number) {
  if (rim.has(u) && (!rim.has(v) || rim.size <= least)) return;
  const a = ring(u), b = ring(v), both = [...a].filter(x => b.has(x)).length, heir = new Map<number, number>();
  if (both !== (rim.has(u) && rim.has(v) ? 1 : 2)) return;
  for (const f of around[u]) { const mine = f.w.find(w => V(w) === u)!, next = f.w.find(w => V(w) === v); if (next === undefined) continue; if ((heir.get(mine) ?? next) !== next) return; heir.set(mine, next); }
  for (const f of around[u]) {
    if (!heir.has(f.w.find(w => V(w) === u)!)) return;
    const old = f.w.map(V), t = old.map(x => x === u ? v : x); if (old.includes(v)) continue;
    for (const p of shapes) {
      const A = plane(p, old), B = plane(p, t); if (A[0]*B[0] + A[1]*B[1] + A[2]*B[2] < (p === shapes[0] ? .35 : .12)) return;
      if (p === shapes[0] && B[3] < .035 * max(...[0,1,2].map(k => hypot(...[0,1,2].map(c => p[t[k]*3+c] - p[t[(k+1)%3]*3+c]))))**2) return; // a sliver
    }
  }
  return heir;
}
const best = new Map<number, { v: number; cost: number }>();
const look = (u: number) => { best.delete(u); for (const v of ring(u)) { const cost = miss(u, v); if (cost < (best.get(u)?.cost ?? Infinity) && heirs(u, v)) best.set(u, { v, cost }); } };
const left = () => faces.filter(f => !f.gone);
/** Takes one corner of these away. */
function thin(of: (u: number) => boolean) {
  for (;;) {
    let u = -1, cost = Infinity; for (const [k, b] of best) if (b.cost < cost && of(k)) { cost = b.cost; u = k; }
    if (u < 0) throw Error('nothing more to take away');
    const { v } = best.get(u)!, heir = heirs(u, v); if (!heir) { look(u); continue; }
    const near = ring(u);
    for (const f of [...around[u]]) {
      if (f.w.some(w => V(w) === v)) { f.gone = true; for (const w of f.w) around[V(w)].delete(f); }
      else { f.w = f.w.map(w => V(w) === u ? heir.get(w)! : w); around[v].add(f); }
    }
    errors.forEach(e => { for (let k = 0; k < 10; k++) e[v*10+k] += e[u*10+k]; });
    around[u].clear(); best.delete(u); rim.delete(u); for (const x of new Set([...near, ...ring(v)])) look(x); return;
  }
}
for (const u of new Set(faces.flatMap(f => f.w.map(V)))) look(u);
while (rim.size > least) thin(u => rim.has(u));

/**
 * The open end becomes the ring the bare arm stops at (tailor.ts): the same ten corners round the forearm, a hair inside of it, so that
 * nobody sees where one begins and the other ends.
 */
const F = [-.0796, .9958, -.0452], S = [.99682, .07952, -.00361], X = [F[1]*S[2]-F[2]*S[1], F[2]*S[0]-F[0]*S[2], F[0]*S[1]-F[1]*S[0]];
const dot = (v: number, w: number[]) => high.position[v].reduce((s, c, k) => s + c*w[k], 0), slot = (k: number) => (k*36 - 148) * PI/180;
const end = [...rim].map(v => ({ v, a: atan2(dot(v, X), dot(v, S)) })).sort((p, q) => p.a - q.a), wrap = (a: number) => atan2(sin(a), cos(a));
const turn = end.map((_, r) => end.reduce((s, q, k) => s + wrap(q.a - slot(k+r))**2, 0)), first = turn.indexOf(min(...turn)), cuff = new Map(end.map(({ v }, k) => [v, slot(k+first)]));

const cuts: Record<string, number[][]> = {};
for (const [name, triangles, open] of [['near', 520, 10], ['middle', 131, 6]] as const) { least = open; while (left().length > triangles) thin(() => true); cuts[name] = left().map(f => f.w); }
const own = [...new Set(cuts.near.flat())].sort((a, b) => a - b), number = new Map(own.map((w, i) => [w, i])), fine = (x: number, k = 1e5) => round(x*k)/k;
const rows = own.map(w => {
  const { v, uv } = wedges[w], [a, b, t] = joints[v], angle = cuff.get(v), l = hypot(...normal.subarray(v*3, v*3+3));
  const out = [0,1,2].map(k => angle === undefined ? 0 : cos(angle)*S[k] + sin(angle)*X[k]);
  const place = [0,1,2].map(k => angle === undefined ? high.position[v][k] : -.0515*F[k] + .0262*out[k]), way = [0,1,2].map(k => angle === undefined ? normal[v*3+k]/l : (out[k] + .08*F[k])/hypot(1, .08));
  return [...place.map(x => fine(x)), ...way.map(x => fine(x, 1e4)), a, b, round(t*255), angle === undefined ? round(high.fore[v]*255) : 255, ...uv.map(x => fine(x, 1e6))];
});
const lines = (list: number[][], per: number) => Array.from({ length: Math.ceil(list.length/per) }, (_, i) => '  ' + list.slice(i*per, i*per+per).map(x => JSON.stringify(x)).join(',')).join(',\n');
const cut = (name: string) => cuts[name].map(f => f.map(w => number.get(w)!));
await Bun.write(to, `{"corners": [\n${lines(rows, 2)}],\n"near": [\n${lines(cut('near'), 12)}],\n"middle": [\n${lines(cut('middle'), 12)}]}\n`);
console.log(rows.length, 'corners,', cuts.near.length, 'and', cuts.middle.length, 'triangles; the end turned by', first, 'and at most', round(max(...end.map((q, k) => Math.abs(wrap(q.a - slot(k+first)))))*180/PI), 'degrees');
