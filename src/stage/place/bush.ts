import { Hit, type PropPlacement } from '../../contracts.ts';
import { clamp } from '../../shared/mathx.ts';
import { datan2, dcos, dsin } from '../dmath.ts';
import { sp, type Species } from '../kinds.ts';
import type { Kit } from '../props.ts';
import { parched } from './dust.ts';
import type { Pool } from './plain.ts';
import { BEAST, KOPJES } from './safari.ts';

/** white trunks, the tallest things for miles */
export const GUM = sp('gum_01', 2, 0.8, 1.2, 0.40, 11.4, 0.05), YOUNG_GUM = sp('gum_02', 1, 0.75, 1.15, 0.18, 8, 0.07);
/** the outcrops of the plains again, in red (assets/rocks/rocks.json), and larger */
const RED = ['redrock_01', 'redrock_02', 'redrock_03'], MOUNDS: [string, number, number][] = [['termite_01', 2.55, 0.62], ['termite_02', 1.45, 0.45], ['termite_03', 3.45, 0.85]]; // height, radius of the foot
/** faces without a back: they stand in the banks where the road was cut through a red hill */
const FACES: (Species & { wide: number })[] = [{ ...sp('redcliff_01', 1, 1, 1, 0, 7.8), wide: 10.8 }, { ...sp('redcliff_02', 1, 1, 1, 0, 7.85), wide: 8.6 }];
const one = (kind: string, height: number): Species => ({ kind, weight: 1, scale: [1, 1], radius: 1, height, lean: 0 });
/** metres above the ground at which a crocodile floats: only its back, eyes and nostrils are out of the water (art/place_outback/beasts.py) */
const AFLOAT = 0.42;

