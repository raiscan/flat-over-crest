import { lean } from '../../stage/place/earth.ts';

/** how much of a wall is there from metre to metre, so that no edge is quite straight and no side quite flat */
export const hash = (x: number, y: number, z: number): number => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
// Adjacent samples and both sides of a normal share most of their eight corners.
// Remember the argument itself, so a clash only costs another sine.
const keys = new Float64Array(8192).fill(NaN), values = new Float64Array(keys.length);
function corner(x: number, y: number, z: number) {
  const i = (x * 137 + y * 23 + z) & 8191, a = x * 127.1 + y * 311.7 + z * 74.7;
  if (keys[i] !== a) { keys[i] = a; values[i] = hash(x, y, z); }
  return values[i]!;
}
const smooth = (t: number) => t * t * (3 - 2 * t);
function lumps(x: number, y: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = smooth(x - i), v = smooth(y - j), w = smooth(z - k), m = (a: number, b: number, t: number) => a + (b - a) * t, h = (a: number, b: number, c: number) => corner(i + a, j + b, k + c);
  return m(m(m(h(0, 0, 0), h(1, 0, 0), u), m(h(0, 1, 0), h(1, 1, 0), u), v), m(m(h(0, 0, 1), h(1, 0, 1), u), m(h(0, 1, 1), h(1, 1, 1), u), v), w) - 0.5;
}
const bulge = (x: number, y: number, z: number): number => 0.13 * lumps(x / 2.3, y / 1.9, z / 2.3) + 0.040 * lumps(x / 0.7 + 9, y / 0.7, z / 0.7);

export type V3 = [number, number, number];
/** builds one square of the town, near or for afar */
export class Clay {
  p: number[] = []; n: number[] = []; uv: number[] = []; c: number[] = []; x: number[] = []; i: number[] = []; how: [number, number, number] = [0, 255, 0]; what: [number, number, number, number] = [0, 0, 0, 0];
  add(p: V3, n: V3, u: number, v: number, light: number): number { const l = Math.hypot(n[0], n[1], n[2]) || 1; this.p.push(p[0], p[1], p[2]); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.uv.push(u, v); this.c.push(Math.round(255 * Math.max(0, Math.min(1, light))), this.how[0], this.how[1], this.how[2]); this.x.push(this.what[0], this.what[1], this.what[2], this.what[3]); return this.p.length / 3 - 1; }
  /** three corners; which way round they have to go follows from where they look */
  tri(a: number, b: number, c: number) { const { p, n } = this, u = [0, 1, 2].map(k => p[b * 3 + k]! - p[a * 3 + k]!), w = [0, 1, 2].map(k => p[c * 3 + k]! - p[a * 3 + k]!), x = u[1]! * w[2]! - u[2]! * w[1]!, y = u[2]! * w[0]! - u[0]! * w[2]!, z = u[0]! * w[1]! - u[1]! * w[0]!, k = x * (n[a * 3]! + n[b * 3]! + n[c * 3]!) + y * (n[a * 3 + 1]! + n[b * 3 + 1]! + n[c * 3 + 1]!) + z * (n[a * 3 + 2]! + n[b * 3 + 2]! + n[c * 3 + 2]!); if (k < 0) this.i.push(a, c, b); else this.i.push(a, b, c); }
  /** four corners, the first two below, seen from outside from left to right */
  quad(a: number, b: number, c: number, d: number) { this.i.push(a, b, c, a, c, d); }
  face(q: V3[], n: V3, uv: (p: V3) => [number, number], light = 1) { const o = q.map(p => this.add(p, n, ...uv(p), light)); for (let i = 1; i + 1 < o.length; i++) this.tri(o[0]!, o[i]!, o[i + 1]!); }

