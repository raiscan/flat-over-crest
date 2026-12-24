import type { StageSpec } from '../contracts.ts';
import { Noise2 } from '../shared/noise.ts';
import { Rng } from '../shared/rng.ts';
import { clamp, lerp, saturate, smoothstep } from '../shared/mathx.ts';
import { datan2, dcos, dlog, dsin, wrap } from './dmath.ts';
import { landHeight, type Land } from './land.ts';
import { PLACE, type PlaceParams } from './places.ts';

/** a piece of road whose curvature changes evenly from k0 to k1 (straight, arc or clothoid) */
export interface Seg { len: number; k0: number; k1: number }
export type SectionKind = 'flow' | 'fast' | 'tech' | 'crest' | 'hairpin' | 'stack' | 'lake' | 'start' | 'finish';
export interface Feature { section: SectionKind; s0: number; s1: number; dir: number; radius: number; angle: number }
export interface Route { x: number; z: number; psi: number; segs: Seg[]; features: Feature[]; cost: number; length: number }

export const RUN_UP = 90, RUN_OUT = 200;

interface SectionStyle { len: [number, number]; radius: [number, number]; angle: [number, number]; gap: [number, number]; link: number; compound: number; alternate: number }
const STYLE: Record<SectionKind, SectionStyle> = {
  start: { len: [0, 0], radius: [150, 300], angle: [0.2, 0.4], gap: [60, 80], link: 0, compound: 0, alternate: 0.5 },
  finish: { len: [0, 0], radius: [150, 300], angle: [0.2, 0.4], gap: [60, 80], link: 0, compound: 0, alternate: 0.5 },
  fast: { len: [280, 420], radius: [105, 270], angle: [0.25, 0.75], gap: [35, 105], link: 0.35, compound: 0.15, alternate: 0.75 },
  flow: { len: [320, 520], radius: [55, 140], angle: [0.45, 1.25], gap: [15, 60], link: 0.55, compound: 0.3, alternate: 0.8 },
  tech: { len: [200, 340], radius: [24, 55], angle: [0.7, 1.9], gap: [10, 38], link: 0.5, compound: 0.3, alternate: 0.72 },
  crest: { len: [260, 420], radius: [220, 420], angle: [0.12, 0.4], gap: [105, 160], link: 0, compound: 0, alternate: 0.7 },
  hairpin: { len: [150, 260], radius: [10.5, 14], angle: [2.4, 3.05], gap: [55, 110], link: 0, compound: 0, alternate: 1 },
  stack: { len: [300, 520], radius: [9.5, 11.5], angle: [2.75, 3.12], gap: [70, 170], link: 0, compound: 0, alternate: 1 },
  lake: { len: [260, 420], radius: [60, 170], angle: [0.3, 0.9], gap: [25, 80], link: 0.5, compound: 0.2, alternate: 0.7 },
};

/** what follows what: tension and release, with a set piece before half way and another near the end */
function planSections(spec: StageSpec, rng: Rng): { kind: SectionKind; until: number }[] {
  const D = spec.difficulty, pick = (w: Partial<Record<SectionKind, number>>, not?: SectionKind) => {
    const list = (Object.keys(w) as SectionKind[]).filter(k => k !== not && w[k]! > 0); return rng.weighted(list, k => w[k]!);
  };
  const base: Partial<Record<SectionKind, number>> = {
    glen: { flow: 3, fast: 1.6 - D * 0.6, tech: 1 + D * 1.6, crest: 0.8, hairpin: 0.35 + D * 0.3 },
    jarvi: { flow: 1.5, fast: 3, tech: 0.2 + D * 0.7, crest: 2.4, lake: 0.8 },
    fjell: { flow: 3, fast: 2, tech: 0.8 + D * 1.4, crest: 0.8, hairpin: 0.1 + D * 0.35 },
    col: { flow: 2.2, tech: 1.2 + D, fast: 0.7, stack: 1.4 },
    terra: { flow: 2.6, fast: 1.6, tech: 1 + D * 1.4, crest: 1, hairpin: 0.3 + D * 0.4 },
  }[spec.place];
  const set: SectionKind[] = { glen: ['crest', 'lake', 'hairpin'], jarvi: ['crest', 'lake', 'crest'], fjell: ['crest', 'hairpin', 'lake'], col: ['stack', 'stack'], terra: ['crest', 'hairpin'] }[spec.place] as SectionKind[];
  const out: { kind: SectionKind; until: number }[] = []; let s = 0, last: SectionKind | undefined, done = 0;
  const marks = [rng.range(0.24, 0.36), rng.range(0.6, 0.72)].map(f => f * spec.length), order = [rng.pick(set), rng.pick(set)];
  if (order[0] === order[1] && spec.place !== 'col') order[1] = set[(set.indexOf(order[0]) + 1) % set.length];
  while (s < spec.length) {
    let kind: SectionKind;
    if (done < marks.length && s >= marks[done] - 120) kind = order[done++]; else kind = s === 0 ? pick({ flow: 2, fast: 2 }) : pick(base, last);
    const st = STYLE[kind]; s += rng.range(st.len[0], st.len[1]) * (kind === 'stack' && spec.length > 3000 ? 1.15 : 1); out.push({ kind, until: s }); last = kind;
  }
  return out;
}

