import { Hit, type PropPlacement, type StageSpec } from '../../contracts.ts';
import { clamp } from '../../shared/mathx.ts';
import { Rng } from '../../shared/rng.ts';
import { datan2, dcos, dsin } from '../dmath.ts';
import { sp, type Species } from '../kinds.ts';
import type { Kit } from '../props.ts';

/** the plants of Hanamori; sizes as art/place_sakura/trees.py makes them */
export const PLANT = {
  spread: sp('sakura_spread_01', 2, 0.86, 1.14, 0.33, 9.4), round: sp('sakura_spread_02', 2, 0.84, 1.12, 0.25, 8.1), wild: sp('sakura_wild_01', 1.4, 0.8, 1.15, 0.24, 12.5), weep: sp('sakura_weep_01', 0.25, 0.9, 1.12, 0.34, 7.6),
  cedar: sp('cedar_01', 3, 0.84, 1.14, 0.34, 23.5), cedar2: sp('cedar_02', 2.6, 0.84, 1.14, 0.26, 18.5), bamboo: sp('bamboo_01', 2, 0.84, 1.12, 0.6, 12.5, 0.05), bamboo2: sp('bamboo_02', 1.6, 0.84, 1.12, 0.5, 10.5, 0.07),
  sasa: sp('sasa', 2, 0.75, 1.25, 0, 0.62, 0.06), nanohana: sp('nanohana', 1, 0.8, 1.25, 0, 0.82, 0.08), azalea: sp('azalea', 1, 0.75, 1.3, 0, 0.72, 0.03), tea: sp('tea', 1, 0.94, 1.06, 0, 0.8, 0),
};

/** by day the road leaves through an avenue and ends in the village; in the evening it leaves the village and ends under the red gates */
const evening = (spec: StageSpec) => spec.look === 'sakura_lantern';
const villageAt = (spec: StageSpec, L: number): [number, number] => evening(spec) ? [4, 196] : [L - 224, L + 92];
const avenueAt = (spec: StageSpec, L: number): [number, number] => evening(spec) ? [L - 150, L + 70] : [-12, 214];
/** where the hillside is levelled for a village street and for rows of old trees: side, from, to, metres */
export function terraces(spec: StageSpec, L: number): [side: number, from: number, to: number, wide: number][] {
  const [a, b] = villageAt(spec, L), [c, d] = avenueAt(spec, L); return [-1, 1].flatMap(side => [[side, a, b, 11.5], [side, c, d, 4.6]] as [number, number, number, number][]);
}