  body(v: readonly number[], o: number, near: boolean): number {
    const n = v[o]!; let q = o + 1; const P: [number, number][] = []; for (let i = 0; i < n; i++, q += 2) P.push([v[q]!, v[q + 1]!]);
    const [low, H, slope, swell, rim, round, hand, earth, seed, lime, blue, band, top, joined, hangs] = v.slice(q, q + 15) as [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number]; q += 15; const hidden = v.slice(q, q + n); q += n; const holes: number[][] = []; for (let m = v[q++]!; m > 0; m--, q += 5) holes.push(v.slice(q, q + 5) as number[]);
    this.how = [Math.min(255, Math.round(lime / 0.05)), band < 0 ? 255 : band, Math.min(255, Math.round(top / 0.08))]; this.what = [earth, hand | blue << 1, Math.round(seed * 255) & 255, Math.min(255, Math.round(H / 0.08))];
    // the sides, and how far the way round the house turns to the left before each of them; outside lies on the right of the way
    const side = P.map((a, i) => { const b = P[(i + 1) % n]!, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return { dx: dx / l, dz: dz / l, l, nx: -dz / l, nz: dx / l }; }), was_ = (i: number) => side[(i + n - 1) % n]!, turn = side.map((s, i) => Math.atan2(was_(i).dz * s.dx - was_(i).dx * s.dz, was_(i).dx * s.dx + was_(i).dz * s.dz));
    /** metres that a round corner takes of both its sides */ const cut = turn.map((t, i) => near && t > 0.42 ? Math.min(round * Math.tan(t / 2), 0.42 * Math.min(side[i]!.l, was_(i).l)) : 0);
    /** one line from the foot to the roof: where it stands, the way in which the wall leans back there, which way it looks, metres round the house, light */
    interface Post { x: number; z: number; ox: number; oz: number; nx: number; nz: number; u: number; light: number; side: number; at: number; /** the next one stands on the same spot */ same: boolean }
    const ring: Post[] = []; const half = n / 2, upright = (i: number) => !!joined && (i === half - 1 || i === n - 1); const /** sides that anybody ever sees from nearby: the front, and all of what stands free and has windows */ seen = (i: number) => !hidden[i] && (joined ? i < half - 1 : holes.length > 0); let U = 0, arc0 = 0; for (let i = 0; i < n; i++) {
      const s = side[i]!, a = P[i]!, j = (i + 1) % n, { nx, nz } = s; if (cut[i]) {
        const t = turn[i]!, r = cut[i]! / Math.tan(t / 2), steps = t > 1 ? 4 : 2, cx = a[0] + s.dx * cut[i]! - nx * r, cz = a[1] + s.dz * cut[i]! - nz * r; if (!i) arc0 = r * t / steps;
        for (let k = 1; k < steps; k++) { const ang = -t * (1 - k / steps), c = Math.cos(ang), d = Math.sin(ang), X = nx * c + nz * d, Z = nz * c - nx * d; const o = upright(i) ? was_(i) : upright((i + n - 1) % n) ? s : null; ring.push({ x: cx + X * r, z: cz + Z * r, ox: o ? o.nx : X, oz: o ? o.nz : Z, nx: X, nz: Z, u: U + r * t * k / steps, light: joined ? 0.55 : 0.95, side: -1, at: 0, same: false }); } U += r * t;
      }
      const from = cut[i]!, to = s.l - cut[j]!, mine = near && !hidden[i] ? holes.filter(h => h[0] === i) : [], marks = [from, to, ...mine.flatMap(h => [h[1]! - h[3]! / 2, h[1]! + h[3]! / 2])].sort((x, y) => x - y), list: number[] = []; for (const m of marks) { const last = list[list.length - 1]; if (last === undefined) { list.push(m); continue; } if (m - last < 0.02) continue; const parts = near && seen(i) ? Math.ceil((m - last) / 1.9) : 1; for (let e = 1; e <= parts; e++) list.push(last + (m - last) * e / parts); }
      list.forEach((at, k) => { let ox = nx, oz = nz, X = nx, Z = nz; for (const [here, c] of [[k === 0, i], [k === list.length - 1, j]] as const) if (here && !cut[c]) { const other = c === i ? was_(i) : side[j]!, w = turn[c]!, more = 1 / Math.max(0.5, Math.cos(w / 2)) / 2 / Math.max(0.5, Math.cos(w / 2)); ox = (nx + other.nx) * more; oz = (nz + other.nz) * more; if (Math.abs(w) < 0.42) { X = nx + other.nx; Z = nz + other.nz; } }
        if (upright(i)) { const f = Math.max(0, Math.min(1, (at - from) / Math.max(1e-3, to - from))), p = was_(i), q2 = side[j]!; ox = p.nx * (1 - f) + q2.nx * f; oz = p.nz * (1 - f) + q2.nz * f; }
        ring.push({ x: a[0] + s.dx * at, z: a[1] + s.dz * at, ox, oz, nx: X, nz: Z, u: U + at - from, light: joined && (at - from < 0.4 || to - at < 0.4) ? 0.72 : 1, side: i, at, same: k === list.length - 1 && !cut[j] }); }); U += to - from;
    }
    const m = ring.length, wrap = !!cut[0], next = (k: number) => k + 1 < m ? k + 1 : wrap ? 0 : -1; if (m < 3) return q;
    // the way up: below the ground, the swollen foot, the edges of the holes, and the top
    const edges = holes.flatMap(h => [h[2]!, h[2]! + h[4]!]), ys: number[] = hangs ? [0] : [-0.8, 0]; if (near) { const want = [...edges, ...(hangs ? [] : [0.16, 0.5]), H - 0.16]; if (joined || holes.length) for (let y = 1.6; y < H - 0.8; y += 1.9) want.push(y); want.sort((a, b) => a - b); for (const y of want) { const last = ys[ys.length - 1]!, hard = edges.includes(y); if (y - last < 0.004 || !hard && y - last < 0.12) continue; if (y - last < 0.12 && ys.length > 2 && !edges.includes(last)) ys.pop(); ys.push(y); } } else ys.push(H);
    const roof = H - rim, thick = 0.34, wave = (x: number, z: number) => near ? 0.13 * lumps(x / 1.7, 3.3, z / 1.7) : 0;
    const place = (r: Post, y: number, inward = 0): V3 => { const d = (near && y > -0.5 ? bulge(r.x, low + y, r.z) * (inward ? 0.3 : 1) : 0) - lean(y, slope, swell) - inward; return [r.x + r.ox * d, low + y, r.z + r.oz * d]; };
    const dir = (r: Post, y: number): V3 => { if (!near) return [r.nx, slope, r.nz]; const e = 0.22, tx = -r.nz, tz = r.nx, at = (a: number, b: number) => bulge(r.x + tx * a, low + y + b, r.z + tz * a), du = (at(e, 0) - at(-e, 0)) / (2 * e), dv = (at(0, e) - at(0, -e) - lean(y + e, slope, swell) + lean(Math.max(0, y - e), slope, swell)) / (2 * e); return [r.nx - tx * du, -dv, r.nz - tz * du]; };
    const dark = (y: number) => hangs ? 1 : y < 0.02 ? 0.40 : y < 0.3 ? 0.66 : y < 0.7 ? 0.88 : 1, rows = ys.length, column = (r: Post, u: number) => ys.map(y => this.add(place(r, y), dir(r, y), u, y, r.light * dark(y)));
    const grid = ring.map(r => column(r, r.u)), /** the first post once more, a whole way round later: it needs another place in the picture */ again = wrap ? column(ring[0]!, U + arc0) : [];
    for (let k = 0; k < m; k++) { const r = ring[k]!, j = next(k); if (r.same || j < 0) continue; const f = ring[j]!, right = j ? grid[j]! : again; if (r.side >= 0 && r.side === f.side && hidden[r.side]) continue;
      for (let y = 0; y + 1 < rows; y++) if (!(near && r.side >= 0 && r.side === f.side && holes.some(h => h[0] === r.side && r.at > h[1]! - h[3]! / 2 - 0.02 && f.at < h[1]! + h[3]! / 2 + 0.02 && ys[y]! > h[2]! - 0.01 && ys[y + 1]! < h[2]! + h[4]! + 0.01))) this.quad(grid[k]![y]!, right[y]!, right[y + 1]!, grid[k]![y + 1]!); }
    // the edge of the roof is a thing with a top, and behind it lies the roof
    const flat_ = rim < 0.05, lip: [y: number, inward: number, side: number, up: number, light: number][] = flat_ ? [[H, 0.05, 0.7, 0.9, 1], [H + 0.02, 0.22, 0.1, 1, 1]] : near ? [[H - 0.05, 0.02, 0.8, 0.4, 1], [H, 0.10, 0.3, 1, 1], [H, thick - 0.10, -0.3, 1, 1], [H - 0.06, thick, -0.9, 0.4, 1], [roof, thick + 0.05, -1, 0.1, 0.6]] : [[H, thick, 0, 1, 1], [roof, thick, -1, 0.05, 0.6]];
    let below = grid.map(c => c[rows - 1]!), belowAgain = again[rows - 1] ?? -1; const inner: V3[] = []; lip.forEach(([y, inward, out, up, light], e) => {
      const last = e === lip.length - 1, at = (r: Post): V3 => { const p = place(r, y, inward); if (!last || flat_) p[1] += wave(r.x, r.z); return p; }, put = (r: Post, u: number) => this.add(at(r), [r.nx * out, up, r.nz * out], u, y + (e > 1 ? inward : 0), light); if (last) for (const r of ring) inner.push(at(r));
      const now = ring.map(r => put(r, r.u)), nowAgain = wrap ? put(ring[0]!, U + arc0) : -1; for (let k = 0; k < m; k++) { const j = next(k); if (j < 0 || ring[k]!.same && near) continue; if (ring[k]!.same) { this.i.push(below[k]!, now[j]!, now[k]!); continue; } this.quad(below[k]!, j ? below[j]! : belowAgain, j ? now[j]! : nowAgain, now[k]!); } below = now; belowAgain = nowAgain;
    });
    const fan = (ps: V3[], y: number, light: number, edge: number) => { let x = 0, z = 0, h = 0; for (const p of ps) { x += p[0]; z += p[2]; h += p[1]; } const up = y > 0 ? 1 : -1, mid = this.add([x / m, h / m, z / m], [0, up, 0], x / m, Math.max(1.5, y), light), rim_ = ps.map(p => this.add(p, [0, up, 0], p[0] + p[2] * 0.3, Math.max(1.5, y), edge)); for (let k = 0; k < m; k++) { const a = rim_[k]!, b = rim_[(k + 1) % m]!; if (up > 0) this.i.push(a, b, mid); else this.i.push(b, a, mid); } };
    fan(inner, roof, 1, 0.72); if (hangs) fan(ring.map(r => place(r, 0)), -1, 0.4, 0.5); return q;
  }
  /** a wall with an arch in it */
  arch(v: readonly number[], o: number, near: boolean): number {
    const [x, z, low, yaw, wide, high, thick, half, up, earth, seed, pointed, band] = v.slice(o, o + 13) as number[], c = Math.cos(yaw!), s = Math.sin(yaw!), w = wide! / 2, l = thick! / 2; this.how = [0, band! < 0 ? 255 : band!, Math.round((high! - 0.25) / 0.08)]; this.what = [earth!, 0, Math.round(seed! * 255) & 255, Math.min(255, Math.round(high! / 0.08))];
    const at = (a: number, h: number, b: number): V3 => { const d = near ? bulge(x! + a, low! + h, z! + b) * 0.6 : 0; return [x! + c * (a + (Math.abs(a) >= w ? d : 0)) - s * b, low! + h, z! - s * a - c * (b + Math.sign(b) * d)]; }, dir = (a: number, h: number, b: number): V3 => [c * a - s * b, h, -s * a - c * b];
    const N = near ? 16 : 6, line: [number, number][] = [[-half!, -0.6], [-half!, 0.3], [-half!, up! * 0.6]]; for (let i = 0; i <= N; i++) { const t = i / N; if (pointed) { const R = half! * 1.5, d = R - half!, topA = Math.acos(d / R), right = t > 0.5, f = right ? (1 - t) * 2 : t * 2, a = topA * f, px = R * Math.cos(a) - d, py = R * Math.sin(a); line.push([right ? px : -px, up! + py]); } else { const a = Math.PI * t; line.push([-half! * Math.cos(a), up! + half! * Math.sin(a)]); } } line.push([half!, up! * 0.6], [half!, 0.3], [half!, -0.6]);
    const outer = line.map(([a, h], i): [number, number] => i < 3 ? [-w, h] : i > line.length - 4 ? [w, h] : (() => { const cy = up!, dx = a, dy = h - cy + 0.001, k = Math.min(Math.abs(dx) > 1e-4 ? w / Math.abs(dx) : 1e9, dy > 1e-4 ? (high! - cy) / dy : 1e9); return [dx * k, cy + dy * k]; })()); // rays from the middle of the arch to the edge of the wall
    for (const sx of [-1, 1]) { let best = 3, far = 1e9; for (let i = 3; i < line.length - 3; i++) { const e = Math.hypot(outer[i]![0] - sx * w, outer[i]![1] - high!); if (e < far) { far = e; best = i; } } outer[best] = [sx * w, high!]; }
    const mid = line.map(([a, h], i): [number, number] => [(a + outer[i]![0]) / 2, (h + outer[i]![1]) / 2]), rows = near ? [line, mid, outer] : [line, outer], shade = (a: number, h: number, r: number) => (h < 0.1 ? 0.45 : h < 0.5 ? 0.75 : 1) * (r ? 1 : 0.92);
    for (const e of [1, -1]) { const g = rows.map((row, r) => row.map(([a, h]) => this.add(at(a, h, e * l), dir(0, 0, e), a * e, h, shade(a, h, r)))); for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i + 1 < line.length; i++) { const [a, b, d, f] = [g[r]![i]!, g[r]![i + 1]!, g[r + 1]![i + 1]!, g[r + 1]![i]!]; this.tri(a, b, d); this.tri(a, d, f); } }
    { const runs = [0]; for (let i = 1; i < line.length; i++) runs.push(runs[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1])); const whole = runs[runs.length - 1]!, g = line.map(([a, h], i): [number, number] => { const [pa, ph] = line[Math.max(0, i - 1)]!, [na, nh] = line[Math.min(line.length - 1, i + 1)]!, nn = dir(nh - ph, pa - na, 0), up2 = Math.min(runs[i]!, whole - runs[i]!) - 0.6, li = h < 0.1 ? 0.5 : 0.78; return [this.add(at(a, h, -l), nn, -l, up2, li), this.add(at(a, h, l), nn, l, up2, li)]; }); for (let i = 0; i + 1 < g.length; i++) { this.tri(g[i]![0], g[i]![1], g[i + 1]![1]); this.tri(g[i]![0], g[i + 1]![1], g[i + 1]![0]); } }
    this.face([at(-w, high!, -l), at(w, high!, -l), at(w, high!, l), at(-w, high!, l)], [0, 1, 0], p => [p[0], high!]); for (const e of [1, -1]) this.face(e > 0 ? [at(w, -0.6, -l), at(w, -0.6, l), at(w, high!, l), at(w, high!, -l)] : [at(-w, -0.6, l), at(-w, -0.6, -l), at(-w, high!, -l), at(-w, high!, l)], dir(e, 0, 0), p => [p[0] + p[2], p[1] - low!]);
    return o + 13;
  }
  dome(v: readonly number[], o: number, near: boolean): number {
    const [x, z, low, r, high, earth, seed] = v.slice(o, o + 7) as number[]; this.how = [0, 255, 0]; this.what = [earth!, 0, Math.round(seed! * 255) & 255, 255]; const N = near ? 22 : 10, R = near ? 8 : 4, g: number[][] = [];
    for (let j = 0; j <= R; j++) { const b = j / R * Math.PI / 2, row: number[] = []; for (let i = 0; i <= N; i++) { const a = -i / N * 2 * Math.PI, k = Math.cos(b) ** 0.92, d = near ? 1 + bulge(Math.cos(a) * 3 + x!, j, Math.sin(a) * 3) * 0.25 : 1; row.push(this.add([x! + Math.cos(a) * r! * k * d, low! + Math.sin(b) * high!, z! + Math.sin(a) * r! * k * d], [Math.cos(a) * k / r!, Math.sin(b) / high!, Math.sin(a) * k / r!], -a * r!, 3 + b * r!, j ? 1 : 0.6)); } g.push(row); }
    for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) this.quad(g[j]![i]!, g[j]![i + 1]!, g[j + 1]![i + 1]!, g[j + 1]![i]!); return o + 7;
  }
  stairs(v: readonly number[], o: number, near: boolean): number {
    const [x, z, low, yaw, wide, long, high, earth, seed] = v.slice(o, o + 9) as number[], c = Math.cos(yaw!), s = Math.sin(yaw!), w = wide! / 2; this.how = [0, 255, 0]; this.what = [earth!, 0, Math.round(seed! * 255) & 255, 255];
    const at = (a: number, h: number, b: number): V3 => [x! + c * a - s * b, low! + h, z! - s * a - c * b], dir = (a: number, h: number, b: number): V3 => [c * a - s * b, h, -s * a - c * b], n = near ? Math.max(2, Math.round(high! / 0.24)) : 4, uv = (p: V3): [number, number] => [(p[0] - x!) * -s - (p[2] - z!) * c, p[1] - low!];
    for (let i = 0; i < n; i++) { const b0 = long! * i / n, b1 = long! * (i + 1) / n, h0 = high! * i / n, h1 = high! * (i + 1) / n, j = near ? 0.03 : 0; this.face([at(-w, h0, b0), at(w, h0, b0), at(w, h1 - j, b0 + 0.012), at(-w, h1 - j, b0 + 0.012)], dir(0, 0.1, -1), p => [p[0] + p[2], p[1] - low!], 0.8); if (j) this.face([at(-w, h1 - j, b0 + 0.012), at(w, h1 - j, b0 + 0.012), at(w, h1, b0 + 0.05), at(-w, h1, b0 + 0.05)], dir(0, 0.7, -0.7), uv); this.face([at(-w, h1, b0 + (j ? 0.05 : 0)), at(w, h1, b0 + (j ? 0.05 : 0)), at(w, h1, b1), at(-w, h1, b1)], [0, 1, 0], p => [p[0], p[2]], 0.85);
      for (const e of [1, -1]) this.face(e > 0 ? [at(w, -0.5, b0), at(w, -0.5, b1), at(w, h1, b1), at(w, h1, b0)] : [at(-w, -0.5, b1), at(-w, -0.5, b0), at(-w, h1, b0), at(-w, h1, b1)], dir(e, 0, 0), uv, 0.9); }
    this.face([at(w, -0.5, long!), at(-w, -0.5, long!), at(-w, high!, long!), at(w, high!, long!)], dir(0, 0, 1), p => [p[0] + p[2], p[1] - low!]); return o + 9;
  }
  make(v: readonly number[], near: boolean): this { for (let o = 0; o < v.length;) { const kind = v[o++]!; o = kind === 0 ? this.body(v, o, near) : kind === 1 ? this.arch(v, o, near) : kind === 2 ? this.dome(v, o, near) : this.stairs(v, o, near); } return this; }
}

export interface Plot { paths: readonly number[][]; fine: boolean }
function shape(paths: readonly number[][], near: boolean) {
  const c = new Clay(); for (const v of paths) c.make(v, near);
  // Only once the kit arrives do we know the exact centre. Keep the positions in doubles until then.
  return { p: new Float64Array(c.p), normal: new Float32Array(c.n), uv: new Float32Array(c.uv), color: new Uint8Array(c.c), index: new Uint32Array(c.i), extra: new Uint8Array(c.x) };
}
export type Wall = ReturnType<typeof shape>;
export function buildWalls({ paths, fine }: Plot): Wall[] {
  return fine ? [shape(paths, true), shape(paths, false)] : [shape(paths, false)];
}