interface Node {
  parent: Node | null; x: number; z: number; psi: number; s: number; y: number; cost: number; dir: number;
  segs: Seg[]; feat: Feature | null; pts: Float64Array; quiet: number; climb: number; done: boolean; finishAt: number;
}

export function corner(radius: number, angle: number, dir: number, exitRatio = 1): Seg[] {
  // clothoid in, arc, clothoid out; the easing is what lets a driver turn the wheel smoothly
  const ease = clamp(radius * 0.38 + 5, 8, 46); let k = 1 / radius, arc = angle * radius - ease;
  if (exitRatio !== 1) { // two radii in one corner: tightens or opens
    const k2 = k / exitRatio, half = Math.max(4, arc * 0.5), mid = Math.min(18, half);
    return [{ len: ease, k0: 0, k1: dir * k }, { len: half, k0: dir * k, k1: dir * k }, { len: mid, k0: dir * k, k1: dir * k2 }, { len: Math.max(4, half * exitRatio), k0: dir * k2, k1: dir * k2 }, { len: ease, k0: dir * k2, k1: 0 }];
  }
  if (arc < 3) { arc = 3; k = angle / (arc + ease); }
  return [{ len: ease, k0: 0, k1: dir * k }, { len: arc, k0: dir * k, k1: dir * k }, { len: ease, k0: dir * k, k1: 0 }];
}

function lakePenalty(land: Land, x: number, z: number, h: number, cs: number, sn: number): number {
  let p = 0;
  for (const l of land.lakes) {
    const dx = x - l.x, dz = z - l.z, r = l.radius * 1.15; if (dx * dx + dz * dz > r * r) continue;
    const up = h - l.y; if (up < 1.6) p += (1.6 - up) * (1.6 - up) * 1.6 + 1.2;
    else if (up < 11) { const g = land.near, o = 42; if (g.bilinear(x + cs * o, z - sn * o) < l.y || g.bilinear(x - cs * o, z + sn * o) < l.y) p -= 0.42; } // along the shore is where we want to be
  }
  return p;
}