/** Everything people brought to these hills in a thousand years, and the trees they planted beside it. */
export function dress(k: Kit, when: 'first' | 'last'): void {
  const { L, spec, rng, track, ground, carver: c, out, props, zones, bends, at, half, ix, add, run, clearRun, solidRun, free, take, clearOf, onBranch, wetAt } = k, road = track.road, dusk = evening(spec), calm = c.calm;
  /** the ground e metres beyond the edge of the road, and how much higher than the road it is */
  const by = (s: number, side: number, e: number) => at(s, side * (half(s, side) + e)), rise = (s: number, side: number, e: number) => by(s, side, e).y - road.y[ix(s)];
  /** how the road bends there, seen from this side: > 0 one stands outside the bend, < 0 inside */
  const outer = (s: number, side: number) => road.k[ix(s)] * side, winding = (s0: number, s1: number) => { let most = 0; for (let s = s0; s <= s1; s += 2) most = Math.max(most, Math.abs(road.k[ix(s)])); return most; };
  const facing = (s: number, side: number) => at(s, 0).psi + (side * Math.PI) / 2, coming = (s: number) => at(s, 0).psi + Math.PI;
  const own = (name: string, s: number, side: number, e: number, yaw: number, extra: Partial<PropPlacement> = {}, clear = 1.2) => add(`own:${name}`, s, side * (half(s, side) + e), yaw, extra, clear);
  const loose = (name: string, x: number, z: number, yaw: number, s: number, side: number, extra: Partial<PropPlacement> = {}): PropPlacement => { const q: PropPlacement = { type: `own:${name}`, x, y: ground.height(x, z), z, yaw, s, d: side * 20, seed: rng.int(0, 65535), ...extra }; props.push(q); return q; };
  /** a run of pieces beside the road. They look at it: on the right the path follows the road, on the left it comes back */
  const line = (name: string, path: number[], s: number, side: number, extra: Partial<PropPlacement> = {}) => { const p: number[] = []; for (let i = 0; i < path.length; i += 3) { const o = side < 0 ? path.length - 3 - i : i; p.push(path[o], path[o + 1], path[o + 2]); } const m = 3 * ((path.length / 3) >> 1); props.push({ type: `own:${name}`, x: path[m], y: path[m + 1], z: path[m + 2], yaw: at(s, 0).psi, s, d: side * (half(s, side) + 1), path: p, seed: rng.int(0, 65535), ...extra }); };

  const size = (q: Species) => rng.range(q.scale[0], q.scale[1]);
  const tree = (q: Species, x: number, z: number, big: number, room: number, lx = 0, lz = 0) => {
    const y = ground.height(x, z); out.add(q, x, y - 0.08, z, rng.next() * 6.2832, big, lx, lz, rng.next()); if (room > 0) zones.push({ x, z, r: room }); if (q.radius > 0 && clearOf(x, z) < 22) out.circle(x, z, q.radius * big, y + q.height * big, Hit.Tree);
  };
  const beside = (q: Species, s: number, side: number, e: number, big: number, room = 2.4): boolean => { const p = by(s, side, e), up = p.y - road.y[ix(s)]; if (clearOf(p.x, p.z) < Math.min(2.3, e - 0.4) || up < -2.4 || up > 3.4 || onBranch(p.x, p.z, 2.4) || wetAt(p.x, p.z) > 0.6 || props.some(o => !o.path && (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < 4)) return false; tree(q, p.x, p.z, big, room); return true; };
  const post = (name: string, s: number, side: number, e: number, yaw: number, r: number, extra: Partial<PropPlacement> = {}, kind: number = Hit.Post) => { const p = own(name, s, side, e, yaw, extra, 1); out.circle(p.x, p.z, r, p.y + 2.2, kind as 4); return p; };
  /** old cherries in a row. Where a car may run wide they stand further back, and on the inside of a bend they would hide the road */
  const row = (s0: number, s1: number, side: number, step: number, e: number) => {
    for (let s = s0 + rng.range(0, step * 0.4); s <= s1; s += step * rng.range(0.9, 1.14)) { const o = outer(s, side); if (o < -0.008) continue; const q = rng.chance(0.62) ? PLANT.spread : rng.chance(0.8) ? PLANT.round : PLANT.wild; beside(q, s, side, e + (o > 0.012 ? 2.8 : 0) + rng.range(-0.15, 0.55), rng.range(0.94, 1.14) * (q === PLANT.wild ? 0.85 : 1), 3); }
  };

  /** a gate over the road; whoever drives here drives under it */
  const roadGate = (s: number): boolean => {
    const w = Math.max(half(s, -1), half(s, 1)), n = (w + 1.4) / 4.75; for (const side of [-1, 1]) if (rise(s, side, 1.4) < -0.75 || rise(s, side, 1.4) > 1.1 || !free(s - 2, s + 2, side)) return false; const mid = (half(s, 1) - half(s, -1)) / 2, p = at(s, mid);
    props.push({ type: 'own:gate', x: p.x, y: road.y[ix(s)] - 0.05, z: p.z, yaw: coming(s), s, d: mid, n: Math.round(n * 1000) / 1000, seed: rng.int(0, 65535) });
    for (const side of [-1, 1]) { const q = at(s, mid + side * 4.88 * n); out.circle(q.x, q.z, 0.36 * n, q.y + 5, Hit.Post); zones.push({ x: q.x, z: q.z, r: 2.2 }); take(s - 2, s + 2, side); } return true;
  };

  /** the way up to the shrine: gate behind gate, stone lanterns, two foxes. It leaves the road at a slant, so that one looks into it while driving by */
  const shrine = (from: number, to: number): number => {
    let best: { s: number; side: number; dx: number; dz: number; far: number; cost: number } | null = null; const turn = [0.72, 0.95, 1.2];
    for (let s = from; s <= to; s += 3) for (const side of [-1, 1]) { if (!free(s - 5, s + 7, side) || outer(s, side) < -0.02) continue; const o = by(s, side, 2.7), psi = at(s, 0).psi; if (Math.abs(o.y - road.y[ix(s)]) > 0.9) continue;
      for (const a of turn) for (const far of [19, 25, 31]) {
        const w = psi - side * a, dx = -dsin(w), dz = -dcos(w); let ok = true, last = o.y, bumps = 0; for (let t = 2; t <= far + 5 && ok; t += 2) { const x = o.x + dx * t, z = o.z + dz * t, y = ground.height(x, z), step = (y - last) / 2; if (step > 0.72 || step < -0.22 || clearOf(x, z) < Math.min(6, 1.6 + t * 0.4) || onBranch(x, z, 3) || wetAt(x, z) > 0.6) ok = false; bumps += Math.abs(step - 0.16); last = y; } if (!ok) continue;
        const x = o.x + dx * (far + 4), z = o.z + dz * (far + 4), h = ground.height(x, z), lie = Math.max(...[[3, 0], [-3, 0], [0, 3], [0, -3]].map(([u, v]) => Math.abs(ground.height(x + u, z + v) - h))); if (lie > 0.95) continue;
        const cost = bumps * 0.5 + lie * 1.5 + Math.abs(h - o.y - 3.2) * 0.35 - far * 0.05 + winding(s - 40, s) * 20; if (!best || cost < best.cost) best = { s, side, dx, dz, far, cost };
      }
    }
    if (!best) return -1; const { s, side, dx, dz, far } = best, o = by(s, side, 2.7), P = (t: number, r = 0) => [o.x + dx * t - dz * r, o.z + dz * t + dx * r] as const, down = datan2(dx, dz); // r = metres to the right of somebody who walks up; `down` looks back to the road
    const stair: number[] = []; for (let t = 0.3; t < far + 0.6; t += 0.44) { const [x, z] = P(t); stair.push(x, ground.height(x, z), z); } props.push({ type: 'own:stair', x: stair[0], y: stair[1], z: stair[2], yaw: down, s, d: side * 20, path: stair, seed: 0 });
    for (let t = 1.5; t < far - 0.8; t += 1.3) { const [x, z] = P(t); loose('gate_small', x, z, down, s, side, { n: 1.06 }); }
    for (const r of [-1, 1]) {
      const [fx, fz] = P(0.1, r * 1.75), f = loose(r < 0 ? 'fox_l' : 'fox_r', fx, fz, down, s, side), end = P(far - 1, r * 1.12), a = P(1.5, r * 1.12); out.circle(f.x, f.z, 0.34, f.y + 1.7, Hit.Rock); out.segment(a[0], a[1], end[0], end[1], 0.12, f.y + 6, Hit.Post);
      for (let t = 3.4 + (r + 1) * 1.6; t < far - 2; t += 6.4) { const [x, z] = P(t, r * 2.05), y = loose('toro', x, z, down, s, side, { n: 0.86 }).y; out.circle(x, z, 0.3, y + 2, Hit.Rock); }
      const [x, z] = P(far - 0.2, r * 2.7), y = loose('toro', x, z, down, s, side, { n: 1.05 }).y; out.circle(x, z, 0.34, y + 2, Hit.Rock);
    }
    const [x, z] = P(far + 4), y = ground.height(x, z), foot = Math.max(...[-1.8, 1.8].flatMap(a => [-1.6, 1.6].map(b => { const q = P(far + 4 + a, b); return ground.height(q[0], q[1]); }))); loose('shrine', x, z, down, s, side, { y: Math.min(foot, y + 0.4), n: 1.1 }); out.circle(x, z, 2.7, y + 5, Hit.Building); zones.push({ x, z, r: 6.5 });
    for (let t = 0; t < far; t += 2.4) { const [a, b] = P(t); zones.push({ x: a, z: b, r: 2.9 }); }
    // old cedars stand round every shrine, older than the house, and one cherry in front of it
    for (let q = 0; q < 9; q++) { const a = -1.9 + (3.8 * q) / 8, r = rng.range(6.8, 9.5), [u, v] = P(far + 4 + dcos(a) * r, dsin(a) * r); if (clearOf(u, v) > 4 && !onBranch(u, v, 3)) tree(PLANT.cedar, u, v, rng.range(1.12, 1.34), 2.2); }
    for (const r of [-1, 1]) { const [u, v] = P(far * 0.62, r * rng.range(6, 7.5)); if (clearOf(u, v) > 3 && !onBranch(u, v, 3)) tree(r * side < 0 ? PLANT.spread : PLANT.wild, u, v, rng.range(1, 1.12), 3); }
    take(s - 6, s + 9, side); return s;
  };

  /** Rows of clipped tea along the slope, like contour lines somebody drew with a comb. */
  const tea = (from: number, to: number): void => {
    let best = { score: 0, s: 0, side: 1 }; const frame = (s: number, side: number) => { const o = by(s, side, 7), q = o.psi; return (u: number, v: number) => [o.x - dsin(q) * u + dcos(q) * side * v, o.z - dcos(q) * u - dsin(q) * side * v] as const; };
    const fit = (x: number, z: number) => { if (clearOf(x, z) < 5.4 || wetAt(x, z) > 0.5 || onBranch(x, z, 3)) return 0; const gx = (ground.height(x + 2, z) - ground.height(x - 2, z)) / 4, gz = (ground.height(x, z + 2) - ground.height(x, z - 2)) / 4, g = Math.sqrt(gx * gx + gz * gz); return g > 0.62 ? 0 : g < 0.05 ? 0.4 : 1; };
    for (let s = from; s <= to; s += 7) for (const side of [-1, 1]) { if (!free(s - 14, s + 14, side)) continue; const F = frame(s, side), y0 = road.y[ix(s)]; let score = 0; for (let u = -22; u <= 22; u += 7.3) for (let v = 2; v <= 42; v += 8) { const [x, z] = F(u, v), f = fit(x, z), up = (ground.height(x, z) - y0) / (v + 7); score += f * clamp(0.35 + up * 2.2, 0, 1); } score *= 1 - 12 * winding(s - 12, s + 12) * 0.3; if (score > best.score) best = { score, s, side }; }
    if (best.score < 11) return; const { s, side } = best, F = frame(s, side), taken = new Map<number, [number, number][]>(), key = (x: number, z: number) => Math.floor(x / 2) * 4096 + Math.floor(z / 2);
    const near = (x: number, z: number, row: number) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b] of taken.get(key(x + i * 2, z + j * 2)) ?? []) if ((a - x) ** 2 + (b - z) ** 2 < (row ? 1.6 : 1.45) ** 2) return true; return false; };
    let fans = 0; for (let v = 0; v <= 46; v += 1.9) for (const way of [1, -1]) {
      let [x, z] = F(0, v), n = 0, hx = 0, hz = 0; { const o = F(1, v); hx = (o[0] - x) * way; hz = (o[1] - z) * way; }
      for (; n < 15; n++) {
        const gx = ground.height(x + 1.6, z) - ground.height(x - 1.6, z), gz = ground.height(x, z + 1.6) - ground.height(x, z - 1.6), g = Math.sqrt(gx * gx + gz * gz); let tx = hx, tz = hz; if (g > 0.12) { tx = -gz / g; tz = gx / g; if (tx * hx + tz * hz < 0) { tx = -tx; tz = -tz; } } // along the slope, and never turning about at once
        tx = hx * 0.5 + tx * 0.5; tz = hz * 0.5 + tz * 0.5; const l = Math.sqrt(tx * tx + tz * tz); if (l < 0.3) break; hx = tx / l; hz = tz / l; const mx = x + hx * 0.95, mz = z + hz * 0.95; x += hx * 1.86; z += hz * 1.86; if (!fit(mx, mz)) break; if (near(mx, mz, n)) break;
        const tilt = (ground.height(x, z) - ground.height(x - hx * 1.86, z - hz * 1.86)) / 1.86, yaw = datan2(-hz, hx); out.add(PLANT.tea, mx, ground.height(mx, mz) - 0.04, mz, yaw, size(PLANT.tea), dsin(yaw) * tilt, dcos(yaw) * tilt, rng.next());
        const id = key(mx, mz), list = taken.get(id) ?? []; if (!list.length) taken.set(id, list); list.push([mx, mz]); if (n % 2 === 0) zones.push({ x: mx, z: mz, r: 2.6 });
        if (fans < 3 && n === [5, 8, 3][fans] && v > 6 + fans * 13) { loose('fan', mx - hz * 0.95, mz + hx * 0.95, rng.next() * 6.28, s, side, { n: 1 }); fans++; }
      }
    }
    const [hx, hz] = F(way(s, side) * 17, 0.8), y = ground.height(hx, hz); if (clearOf(hx, hz) > 4.5 && Math.abs(ground.height(hx + 1.6, hz) - ground.height(hx - 1.6, hz)) < 0.8) { loose('tea_hut', hx, hz, facing(s, side), s, side); out.circle(hx, hz, 2, y + 2, Hit.Building); zones.push({ x: hx, z: hz, r: 3.4 }); }
    for (const [u, v] of [[-24, 6], [25, 16], [-22, 34], [18, 45]]) { const [x, z] = F(u + rng.range(-2, 2), v + rng.range(-2, 2)); if (clearOf(x, z) > 4 && !onBranch(x, z, 3)) tree(rng.pick([PLANT.spread, PLANT.round]), x, z, rng.range(0.95, 1.12), 3); }
    take(s - 25, s + 25, side);
  };
  const way = (s: number, side: number) => (rise(s + 15, side, 8) < rise(s - 15, side, 8) ? 1 : -1);

  /** bamboo that leans over the road from both sides until the sky is a crack */
  const bamboo = (from: number, to: number, long: number): void => {
    let best = -1, least = 0.03; for (let s = from; s + long <= to; s += 6) { if (!free(s, s + long, 1) || !free(s, s + long, -1)) continue; let steep = 0; for (let q = 0; q <= long; q += 8) for (const side of [-1, 1]) { const r = rise(s + q, side, 4); steep += r < -1.6 || r > 4 ? 0.004 : 0; } const v = winding(s, s + long) + steep; if (v < least) { least = v; best = s; } } if (best < 0) return;
    for (const side of [-1, 1]) {
      for (let r = 0; r < 6; r++) for (let q = 0; q < long; q += r < 2 ? 1.7 : 2.3) {
        const s = best + q + rng.range(-0.6, 0.6), ends = Math.min(q, long - q), e = 2.7 + r * 1.75 + rng.range(-0.4, 0.5) + (outer(s, side) < -0.01 ? 1.8 : 0); if (r > ends / 3 + 1 || rng.chance(r > 3 ? 0.3 : 0.12)) continue; const p = by(s, side, e); if (clearOf(p.x, p.z) < 2.1 || onBranch(p.x, p.z, 2) || wetAt(p.x, p.z) > 0.7) continue;
        const lean = r < 3 ? rng.range(0.05, 0.14) - r * 0.02 : 0, tx = -side * dcos(p.psi) * lean, tz = side * dsin(p.psi) * lean, kind = rng.chance(0.62) ? PLANT.bamboo : PLANT.bamboo2; tree(kind, p.x, p.z, rng.range(0.9, 1.15), 1, tz, -tx);
      }
      take(best, best + long, side);
    }
  };

  /** Those who came to see it: on top of a wall, behind a garden fence, or well back from the road; never where a car goes that runs wide. */
  const folk = new Rng(spec.seed, 909), gaps: [s0: number, s1: number, side: number][] = [];
  const people = (s: number, side: number, long: number, n: number, e: (s: number) => number): boolean => {
    const m = by(s, side, e(s)), solid: number[] = []; for (let i = 0; i < out.circles.length; i += 5) if ((out.circles[i] - m.x) ** 2 + (out.circles[i + 1] - m.z) ** 2 < (long + 4) ** 2) solid.push(i);
    for (let l = long; l > 1.5; l *= 0.72) {
      let ok = true; for (let q = s - l; q <= s + l && ok; q += 1.2) for (const o of [0, 1.6]) { const p = by(q, side, e(q) + o), up = p.y - road.y[ix(q)]; if (clearOf(p.x, p.z) < 4.2 || up < -0.9 || up > 4 || onBranch(p.x, p.z, 1) || wetAt(p.x, p.z) > 0.6 || props.some(b => !b.path && (b.x - p.x) ** 2 + (b.z - p.z) ** 2 < 1.5) || solid.some(i => (out.circles[i] - p.x) ** 2 + (out.circles[i + 1] - p.z) ** 2 < (out.circles[i + 2] + 0.5) ** 2)) ok = false; } if (!ok) continue;
      const path = run(s - l, s + l, q => side * (half(q, side) + e(q)), 1.5); props.push({ type: 'crowd', x: m.x, y: m.y, z: m.z, yaw: facing(s, side), s, d: side * (half(s, side) + e(s)), path, n: Math.max(2, Math.round((n * l) / long)), seed: folk.int(0, 65535) }); clearRun(path, 1.6); return true;
    }
    return false;
  };
  const helper = (type: string, s: number, side: number, e: number, least = -0.8) => { const p = by(s, side, e), up = p.y - road.y[ix(s)]; if (up > least && up < 3.4 && clearOf(p.x, p.z) > 1.8 && !onBranch(p.x, p.z, 1) && props.every(b => b.path || (b.x - p.x) ** 2 + (b.z - p.z) ** 2 > 1.4)) props.push({ type, x: p.x, y: p.y, z: p.z, yaw: facing(s, side) + side * 0.5, s, d: side * (half(s, side) + e), seed: folk.int(0, 65535) }); };
  const watching = () => {
    const back = -calm, stood: number[] = [], apart = (s: number) => stood.every(o => Math.abs(o - s) > 85);
    if (people(L + 15, back, 13, 40, () => 5.6)) { stood.push(L + 15); helper('photographer', L + 0.5, back, 4.8); helper('marshal', L + 31, back, 4.6); } people(L + 12, calm, 6, 12, () => 5.2); people(13, back, 9, 16, () => 5.4); helper('marshal', 2.5, back, 3);
    for (const [a, b, side] of gaps) if (b - a > 3.2 && folk.chance(0.62)) people((a + b) / 2, side, Math.min(4, (b - a) / 2 - 0.7), b - a > 6 ? 6 : 3, () => 4.45);
    for (const o of dusk ? [L - 96, L - 118, L - 60] : [118, 62, 176]) for (const side of [-1, 1]) if (folk.chance(0.7)) people(o + side * 7, side, 5, 7, () => 5.3);
    // corners, the tightest first: one sees them up there from far down the road
    for (const b of bends.filter(q => q.s0 > 60 && q.s1 < L - 60 && q.angle > 0.7 && q.radius < 75).sort((p, q) => p.radius - q.radius || p.s0 - q.s0)) { if (stood.length > 5 + L / 500) break; if (!apart(b.apex)) continue;
      const stand = (side: number): boolean => { const shelf = side < 0 ? c.shelfL : c.shelfR, top = (s: number) => Math.max(4.4, shelf[ix(s)] + 2); for (const o of [0, 5, -5, 10, -10, 16, -16]) { const s = b.apex + o, up = rise(s, side, top(s)), wall = up > 1.05 && up < 3.5; if (!wall && side === b.dir) continue; if (people(s, side, wall ? 7 : 6, wall ? 15 : 12, wall ? top : () => 5.4)) { helper(folk.chance(0.6) ? 'photographer' : 'marshal', s + 8.6, side, wall ? top(s + 8.6) : 5, wall ? 0.9 : -0.8); stood.push(s); return true; } } return false; };
      if (!stand(b.dir)) stand(-b.dir);
    }
  };

  /** the village: houses close to the road, gardens with a tree between them, lanterns across the street, paper carp over all of it */
  const village = ([v0, v1]: [number, number]): void => {
    const crowd: [number, number] = dusk ? [-2, 27] : [L - 14, L + 42], kept: { s0: number; s1: number; side: number }[] = [], open = (s0: number, s1: number, side: number) => s0 > v0 && s1 < v1 && !(side === -calm && s1 > crowd[0] && s0 < crowd[1]) && kept.every(q => q.side !== side || s1 < q.s0 || s0 > q.s1) && free(s0, s1, side);
    // the carp first: they need two free places opposite each other
    const mid = dusk ? v0 + 96 : L - 52; for (let t = 0; t < 40; t++) { const s = mid + (t % 2 ? 1 : -1) * Math.ceil(t / 2) * 3, S = s + 9; if (!open(s - 2, s + 2, -1) || !open(S - 2, S + 2, 1) || winding(s - 5, S + 5) > 0.03) continue;
      const a = own('mast', s, -1, 2, at(s, 0).psi, {}, 1.4), b = own('mast', S, 1, 2, at(S, 0).psi, {}, 1.4); for (const p of [a, b]) out.circle(p.x, p.z, 0.15, p.y + 9, Hit.Post); const top = Math.max(a.y, b.y) + 9.55; props.push({ type: 'own:cable', x: a.x, y: a.y, z: a.z, yaw: a.yaw, s, d: a.d, path: [a.x, top, a.z, b.x, top, b.z], n: 5, seed: rng.int(0, 65535) }); kept.push({ s0: s - 2, s1: s + 2, side: -1 }, { s0: S - 2, s1: S + 2, side: 1 }); break; }
    for (const side of [-1, 1]) {
      let s = v0 + rng.range(5, 12), last = '', gapFrom = v0;
      while (s < v1 - 6) {
        const kind = rng.weighted([['house_a', 4], ['house_b', 3.4], ['kura', 1.3]].filter(q => q[0] !== last || q[0] === 'house_a') as [string, number][], q => q[1])[0], [wide, deep, front] = kind === 'house_a' ? [9.2, 6.2, 1.5] : kind === 'house_b' ? [6.6, 6, 0.9] : [5, 4.2, 0.8], S = s + wide / 2, e = front + rng.range(1.9, 3.1) + deep / 2;
        const yaw = facing(S, side) + rng.range(-0.03, 0.03), p = by(S, side, e), cs = dcos(yaw), sn = dsin(yaw), corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [p.x + (u * wide * cs + v * deep * sn) / 2, p.z + (v * deep * cs - u * wide * sn) / 2]), hs = corner.map(q => ground.height(q[0], q[1])), high = Math.max(p.y, ...hs), low = Math.min(p.y, ...hs);
        if (!open(s - 0.5, s + wide + 0.5, side) || high - low > 1.15 || Math.abs(p.y - road.y[ix(S)]) > 1.6 || corner.some(q => clearOf(q[0], q[1]) < 1.4) || onBranch(p.x, p.z, 7)) { s += 3; continue; }
        const y = Math.min(high, p.y + 0.42); loose(kind, p.x, p.z, yaw, S, side, { y, d: side * (half(S, side) + e) }); last = kind; const u = (wide - deep) / 2; out.segment(p.x - u * cs, p.z + u * sn, p.x + u * cs, p.z - u * sn, deep / 2 + 0.05, y + 5, Hit.Building); for (const w of [-0.3, 0.3]) zones.push({ x: p.x + w * wide * cs, z: p.z - w * wide * sn, r: deep * 0.72 + 0.6 });
        if (s - gapFrom > 3.4 && gapFrom > v0) garden(gapFrom, s, side); s += wide; gapFrom = s; s += rng.chance(0.55) ? rng.range(1.2, 2.4) : rng.range(6, 10);
      }
    }
    // a rope from house to house with paper lanterns on it
    for (let s = v0 + 14; s < v1 - 8; s += rng.range(15, 19)) { if (winding(s - 3, s + 3) > 0.05 || Math.abs(s - (dusk ? 0 : L)) < 9 || ![-1, 1].every(side => free(s - 0.5, s + 0.5, side))) continue; const a = own('pole', s, -1, 1.15, at(s, 0).psi, {}, 0.8), b = own('pole', s, 1, 1.15, at(s, 0).psi, {}, 0.8); for (const p of [a, b]) out.circle(p.x, p.z, 0.09, p.y + 5, Hit.Post); props.push({ type: 'own:lamp_line', x: a.x, y: a.y, z: a.z, yaw: a.yaw, s, d: a.d, path: [a.x, a.y + 5.55, a.z, b.x, b.y + 5.55, b.z], seed: rng.int(0, 65535) }); }
    for (const side of [-1, 1]) if (side === calm) take(v0, v1, side); else { take(v0, crowd[0] - 1, side); take(crowd[1] + 1, v1, side); }
  };
  const garden = (s0: number, s1: number, side: number) => {
    gaps.push([s0, s1, side]); const m = (s0 + s1) / 2, wide = s1 - s0; if (wide > 4.5) { const weeps = rng.chance(0.25); beside(weeps ? PLANT.weep : PLANT.round, m, side, (weeps ? 6.6 : 4.4) + rng.range(0, 1.2), rng.range(0.82, 1), 2.6); } // its strands reach to the ground: none over the road
    if (rng.chance(0.75)) { const path = run(s0 + 0.2, s1 - 0.2, s => side * (half(s, side) + 1.75), Math.max(0.8, (wide - 0.4) / Math.max(1, Math.round(wide / 2)))); line('fence', path, m, side); solidRun(path, 0.08, 1.1, Hit.Post); clearRun(path, 0.6); }
    if (rng.chance(0.6)) own('yukimi', m + rng.range(-1, 1), side, 3, facing(m, side), { n: 0.9 }, 0.8);
  };

  /** stone figures that look after travellers */
  const jizo = (from: number, to: number): void => {
    for (let t = 0; t < 60; t++) { const s = rng.range(from, to), side = rng.chance(0.5) ? -1 : 1, n = rng.int(5, 7), long = n * 0.72; if (!free(s - 3, s + long + 3, side) || winding(s - 20, s + 10) > 0.02) continue; let ok = true; for (let q = 0; q <= long; q += 1) { const r = rise(s + q, side, 1.85); if (r < -0.35 || r > 0.55) ok = false; } if (!ok) continue;
      for (let q = 0; q < n; q++) own('jizo', s + q * 0.72, side, 1.85, facing(s + q * 0.72, side) + rng.range(-0.08, 0.08), { n: Math.round(rng.range(0.82, 1.16) * 100) / 100 }, 0.6); const a = by(s, side, 1.95), b = by(s + long - 0.7, side, 1.95); out.segment(a.x, a.z, b.x, b.z, 0.24, a.y + 0.8, Hit.Rock); own('yukimi', s + long + 0.9, side, 1.9, facing(s, side), { n: 0.95 }, 0.8); beside(PLANT.round, s + long / 2, side, 4.6, rng.range(0.9, 1.1), 1.8); take(s - 3, s + long + 3, side); return; }
  };
  /** a hut to wait in, and a machine with warm tea beside it */
  const stop = (from: number, to: number): void => {
    for (let t = 0; t < 90; t++) { const s = rng.range(from, to), side = rng.chance(0.5) ? -1 : 1; if (!free(s - 5, s + 6, side) || outer(s, side) < -0.012 || ![-2, 0, 2, 4.4].every(q => Math.abs(rise(s + q, side, 1.7)) < 0.45 && Math.abs(rise(s + q, side, 3.4)) < 0.7)) continue;
      const p = own('bus_stop', s, side, 2.9, facing(s, side), {}, 2.6), v = own('vending', s + 3.4, side, 2.6, facing(s + 3.4, side), {}, 1.4); out.circle(p.x, p.z, 1.3, p.y + 2.3, Hit.Building); out.circle(v.x, v.z, 0.5, v.y + 1.8, Hit.Building); beside(PLANT.spread, s - 3.8, side, 5.2, 1.05, 2); take(s - 5, s + 6, side); return; }
  };

  /** round looking glasses where one cannot see round the corner. Each is turned so that whoever comes up the road sees what comes down it */
  const mirrors = () => {
    for (const b of bends) { if (b.s0 < 25 || b.s1 > L - 20 || b.angle < 0.95 || b.radius > 42) continue; const side = b.dir; let put: number[] | null = null; for (const e of [1.15, 1.6, 2.1]) for (const o of [0, 2, -2, 4, -4, 6]) { if (put) break; const s = b.apex + o, p = by(s, side, e), up = p.y - road.y[ix(s)]; if (up < -0.5 || up > 0.85 || clearOf(p.x, p.z) < 1 || onBranch(p.x, p.z, 1.5) || !free(s, s, side)) continue; put = [s, e]; } if (!put) continue;
      const [s, e] = put, p = by(s, side, e), dir = (S: number) => { const q = at(S, 0), x = q.x - p.x, z = q.z - p.z, l = Math.sqrt(x * x + z * z); return [x / l, z / l]; }, a = dir(b.s0 - 8), z = dir(b.s1 + 8); post('mirror', s, side, e, datan2(-(a[0] + z[0]), -(a[1] + z[1])), 0.07); }
  };
  /** the old white guard rail where the hillside falls away */
  const rails = () => {
    for (const side of [-1, 1]) { const drop = side < 0 ? c.sideL : c.sideR, shelf = side < 0 ? c.shelfL : c.shelfR; let a = NaN;
      for (let s = -60; s <= L + 150; s += 2) { const danger = drop[ix(s)] < -0.85 && shelf[ix(s)] < 0.5 && free(s, s, side); if (danger && Number.isNaN(a)) a = s; if (danger && s < L + 149 && s - a < 120 || Number.isNaN(a)) continue;
        const b = s - 2; if (b - a > 9) { const path = run(a, b, q => side * (half(q, side) + 0.72)); for (const o of [1, path.length - 2]) path[o] -= 0.42; line('rail', path, (a + b) / 2, side); solidRun(path, 0.12, 0.8, Hit.Barrier); clearRun(path, 0.7); take(a - 1, b + 1, side); } a = danger ? s : NaN; } }
  };
  /** red railings on the bridges: the stone walls under them are lowered to a kerb, what stops a car stays as it was */
  const bridges = () => {
    for (const b of c.plan.burns) {
      const stones = props.filter(p => p.type === 'parapet' && Math.abs(p.s - b.s) < 10); if (!stones.length) continue; for (const p of stones) { p.y -= 0.6; for (let i = 1; i < p.path!.length; i += 3) p.path![i] -= 0.6; }
      for (const side of [-1, 1]) { const path: number[] = []; for (let s = b.s - 8; s <= b.s + 8; s += 2) { const o = side * (half(s, side) + 0.65), e = at(s, o), i = ix(s); path.push(e.x, road.y[i] + road.bank[i] * o - 0.1, e.z); } let foot = 0; const over = (q: number) => Math.abs(path[q + 1] - ground.height(path[q], path[q + 2])); for (let q = 3; q < path.length; q += 3) if (over(q) < over(foot)) foot = q; // where it stands on the bank
        line('bridge_rail', path, b.s, side, { x: path[foot], y: path[foot + 1], z: path[foot + 2] }); }
    }
  };
  /** fitted stones along the foot of everything the road was cut into */
  const walls = () => {
    for (const side of [-1, 1]) { const shelf = side < 0 ? c.shelfL : c.shelfR, set = (s: number) => shelf[ix(s)] + 0.42, known = new Map<number, number>(), tall = (s: number) => { let t = known.get(s); if (t === undefined) known.set(s, t = rise(s, side, shelf[ix(s)] + 1.5)); return t; }; let a = NaN;
      /** the stones follow the hillside: what it needs within two metres, evened out over eight, so that the top never climbs in a step */
      const needs = (s: number) => clamp(Math.min(tall(s - 2), tall(s), tall(s + 2)) * 0.92 + 0.22, 0.6, 2.35), top = (s: number) => Math.round((needs(s - 4) + 2 * needs(s - 2) + 3 * needs(s) + 2 * needs(s + 2) + needs(s + 4)) / 9 * 1000) / 1000;
      for (let s = -84; s <= L + 170; s += 2) {
        const p = by(s, side, set(s) + 0.4), high = tall(s) > 0.62 && clearOf(p.x, p.z) > 0.35 && !onBranch(p.x, p.z, 2.4) && wetAt(p.x, p.z) < 0.6 && (free(s, s, side) || shelf[ix(s)] > 3); if (high && Number.isNaN(a)) a = s; if (high && s < L + 169 || Number.isNaN(a)) continue;
        const b = s - 2; for (let q = a; b - q > 5;) { const n = b - q < 18 ? b - q : 2 * rng.int(4, 7), S0 = q, S1 = q + n; let least = 1e9; for (let o = S0; o <= S1; o += 2) least = Math.min(least, tall(o)); const h = clamp(least * 0.92 + 0.22, 0.6, 2.35), path = run(S0, S1, o => side * (half(o, side) + set(o)));
          const tops: number[] = []; for (let o = S0; o <= S1; o += 2) tops.push(top(o)); if (side < 0) tops.reverse(); line('bank_wall', path, (S0 + S1) / 2, side, { n: Math.round(h * 100) / 100, tall: tops }); const solid = run(S0, S1, o => side * (half(o, side) + set(o) + 0.32)); solidRun(solid, 0.26, h, Hit.Wall); clearRun(solid, 0.8); take(S0, S1, side); q = S1; }
        a = NaN;
      } }
  };

  if (when === 'first') {
    bridges(); village(villageAt(spec, L));
    const [a0, a1] = avenueAt(spec, L);
    if (dusk) { for (const side of [-1, 1]) if (rise(L - 88, side, 2.1) > -0.5) post(side < 0 ? 'fox_l' : 'fox_r', L - 88, side, 2.1, coming(L - 88) + side * 0.3, 0.36, { n: 1.35 }, Hit.Rock); for (let s = L - 78; s < L - 12; s += 6.5) roadGate(s); roadGate(L + 26); for (const side of [-1, 1]) for (let s = L - 81.2; s < L - 8; s += 6.5) if (free(s, s, side)) post('toro', s, side, 1.9, coming(s) + side * 0.4, 0.32, { n: 0.94 }, Hit.Rock); }
    for (const side of [-1, 1]) { row(a0, a1, side, 9.6, 2.9); for (let s = a0 + (side < 0 ? 5 : 11); s < a1; s += 12) if (Math.abs(outer(s, side)) < 0.02 && free(s, s, side) && rise(s, side, 1.35) > -0.5 && rise(s, side, 1.35) < 0.6) post('bonbori', s, side, 1.35, coming(s), 0.1); }
    // the tree everybody came for hangs over the end of the road
    const e = dusk ? L + 44 : L + 22; for (const o of [0, 5, -5, 10, 16]) if (beside(PLANT.weep, e + o, calm, 7.6, 1.24, 4)) break;
    const holy = shrine(L * 0.5, L * 0.8); if (!dusk) { // over the road stands one more, just before the shrine if there is a straight, or else where the road is straightest
      const want = holy < 0 ? L * 0.66 : holy - 9, spots: { s: number; cost: number }[] = []; for (let s = L * 0.3; s < L * 0.9; s += 4) spots.push({ s, cost: Math.max(0, winding(s - 14, s + 4) - 0.012) * 40 + Math.min(1, Math.abs(s - want) / 400) + (s > want ? 0.15 : 0) }); spots.sort((a, b) => a.cost - b.cost || a.s - b.s); for (const q of spots) if (winding(q.s - 6, q.s + 6) < 0.05 && roadGate(q.s)) break;
    }
    if (holy > 0) for (const side of [-1, 1]) for (let q = 1; q <= 5; q++) { const s = holy - 9 - q * 4.2; if (free(s, s, side) && outer(s, side) > -0.02 && rise(s, side, 1.7) > -0.4 && rise(s, side, 1.7) < 0.7) post('toro', s, side, 1.7, coming(s) + side * 0.5, 0.32, { n: 0.9 }, Hit.Rock); }
    tea(L * 0.2, L * 0.52); if (L > 3000) tea(L * 0.54, L * 0.86); bamboo(L * 0.13, L * 0.6, dusk ? 120 : 88); if (L > 3000) bamboo(L * 0.6, L * 0.92, 90);
    stop(L * 0.2, L * 0.8); jizo(L * 0.12, L * 0.45); jizo(L * 0.5, L * 0.86); mirrors(); rails(); walls(); watching();
    return;
  }

  // ---------------------------------------------------------------- what grows where there is room left
  for (let made = 0, t = 0; t < 240 && made < 6 + L / 420; t++) { // rape in flower, in strips somebody once sowed
    const s = rng.range(20, L + 20), side = rng.chance(0.5) ? -1 : 1, long = rng.range(12, 34), wide = rng.range(1.3, 2.8); if (!free(s - 1, s + long + 1, side) || winding(s, s + long) > 0.03 || ![0, 0.5, 1].every(q => Math.abs(rise(s + long * q, side, 1.6)) < 0.9 && Math.abs(rise(s + long * q, side, 3.4)) < 1.6)) continue; made++; take(s, s + long, side);
    for (let q = 0; q < long; q += 0.46) for (let w = 0; w < wide; w += 0.5) { const S = s + q + rng.range(-0.2, 0.2), p = by(S, side, 1.05 + w + rng.range(-0.18, 0.18)); if (rng.chance(0.2 + 0.5 * Math.abs(w / wide - 0.4)) || clearOf(p.x, p.z) < 0.8 || onBranch(p.x, p.z, 0.6)) continue; out.add(PLANT.nanohana, p.x, p.y - 0.05, p.z, rng.next() * 6.2832, size(PLANT.nanohana) * (0.8 + 0.3 * rng.next()), (rng.next() - 0.5) * 0.16, (rng.next() - 0.5) * 0.16, rng.next()); }
  }
  for (let s = 0; s < L + 120; s += 34) for (const side of [-1, 1]) { // single cherries at the edge of the wood, and pink clouds on the hills behind it
    if (rng.chance(0.42)) { const S = s + rng.range(0, 30); if (free(S - 2, S + 2, side) && outer(S, side) > -0.008) beside(rng.pick([PLANT.spread, PLANT.round, PLANT.wild]), S, side, rng.range(3.4, 6.5) + (outer(S, side) > 0.012 ? 2 : 0), rng.range(0.9, 1.14), 3.4); }
    if (!rng.chance(0.55)) continue; const far = rng.range(48, 330), m = at(s, side * far); if (clearOf(m.x, m.z) < 26 || onBranch(m.x, m.z, 14)) continue; const n = rng.int(4, 13), R = 5 + n * 1.5, main = rng.chance(0.5) ? PLANT.wild : PLANT.spread;
    for (let q = 0; q < n; q++) { const a = q * 2.39996 + rng.next(), r = R * Math.sqrt((q + 0.4) / n), x = m.x + dcos(a) * r * 1.35, z = m.z + dsin(a) * r; if (clearOf(x, z) < 12 || wetAt(x, z) > 0.6 || onBranch(x, z, 4)) continue; tree(rng.chance(0.75) ? main : PLANT.round, x, z, rng.range(0.9, 1.16), clearOf(x, z) < 60 ? 3.4 : 0); }
  }
  if (dusk) for (const side of [-1, 1]) for (let i = 0, lamps = 3, s = villageAt(spec, L)[1] + 24; s < avenueAt(spec, L)[0] - 20; i++, s += 11.5) { // paper lanterns over the pass: a chain of them, then a stretch of dusk; from above one sees the next bend shine
    if (i % 17 > 9 || outer(s, side) < -0.012) continue; const shelf = (side < 0 ? c.shelfL : c.shelfR)[ix(s)], wall = rise(s, side, shelf + 1.9) > 0.62, e = wall ? shelf + 1.35 : 1.12, p = by(s, side, e), up = rise(s, side, e); // on top of the wall, or close behind the rail
    if (up < -0.75 || up > (wall ? 2.7 : 0.5) || clearOf(p.x, p.z) < 1 || onBranch(p.x, p.z, 1.6) || wetAt(p.x, p.z) > 0.5 || props.some(o => !o.path && (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < 2.2) || props.some(o => o.type === 'crowd' && Math.abs(o.s - s) < 9 && o.d * side > 0)) continue;
    post('bonbori', s, side, e, coming(s), 0.1);
    if (++lamps % 6 || outer(s, side) < -0.004) continue; const S = s - 2.6, E = Math.max(e, 1.9), q = by(S, side, E), high = q.y - road.y[ix(S)]; // now and then a stone fox sits beside the lantern and looks at who comes up the road
    if (high > -0.5 && high < 2.9 && clearOf(q.x, q.z) > 1.4 && !onBranch(q.x, q.z, 1)) post(side < 0 ? 'fox_l' : 'fox_r', S, side, E, coming(S) + side * 0.45, 0.34, { n: 1.1 }, Hit.Rock);
  }
}