/** What stands in the bush: red rock, gums along the creek, termite mounds, one roadhouse, and those who live at the water. */
export function dressBush(k: Kit, when: 'first' | 'last'): void {
  const { rng, L, props, zones, out, ground, track, carver: c } = k, road = track.road, pools = c.plan.pools, bend = (s: number, w: number) => { let m = 0; for (let q = -w; q <= w; q += 4) m = Math.max(m, Math.abs(road.k[k.ix(s + q)])); return m; };
  const put = (type: string, x: number, z: number, yaw: number, s: number, d: number, more: Partial<PropPlacement> = {}) => { const p: PropPlacement = { type, x, y: ground.height(x, z), z, yaw, s, d, seed: rng.int(0, 65535), ...more }; props.push(p); return p; };
  /** a board at the roadside for whoever is coming */
  const sign = (type: string, s: number, side: number) => { for (const at of [s, s - 8, s + 8, s - 16]) if (at > 20 && k.free(at - 2, at + 2, side)) { k.add(type, at, side * (k.half(at, side) + 2.1), k.at(at, 0).psi + Math.PI - side * 0.06, {}, 1.3); k.take(at - 2, at + 2, side); return; } };
  const level = (x: number, z: number, r: number) => { let lo = 1e9, hi = -1e9; for (let a = 0; a < 8; a++) { const h = ground.height(x + dcos(a * 0.7854) * r, z + dsin(a * 0.7854) * r); lo = Math.min(lo, h); hi = Math.max(hi, h); } return hi - lo; };

  if (when === 'first') {
    for (const p of pools) for (const side of p.ford ? [-1, 1] : [p.side]) k.take(p.s - (p.ford ? 26 : 34), p.s + (p.ford ? 26 : 34), side);

    // ---- a gap between red rocks, high on both sides, on the harder roads: the one place where this country is narrow
    if (!parched(k.spec)) for (let t = 0; t < 240; t++) {
      const from = L * rng.range(0.10, 0.86), long = 150; if (bend(from + long / 2, 90) > 0.011 || [-1, 1].some(side => !k.free(from - 12, from + long + 12, side)) || track.jumps.some(j => j.s > from - 60 && j.s < from + long + 60)) continue;
      let stood = 0; for (const side of [-1, 1]) for (let s = from + (side > 0 ? 9 : 0); s < from + long;) {
        const i = rng.chance(0.55) ? 0 : 1, q = KOPJES[i], size = rng.range(1.25, 1.7), along = i ? q.reach * 0.8 * size : q.reach * size, p = k.at(s + along, 0), yaw = p.psi + (i ? rng.range(0, 6.283) : Math.PI / 2 + rng.range(-0.16, 0.16) + (rng.chance(0.5) ? Math.PI : 0));
        if (outcrop(i, s + along, side * (k.half(s + along, side) + 3.4 + (i ? q.reach * 0.9 : 4.4) * size), yaw, size, 2.6)) stood++; s += along * 2 + rng.range(-1.5, 3);
      }
      if (stood >= 7) { for (const side of [-1, 1]) k.take(from - 8, from + long + 8, side); break; }
    }
    // ---- single outcrops, near where a long bend looks at them and far out
    for (const [share, lo, hi] of [[0.22, 9, 22], [0.62, 11, 28], [0.45, 45, 90], [0.88, 40, 100]]) for (let t = 0; t < 70; t++) {
      const s = L * clamp(share + rng.range(-0.08, 0.08), 0.06, 0.97), turn = road.k[k.ix(s)], side = Math.abs(turn) > 0.004 && lo < 20 ? (turn > 0 ? 1 : -1) : rng.chance(0.5) ? 1 : -1, i = rng.int(0, 2), size = rng.range(0.9, lo < 20 ? 1.3 : 1.9), r = KOPJES[i].reach * size;
      if (lo < 20 && !k.free(s - r, s + r, side) || !outcrop(i, s, side * (k.half(s, side) + r + rng.range(lo, hi)), rng.range(0, 6.283), size, 5.5)) continue; if (lo < 20) k.take(s - r, s + r, side); break;
    }

    // ---- the only house for a very long way: fuel, water, shade. A board before it says what comes after it
    for (let t = 0; t < 260; t++) {
      const s = L * rng.range(0.30, 0.90), side = rng.chance(0.5) ? 1 : -1, off = rng.range(15, 20), p = k.at(s, side * (k.half(s, side) + off)), face = p.psi + side * Math.PI / 2; // its front looks at the road
      if (!k.free(s - 24, s + 24, side) || bend(s, 60) > 0.012 || k.clearOf(p.x, p.z) < off - 3 || k.wetAt(p.x, p.z) > 0.4 || k.onBranch(p.x, p.z, 16) || level(p.x, p.z, 9) > 1.0 || Math.abs(p.y - road.y[k.ix(s)]) > 1.6) continue;
      const fx = -dsin(face), fz = -dcos(face), rx = dcos(face), rz = -dsin(face), at = (a: number, b: number): [number, number] => [p.x + rx * a + fx * b, p.z + rz * a + fz * b]; // a to its right, b out of its front
      let low = 1e9; for (const a of [-7, 0, 7]) for (const b of [-4, 4]) low = Math.min(low, ground.height(...at(a, b))); put('roadhouse', p.x, p.z, face, s, side * (k.half(s, side) + off), { y: low + 0.12 }); for (const a of [-5, 0, 5]) { const [x, z] = at(a, -0.4); out.circle(x, z, 3.4, low + 4.2, Hit.Building); } zones.push({ x: p.x, z: p.z, r: 13 });
      for (const a of [-1.3, 1.3]) { const [x, z] = at(a, 7.6), b = put('bowser', x, z, face, s, side * 10); out.circle(x, z, 0.35, b.y + 1.7, Hit.Post); }
      const [tx, tz] = at(11, -2.5), tank = put('tank', tx, tz, face, s, side * 20); out.circle(tx, tz, 2, tank.y + 4.6, Hit.Building); zones.push({ x: tx, z: tz, r: 3.4 });
      const [wx, wz] = at(rng.chance(0.5) ? 17 : -15, -7), mill = put('windmill', wx, wz, rng.range(0, 6.283), s, side * 25); out.circle(wx, wz, 1.1, mill.y + 8, Hit.Building); zones.push({ x: wx, z: wz, r: 3 });
      for (let i = 0; i < 4; i++) { const at2 = s - 13 - i * 1.15; k.add('mailbox', at2, side * (k.half(at2, side) + 2.6), k.at(at2, 0).psi - side * Math.PI / 2 + rng.range(-0.25, 0.25), { n: i }, 0.8); } // old drums on posts: four letter boxes for people who live a day away
      k.take(s - 24, s + 24, side); sign('sign_nothing', s + 42, side); break;
    }

    // ---- where the boomerang comes from. It is not solid, and it never comes lower than three metres over the road
    for (let t = 0; t < 300; t++) {
      const s = L * rng.range(0.24, 0.80), side = rng.chance(0.5) ? 1 : -1; if (bend(s, 70) > 0.006 || track.jumps.some(j => Math.abs(j.s - s) < 120) || pools.some(p => p.ford && Math.abs(p.s - s) < 140)) continue;
      let open = true; for (const d of [-24, -14, 14, 24]) for (const a of [-14, 0, 14]) { const p = k.at(s + a, d); if (Math.abs(p.y - road.y[k.ix(s)]) > 2.6 || c.forest.at(p.x, p.z, p.y) > 0.2 || props.some(q => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 100)) open = false; } if (!open) continue;
      const p = k.at(s, side * 24); props.push({ type: 'boomerang', x: p.x, y: p.y, z: p.z, yaw: p.psi, s, d: side * 24, seed: rng.int(0, 65535) }); for (const a of [-12, 0, 12]) for (const d of [-20, 20]) { const q = k.at(s + a, d); zones.push({ x: q.x, z: q.z, r: 6 }); } sign('sign_boomerang', s - 90, side); break;
    }
    const water = pools.find(p => p.ford && !p.dry) ?? pools.find(p => !p.ford); if (water) sign('sign_croc', water.s - 85, water.side); sign('sign_roo', L * rng.range(0.03, 0.09), 1); sign('sign_roo', L * rng.range(0.55, 0.7), -1);
    return;
  }

  // ---------------------------------------------------------------- when people, tape and boards have their places
  // the creek: old gums with their feet in the sand on both banks, the biggest trees of the whole land
  for (const p of pools) for (let i = 2; i < p.count - 2; i += rng.int(2, 4)) for (const side of [-1, 1]) {
    if (!rng.chance(p.ford ? 0.62 : 0.4)) continue; const ax = p.x[i + 1] - p.x[i - 1], az = p.z[i + 1] - p.z[i - 1], l = Math.sqrt(ax * ax + az * az) || 1, o = side * (p.half[i] + rng.range(2.2, 6)), x = p.x[i] - az / l * o + rng.range(-1, 1), z = p.z[i] + ax / l * o + rng.range(-1, 1); if (c.toPool(x, z) < 1.4) continue; tree(rng.chance(0.75) ? GUM : YOUNG_GUM, x, z, rng.range(0.9, 1.25));
  }
  // red faces in the banks where the road cuts through a hill
  for (const side of [-1, 1]) { const B = side < 0 ? c.bluffL : c.bluffR; let last = -1e9; for (let s = -40; s < L + 120; s += 3) {
    const i = k.ix(s); if (B[i] < 1.1 || s < last || Math.abs(road.k[i]) > 0.02 || !k.free(s - 5, s + 5, side)) continue; const f = FACES[rng.int(0, 1)], toe = k.half(s, side) + 2.4, rise = k.at(s, side * (toe + 6)).y - road.y[i]; if (rise < 2.4) continue;
    const size = clamp((rise + 0.1) / (f.height + 0.9), 0.28, 1), p = k.at(s, side * (toe + 2.9 * size)); if (k.clearOf(p.x, p.z) < 2.6) continue; const tilt = rng.range(0.2, 0.32), sn = dsin(p.psi), cs = dcos(p.psi);
    out.add(f, p.x, road.y[i] - 0.5, p.z, datan2(-side * cs, side * sn) + rng.range(-0.15, 0.15), size, side * sn * tilt, side * cs * tilt, rng.next()); const w = f.wide * size, a = k.at(s - w * 0.4, side * (toe + 0.5)), b = k.at(s + w * 0.4, side * (toe + 0.5)); out.segment(a.x, a.z, b.x, b.z, 0.45, road.y[i] + f.height * size - 1, Hit.Rock); zones.push({ x: p.x, z: p.z, r: w * 0.45 }); last = s + w * rng.range(0.8, 1.6);
  } }
  // termite mounds in loose towns, some near enough to the road to be respected
  for (let t = 0, made = 0; t < 1200 && made < Math.round(L / 75); t++) {
    const s = rng.range(40, L + 60), side = rng.chance(0.5) ? 1 : -1; if (c.n2.at(s / 150, side * 9 + 4) < 0.08) continue; const off = 2.6 + 32 * rng.next() ** 2, p = k.at(s, side * (k.half(s, side) + off)), kind = MOUNDS[off < 6 ? 1 : rng.int(0, 2)], size = rng.range(0.7, 1.2), r = kind[2] * size;
    if (off < 9 && !k.free(s - 2, s + 2, side) || k.clearOf(p.x, p.z) < off - 1.5 || k.wetAt(p.x, p.z) > 0.5 || k.onBranch(p.x, p.z, r + 1.6) || !roomy(p.x, p.z, r + 0.6) || level(p.x, p.z, r) > 0.5) continue;
    out.add(one(kind[0], kind[1]), p.x, p.y - 0.18, p.z, rng.range(0, 6.283), size, (rng.next() - 0.5) * 0.12, (rng.next() - 0.5) * 0.12, rng.next()); zones.push({ x: p.x, z: p.z, r: r + 0.5 }); out.circle(p.x, p.z, r * 0.9, p.y + kind[1] * size * 0.85, Hit.Rock); made++;
  }
  // crocodiles: some lie on the bank in the sun, some in the water; none within eight metres of the road
  for (const p of pools) if (!p.dry) crocodiles(p);

  function crocodiles(p: Pool) {
    const there: [number, number][] = [], beast = (x: number, y: number, z: number, yaw: number, path: number[], n: number) => { there.push([x, z]); props.push({ type: BEAST + 'croc', x, y, z, yaw, s: p.s, d: 0, seed: rng.int(0, 999999), path, n }); };
    // where the road goes through the water, the first four lie in full view of whoever comes: beyond the crossing or beside it, as near as they may
    const j = k.ix(p.s), ahead = (x: number, z: number) => (road.x[j] - x) * dsin(road.psi[j]) + (road.z[j] - z) * dcos(road.psi[j]);
    for (let t = 0, want = p.ford ? 8 : 5; t < 2600 && there.length < want; t++) {
      const i = rng.int(1, p.count - 2), side = rng.chance(0.5) ? 1 : -1, ax = p.x[i + 1] - p.x[i - 1], az = p.z[i + 1] - p.z[i - 1], l = Math.sqrt(ax * ax + az * az) || 1, nx = -az / l * side, nz = ax / l * side, swims = there.length % 3 === 2, o = swims ? p.half[i] * rng.range(0, 0.6) : p.half[i] + rng.range(1.6, 3.4), x = p.x[i] + nx * o, z = p.z[i] + nz * o;
      const away = k.clearOf(x, z), show = p.ford && there.length < 4 && t < 2000; if (away < 8 || away > (show ? 13 : 60) || show && ahead(x, z) < -3 || there.some(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < 20) || swims && k.wetAt(x, z) < 0.99 || !swims && (k.wetAt(x, z) > 0.9 || !roomy(x, z, 1.2))) continue;
      if (swims) { beast(x, p.y - AFLOAT, z, rng.range(0, 6.283), [0, 0], 1); continue; }
      const gx = (ground.height(x + 1, z) - ground.height(x - 1, z)) / 2, gz = (ground.height(x, z + 1) - ground.height(x, z - 1)) / 2; if (gx * gx + gz * gz > 0.09) continue;
      beast(x, ground.height(x, z), z, datan2(nx, nz) + rng.range(-0.9, 0.9), [gx, gz], 0); zones.push({ x, z, r: 2.4 }); // its nose points at the water
    }
  }
  function roomy(x: number, z: number, r: number) { return zones.every(q => (q.x - x) ** 2 + (q.z - z) ** 2 > (q.r + r) ** 2); }
  function tree(q: Species, x: number, z: number, big: number) {
    if (k.clearOf(x, z) < 4.5 || k.onBranch(x, z, 2) || !roomy(x, z, 1.6)) return; const y = ground.height(x, z); out.add(q, x, y - 0.1, z, rng.next() * 6.2832, big, (rng.next() - 0.5) * 2 * q.lean, (rng.next() - 0.5) * 2 * q.lean, rng.next()); zones.push({ x, z, r: 2.6 }); if (k.clearOf(x, z) < 24) out.circle(x, z, q.radius * big, y + q.height * big, Hit.Tree);
  }
  /** puts an outcrop down as deep as its lowest edge asks for; false when the road, a track or water is nearer than `gap` */
  function outcrop(i: number, s: number, d: number, yaw: number, size: number, gap: number): boolean {
    const q = KOPJES[i], p = k.at(s, d), cs = dcos(yaw), sn = dsin(yaw), turned = (x: number, z: number): [number, number] => [p.x + (x * cs + z * sn) * size, p.z + (-x * sn + z * cs) * size]; let low = 1e9; if (k.onBranch(p.x, p.z, q.reach * size + 1.5)) return false;
    for (const [bx, bz, r] of q.blocks) { const [x, z] = turned(bx, bz); if (k.clearOf(x, z) < r * size + gap || k.wetAt(x, z) > 0.6) return false; low = Math.min(low, ground.height(x, z)); }
    const deep = 1.1 * size; if (p.y - low > deep * 1.6 || !roomy(p.x, p.z, q.reach * size * 0.6)) return false; const y = Math.min(p.y, low + deep * 0.5) - 0.12; out.add(one(RED[i], q.high), p.x, y, p.z, yaw, size, 0, 0, rng.next()); zones.push({ x: p.x, z: p.z, r: q.reach * size * 0.86 });
    for (const [bx, bz, r, top] of q.blocks) if (top > 0.25) { const [x, z] = turned(bx, bz); out.circle(x, z, r * size * 0.93, y + top * size, Hit.Rock); } props.push({ type: 'kopje', x: p.x, y, z: p.z, yaw, s, d, seed: rng.int(0, 65535), n: q.reach * size }); return true;
  }
}