/** try many next pieces from the best roads so far, keep the best, repeat until the finish */
export function searchRoute(spec: StageSpec, land: Land, run: number, width = 34, tries = 7): Route | null {
  const P = PLACE[spec.place], rng = new Rng(spec.seed, 1000 + run * 77), wander = new Noise2(spec.seed + run * 911), col = spec.place === 'col';
  const sections = planSections(spec, rng), near = land.near, L = spec.length, D = spec.difficulty;
  const psi0 = datan2(-land.dirX, -land.dirZ), up = rng.chance(0.65) ? 1 : -1;
  const scaleR = lerp(1.18, 0.85, D), lively = { glen: 0.34, jarvi: 0.12, fjell: 0.4, col: 0.9, terra: 0.46 }[spec.place], steepWant = spec.place === 'col' ? 0.26 : 0;
  const step = (node: Node, segs: Seg[], feat: Feature | null, dir: number): Node | null => {
    let { x, z, psi, s, y } = node, cost = node.cost, len = 0; for (const g of segs) len += g.len;
    const pts = new Float64Array(3 * (Math.floor(len / 16) + 1)); let np = 0, along = 0, nextPt = 8;
    for (const g of segs) {
      const n = Math.max(1, Math.round(g.len / 4)), d = g.len / n, kk = (g.k1 - g.k0) / n;
      for (let i = 0; i < n; i++) {
        const k = g.k0 + kk * (i + 0.5), dp = k * d, m = psi + dp * 0.5, q = d * (1 - dp * dp / 24);
        const sn = dsin(m), cs = dcos(m); x -= sn * q; z -= cs * q; psi += dp; s += d; along += d;
        const out = Math.max(Math.abs(x), Math.abs(z)) - land.reach + 260; if (out > 260) return null;
        if (out > 0) cost += out * out * 0.00012 * d;
        const h = near.bilinear(x, z), hx = near.bilinear(x + cs * 9, z - sn * 9) - near.bilinear(x - cs * 9, z + sn * 9);
        const want = clamp((h - y) * 0.3, -P.maxGrade * d, P.maxGrade * d); y += want;
        const off = Math.abs(h - y), side = Math.abs(hx) / 18, gr = Math.abs(want) / d, tight = Math.abs(k) > 0.05;
        let c = 0;
        if (off > 0.5) c += (off - 0.5) * (off - 0.5) * (col ? 0.09 : 0.2);
        const gLim = col ? 0.085 : 0.075; if (gr > gLim) c += (gr - gLim) * (gr - gLim) * 700;
        const sLim = col ? 0.6 : 0.2; if (side > sLim) c += (side - sLim) * (side - sLim) * (tight ? 14 : 7);
        if (steepWant && side < steepWant) c += (steepWant - side) * (tight ? 9 : 3.5); // hairpins need a hillside to climb
        c += lakePenalty(land, x, z, h, cs, sn);
        // flat land is dull: a road should climb, dip and lean on a hillside
        c += lively * Math.max(0, 1 - gr / 0.035) * Math.max(0, 1 - side / 0.09); c -= lively * 0.5 * Math.min(1, gr / 0.06);
        if (!col) { const side = -x * land.dirZ + z * land.dirX, target = psi0 + 0.95 * wander.at(s / 850, 0.5) + clamp(side / 900, -0.7, 0.7); c += 0.16 * (1 - dcos(psi - target)) + 0.5 * Math.max(0, -dcos(psi - psi0)); }
        else { const climb = up * want / d; c += 1.5 * Math.max(0, 0.075 - climb) / 0.075; } // the mountain road earns its height, steadily
        if (s > 0 && s < L) cost += c * d * 0.25; else cost += c * d * 0.12;
        if (along >= nextPt && np + 3 <= pts.length) { pts[np++] = x; pts[np++] = z; pts[np++] = y; nextPt += 16; }
      }
    }
    return { parent: node, x, z, psi, s, y, cost, dir, segs, feat, pts: pts.subarray(0, np) as Float64Array, quiet: node.quiet, climb: node.climb, done: false, finishAt: 0 };
  };
  /** far enough from every earlier part of itself */
  const clear = (n: Node): boolean => {
    const own = n.pts, minD = col ? 30 : 62; let back = 0;
    for (let a = n.parent; a; a = a.parent) {
      const q = a.pts;
      for (let i = 0; i < own.length; i += 3) for (let j = q.length - 3; j >= 0; j -= 3) {
        const dx = own[i] - q[j], dz = own[i + 1] - q[j + 1], dd = dx * dx + dz * dz; if (dd > minD * minD) continue;
        const gap = back + (q.length - j) / 3 * 16 + (i / 3) * 16;
        if (gap < 80) continue;
        if (dd < 17.5 * 17.5) return false; // points are 16 m apart, so this keeps the real distance above 15
        if (gap < 110) continue;
        if (!col || Math.abs(own[i + 2] - q[j + 2]) < 5.5) return false;
      }
      back += a.pts.length / 3 * 16;
    }
    return true;
  };

  // ---- places to begin
  let beam: Node[] = [];
  for (let t = 0; t < 90; t++) {
    const u = col ? rng.range(-0.2, 0.2) * L : -L * rng.range(0.27, 0.33), spread = col ? 0 : 420, v = col ? (up > 0 ? rng.range(-900, -420) : rng.range(-350, 350)) : rng.range(-spread, spread);
    const x = u * land.dirX - v * land.dirZ, z = u * land.dirZ + v * land.dirX, psi = psi0 + (col ? (rng.chance(0.5) ? 0 : Math.PI) + rng.range(-0.3, 0.3) : rng.range(-0.7, 0.7));
    const n: Node = { parent: null, x, z, psi, s: -RUN_UP, y: near.bilinear(x, z), cost: 0, dir: rng.chance(0.5) ? 1 : -1, segs: [], feat: null, pts: new Float64Array(0), quiet: 0, climb: 0, done: false, finishAt: 0 };
    const m = step(n, [{ len: RUN_UP + rng.range(55, 85), k0: 0, k1: 0 }], { section: 'start', s0: -RUN_UP, s1: 0, dir: 0, radius: 0, angle: 0 }, n.dir); if (m) beam.push(m);
  }
  beam.sort((a, b) => a.cost - b.cost); beam.length = Math.min(beam.length, 16);

  const finished: Node[] = [], endAt = L - 150;
  for (let target = 90; beam.length && target < L + 400; target += 90) {
    const ready: Node[] = []; let open = beam;
    while (open.length) {
      const again: Node[] = [];
      for (const node of open) {
        if (node.s >= target) { ready.push(node); continue; }
        if (node.s > endAt) { // straight over the line, then a gentle bend to stop in
          for (let t = 0; t < 5; t++) {
            const line = 125 + rng.range(0, 20), turn = corner(rng.range(150, 320), rng.range(0.15, 0.6), t & 1 ? 1 : -1); let tl = 0; for (const g of turn) tl += g.len;
            const f = step(node, [{ len: line + 40, k0: 0, k1: 0 }, ...turn, { len: Math.max(1, RUN_OUT + 10 - 40 - tl), k0: 0, k1: 0 }], { section: 'finish', s0: node.s, s1: node.s + line, dir: 0, radius: 0, angle: 0 }, node.dir);
            if (f && clear(f)) { f.done = true; f.finishAt = node.s + line; f.cost += Math.abs(f.finishAt - L) * 0.05; finished.push(f); }
          }
          continue;
        }
        const sec = sections.find(q => node.s < q.until) ?? sections[sections.length - 1], st = STYLE[sec.kind];
        for (let t = 0; t < tries; t++) {
          const dir = rng.chance(st.alternate) ? -node.dir : node.dir, linked = rng.chance(st.link) && node.feat!.section !== 'start';
          let R = rng.range(0, 1); R = lerp(st.radius[0], st.radius[1], R * R * 0.5 + R * 0.5); if (sec.kind !== 'hairpin' && sec.kind !== 'stack') R *= scaleR;
          const ang = rng.range(st.angle[0], st.angle[1]) * (sec.kind === 'stack' || sec.kind === 'hairpin' ? 1 : lerp(0.88, 1.1, D));
          const gap = linked ? rng.range(0, 5) : rng.range(st.gap[0], st.gap[1]) * (R < 30 && sec.kind === 'tech' ? 1.3 : 1);
          const ratio = rng.chance(st.compound) ? (rng.chance(0.5) ? rng.range(0.55, 0.75) : rng.range(1.4, 1.9)) : 1;
          // between two hairpins the road follows the hillside a little instead of running dead straight
          const sway = col && gap > 64 ? (rng.chance(0.5) ? 1 : -1) / rng.range(95, 210) : 0, part = (gap - 24) / 4;
          const lead: Seg[] = sway ? [{ len: 12, k0: 0, k1: 0 }, { len: part, k0: 0, k1: sway }, { len: part, k0: sway, k1: 0 }, { len: part, k0: 0, k1: -sway }, { len: part, k0: -sway, k1: 0 }, { len: 12, k0: 0, k1: 0 }] : [{ len: gap, k0: 0, k1: 0 }];
          const turn = corner(R, ang, dir, ratio), segs = [...lead, ...turn];
          const child = step(node, segs, { section: sec.kind, s0: node.s + gap, s1: 0, dir, radius: ratio < 1 ? R * ratio : R, angle: ang }, dir); if (!child) continue;
          child.feat!.s1 = child.s;
          // rhythm: no long stretch without something to do, and no three corners of the same kind in a row
          const cls = Math.round(dlog(R) * 2.308), easy = R * ratio > 190; child.quiet = easy ? node.quiet + child.s - node.s : gap * 0.6; if (child.quiet > 175) child.cost += (child.quiet - 175) * (spec.place === 'jarvi' ? 0.02 : 0.05);
          const was = node.climb; child.climb = (was % 1000) * 1000 + cls; if (was % 1000 === cls) child.cost += Math.floor(was / 1000) === cls ? 2.6 : 0.7;
          if (gap > 118 && sec.kind !== 'crest' && sec.kind !== 'stack') child.cost += 4;
          if (sec.kind === 'crest') { // straight over the top of something
            const a = near.bilinear(node.x, node.z), hx = -dsin(node.psi), hz = -dcos(node.psi), m = near.bilinear(node.x + hx * gap * 0.5, node.z + hz * gap * 0.5), b = near.bilinear(node.x + hx * gap, node.z + hz * gap);
            child.cost -= clamp((m - (a + b) / 2) * 1.2, -4, 7);
          }
          (child.s >= target ? ready : again).push(child);
        }
      }
      again.sort((a, b) => a.cost - b.cost); open = again.slice(0, width * 2);
    }
    ready.sort((a, b) => a.cost - b.cost);
    const next: Node[] = [], crowd = new Map<string, number>();
    for (const n of ready) {
      if (next.length >= width) break;
      const key = `${Math.round(n.x / 45)},${Math.round(n.z / 45)}`, c = crowd.get(key) ?? 0; if (c >= 3) continue;
      if (!clear(n)) continue;
      crowd.set(key, c + 1); next.push(n);
    }
    beam = next;
  }
  if (!finished.length) return null;
  finished.sort((a, b) => a.cost - b.cost);
  const end = finished[0], chain: Node[] = []; for (let n: Node | null = end; n; n = n.parent) chain.push(n); chain.reverse();
  const first = chain[0]; const segs: Seg[] = [], features: Feature[] = [];
  for (const n of chain) { for (const g of n.segs) if (g.len > 0.01) segs.push(g); if (n.feat) features.push(n.feat); }
  return { x: first.x, z: first.z, psi: first.psi, segs, features, cost: end.cost, length: end.finishAt };
}