/** Cameras for the replay: at the garden fences, under the avenue, behind the gates. From the air one sees roofs and crowns there, and no car. */
export function film(k: Kit): { s: number; d: number; up: number; look: number }[] {
  const { L, spec, out, props, at, half } = k, [v0, v1] = villageAt(spec, L), [a0, a1] = avenueAt(spec, L), shots: { s: number; d: number; up: number; look: number }[] = [], where = (type: string) => props.filter(p => p.type === `own:${type}`).map(p => p.s);
  const want = (s: number, back: number) => { const near: number[] = [], m = at(s, 0); for (let i = 0; i < out.circles.length; i += 5) if ((out.circles[i] - m.x) ** 2 + (out.circles[i + 1] - m.z) ** 2 < 900) near.push(out.circles[i], out.circles[i + 1], out.circles[i + 2]); // no post in front of the lens, and no fence
    const boards: number[] = []; for (let i = 0; i < out.segments.length; i += 7) if (((out.segments[i] + out.segments[i + 2]) / 2 - m.x) ** 2 + ((out.segments[i + 1] + out.segments[i + 3]) / 2 - m.z) ** 2 < 3600) boards.push(i);
    const hidden = (p: { x: number; z: number }, y: number, q: { x: number; z: number }) => boards.some(i => { const [a, b, c, d, , top] = out.segments.slice(i, i + 6), side = (x: number, z: number) => (q.x - p.x) * (z - p.z) - (q.z - p.z) * (x - p.x), along = (x: number, z: number) => (c - a) * (z - b) - (d - b) * (x - a); return top > y - 0.35 && side(a, b) * side(c, d) < 0 && along(p.x, p.z) * along(q.x, q.z) < 0; });
    for (const o of [0, 4, -4, 8, -8]) for (const side of [k.carver.calm, -k.carver.calm]) for (const e of [1.5, 2, 2.6]) { const S = s + o, d = side * (half(S, side) + e), p = at(S, d), q = at(S - back, 0); let open = true; for (let i = 0; i < near.length && open; i += 3) for (let t = 0; t < 0.4; t += 0.025) if ((near[i] - p.x - (q.x - p.x) * t) ** 2 + (near[i + 1] - p.z - (q.z - p.z) * t) ** 2 < (near[i + 2] + (t ? 0.3 : 0.7)) ** 2) open = false; if (open && ![S - back, S - 12, S - 4, S + 6].some(o => hidden(p, p.y + 1.15, at(o, 0)))) shots.push({ s: S, d, up: 1.15, look: S - back }); } };
  for (const s of where('cable')) want(s + 26, 44); for (const s of [v0 + 44, v1 - 62]) want(s, 36); for (const s of where('gate').slice(-1)) want(s + 15, 36); for (const s of where('shrine')) want(s + 9, 34);
  for (const s of [a0 + 62, a1 - 60, a0 + 136]) want(s, 40); for (const s of [...where('bus_stop'), ...where('jizo').slice(0, 1)]) want(s + 12, 34);
  k.bends.filter(b => b.s0 > L * 0.5 && b.s1 < a0 - 60 && b.radius < 40).forEach((b, i) => { if (i % 3 === 0) want(b.s1 + 5, 36); });
  return shots;
}