export interface Line { count: number; s0: number; x: Float32Array; z: Float32Array; psi: Float32Array; k: Float32Array }

/** smallest distance between two parts of the road that are not neighbours, and where */
export function selfDistance(x: Float32Array, z: Float32Array, apart = 90): { d: number; i: number; j: number } {
  const n = x.length; let best = 1e12, bi = 0, bj = 0;
  for (let i = 0; i < n; i += 4) for (let j = i + apart; j < n; ) {
    const dx = x[i] - x[j], dz = z[i] - z[j], dd = dx * dx + dz * dz; if (dd < best) { best = dd; bi = i; bj = j; }
    j += Math.max(2, Math.floor(Math.sqrt(dd) - Math.sqrt(best))); // the road cannot come closer faster than one metre per metre
  }
  return { d: Math.sqrt(best), i: bi, j: bj };
}

/** exact centre line, one point per metre */
export function traceRoute(r: Route): Line {
  let total = 0; for (const g of r.segs) total += g.len;
  const count = Math.floor(Math.min(total, RUN_UP + r.length + RUN_OUT)) + 1, x = new Float32Array(count), z = new Float32Array(count), psi = new Float32Array(count), k = new Float32Array(count);
  let X = r.x, Z = r.z, A = r.psi, seg = 0, at = 0; const sub = 4, d = 1 / sub;
  const kAt = () => { while (seg < r.segs.length - 1 && at >= r.segs[seg].len) { at -= r.segs[seg].len; seg++; } const g = r.segs[seg]; return g.k0 + (g.k1 - g.k0) * saturate(at / g.len); };
  for (let i = 0; i < count; i++) {
    x[i] = X; z[i] = Z; psi[i] = A; k[i] = kAt();
    for (let q = 0; q < sub; q++) { at += d * 0.5; const c = kAt(); const m = A + c * d * 0.5; X -= dsin(m) * d; Z -= dcos(m) * d; A += c * d; at += d * 0.5; }
  }
  return { count, s0: -RUN_UP, x, z, psi, k };
}

/** the speed a good driver would carry, from corner grip, power and brakes: used for design, not for the simulation */
export function naturalSpeed(k: Float32Array, grade: Float32Array | null, P: PlaceParams, start: number): Float32Array {
  const n = k.length, v = new Float32Array(n);
  for (let i = 0; i < n; i++) v[i] = Math.min(P.topSpeed, Math.sqrt(P.grip / Math.max(1e-4, Math.abs(k[i]))));
  const pull = P.grip * 0.72; let u = 3;
  for (let i = 0; i < n; i++) { if (i < start) { continue; } const a = Math.min(pull, 190 / Math.max(6, u)) - 0.0022 * u * u - (grade ? 9.81 * grade[i] : 0); u = Math.min(v[i], Math.sqrt(Math.max(9, u * u + 2 * a))); v[i] = u; }
  for (let i = n - 2; i >= start; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * P.grip * 0.82));
  return v;
}

export { landHeight, wrap, smoothstep };
