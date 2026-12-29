import { describe, expect, test } from 'bun:test';
import { Hit, Surface, type ColliderData, type Ground, type GroundHit, type Reel, type SimEvent, type StageData, type SurfaceId, type Thud, type VehicleState } from '../../src/contracts.ts';
import { FoeDriver } from '../../src/game/foe.ts';
import { FOES } from '../../src/shared/foes.ts';
import { marketModels } from '../../src/gfx/loosemarket.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { BUSY, Loose, MOST, SHAPES, TAPES, thingsOf, type Body, type Stood } from '../../src/gfx/loose.ts';
import { pieceParts } from '../../src/gfx/loosemesh.ts';
import { layOut, type PropInstance } from '../../src/gfx/props/layout.ts';
import { dt, fixture, gas } from '../sim/fixture.ts';

const plain = (tilt = 0, surface: SurfaceId = Surface.Grass): Ground => {
  const l = 1 / Math.hypot(1, tilt), g: Ground = { height: x => tilt * x, sample: (x, z, out) => Object.assign(out, { y: g.height(x, z), nx: -tilt * l, ny: l, nz: 0, surface, wet: 0, s: -z, d: x }) }; return g;
};
const nothing: ColliderData = { circles: new Float32Array(0), segments: new Float32Array(0) };
const prop = (model: string, x: number, z: number, yaw = 0, sx = 1, seed = 0.37): PropInstance => ({ model, x, y: -0.04, z, yaw, sx, sy: 1, sz: 1, rise: 0, seed, mode: 0, leftFoot: 0, rightFoot: 0, person: -1 });
/** posts and bays along the road, as layout.ts puts them down */
const fence = (x: number, z: number, bays: number, along = Math.PI / 2, post = 'fence_post', bay = 'fence') => {
  const out: PropInstance[] = [], c = Math.cos(along) * 3, s = -Math.sin(along) * 3;
  for (let i = 0; i <= bays; i++) { out.push(prop(post, x + c * i, z + s * i, along, 1, (i * 0.37 + 0.11) % 1)); if (i < bays) out.push(prop(bay, x + c * (i + 0.5), z + s * (i + 0.5), along, 3, (i * 0.61 + 0.2) % 1)); } return out;
};
/** plastic barriers side by side across the road, red and white by turns */
const row = (x: number, n: number) => Array.from({ length: n }, (_, i) => prop('block' + (i & 1), x + i * 1.24, 0, 0, 1, (i * 0.37 + 0.11) % 1));
const car = () => ({ pos: [0, 0, 0], quat: [0, 0, 0, 1], vel: [0, 0, 0], angVel: [0, 0, 0] }) as unknown as VehicleState;
type Way = (t: number, out: VehicleState) => void;
/** straight on: past x at 8 m before the origin, that fast, with the nose turned that much */
const straight = (kmh: number, x = 0, turn = 0, y = 0): Way => (t, out) => {
  const v = kmh / 3.6; out.pos[0] = x - Math.sin(turn) * (v * t - 8); out.pos[1] = y; out.pos[2] = -Math.cos(turn) * (v * t - 8); out.quat[1] = Math.sin(turn / 2); out.quat[3] = Math.cos(turn / 2); out.vel[0] = -Math.sin(turn) * v; out.vel[2] = -Math.cos(turn) * v;
};

class Field {
  readonly heard: Thud['what'][] = []; readonly hidden = new Set<number>(); readonly swayed = new Map<number, number[]>(); shed = 0; readonly loose: Loose; private readonly car = car(); t = 0;
  constructor(props: PropInstance[], readonly ground = plain(), solid = nothing, people: Stood[] = [], snowy = false) {
    this.loose = new Loose(thingsOf(props), ground, solid, people, snowy, { shed: (...a) => { this.shed += a[7]; expect(a.slice(1).every(n => Number.isFinite(n))).toBe(true); }, thud: what => { this.heard.push(what); }, hide: (id, away) => { if (away) this.hidden.add(id); else this.hidden.delete(id); }, sway: (id, feet) => { this.swayed.set(id, [...feet as number[]]); } });
  }
  /** until everything lies still */
  drive(way: Way, seconds = 20, step = 1 / 60, each?: () => void) {
    for (const end = this.t + seconds; this.t < end; this.t += step) { way(this.t, this.car); this.loose.live(step, this.car, 'vesper'); each?.(); if (this.t > 2 && !this.loose.awake) break; } return this;
  }
  get loosened() { return this.loose.bodies.filter(b => !b.shape.still && !b.root); }
}
const state = (w: Loose) => JSON.stringify([w.bodies.map(b => [b.name, b.asleep, b.x, b.y, b.z, ...b.q, b.vx, b.vy, b.vz, b.wx, b.wy, b.wz, b.bend, b.age, b.rest]), w.strips.map(s => [...s.p]), w.things.map(t => t.gone)]);
/** how far its lowest corner is above the ground (below = negative) */
function clearance(b: Body, ground: Ground) {
  const m = b.m, o = b.mid, h = b.half; let low = Infinity;
  if (b.shape.drum) { // a round one, measured straight away from the slope: its two discs
    const c = [0, 1, 2].map(k => m[k] * o[0] + m[3 + k] * o[1] + m[6 + k] * o[2]), g = {} as GroundHit; ground.sample(b.x + c[0], b.z + c[2], g); const a = m[0] * g.nx + m[1] * g.ny + m[2] * g.nz; return (b.y + c[1] - g.y) * g.ny - Math.abs(a) * h[0] - h[1] * Math.sqrt(Math.max(0, 1 - a * a));
  }
  for (let i = 0; i < 8; i++) { const a = o[0] + (i & 1 ? h[0] : -h[0]), c = o[1] + (i & 2 ? h[1] : -h[1]), e = o[2] + (i & 4 ? h[2] : -h[2]); low = Math.min(low, b.y + m[1] * a + m[4] * c + m[7] * e - ground.height(b.x + m[0] * a + m[3] * c + m[6] * e, b.z + m[2] * a + m[5] * c + m[8] * e)); } return low;
}
function lying(f: Field) {
  expect(f.loose.awake).toBe(0);
  for (const b of f.loosened) { expect([b.x, b.y, b.z, ...b.q].every(Number.isFinite), b.name).toBe(true); expect(Math.hypot(...b.q)).toBeCloseTo(1, 6); expect(clearance(b, f.ground), `${b.name} at ${b.x.toFixed(1)} ${b.y.toFixed(2)} ${b.z.toFixed(1)}`).toBeWithin(-0.05, 0.05); }
}

const SETS: Record<string, () => PropInstance[]> = {
  bale0: () => [prop('bale0', 0.3, 0, 0.2)], bale1: () => [prop('bale1', -0.4, 0, 0.4)], arrow_L: () => [prop('arrow_L', 0.4, 0, 3)], sign: () => [prop('sign', 0.8, 0, 3)], split: () => [prop('split', -0.8, 0, 3)],
  snowpole: () => [prop('snowpole', 0.5, 0)], flags: () => [prop('flags', 0.2, 0)], fence: () => fence(-1.5, 0, 1, 0), tape: () => fence(-1.5, 0, 1, 0, 'stake', 'tape'),
  block: () => row(-1.24, 3),
};
for (const [name, props] of Object.entries(SETS)) test(`a car through ${name}: it flies, falls and lies on the ground, on a slope too`, () => {
  for (const tilt of [0, 0.16]) for (const kmh of [12, 40, 70, 100, 140, 190]) {
    const f = new Field(props(), plain(tilt)); let high = 0; f.drive(straight(kmh), 30, 1 / 60, () => { for (const b of f.loosened) high = Math.max(high, b.y - f.ground.height(b.x, b.z)); }); lying(f);
    expect(f.hidden.size).toBeGreaterThan(0); expect(f.loosened.length + f.loose.strips.length).toBeGreaterThan(0); expect(f.heard.length + f.shed).toBeGreaterThan(0); expect(high).toBeLessThan(5);
    for (const s of f.loose.strips) for (let i = 0; i < s.p.length; i += 3) { expect(Number.isFinite(s.p[i])).toBe(true); expect(s.p[i + 1]).toBeGreaterThan(f.ground.height(s.p[i], s.p[i + 2]) - 0.02); }
  }
});

/** how far each piece still goes once no car touches it any more and it has come down; how high it was; over many ways of hitting it */
function throws(what: (x: number, seed: number) => PropInstance[], kmh: number, surface: SurfaceId) {
  const far: number[] = [], high: number[] = [], away: number[] = []; for (const x of [-0.8, -0.3, 0.1, 0.6]) for (const seed of [0.07, 0.52, 0.93]) {
    const f = new Field(what(x, seed), plain(0, surface)), down = new Map<Body, [number, number]>(), top = new Map<Body, number>();
    f.drive(straight(kmh), 20, 1 / 60, () => { for (const b of f.loosened) { top.set(b, Math.max(top.get(b) ?? 0, b.y)); if (b.ride) down.delete(b); else if (!down.has(b) && b.air < 0.02) down.set(b, [b.x, b.z]); } });
    for (const b of f.loosened) { const d = down.get(b); high.push(top.get(b)!); away.push(Math.hypot(b.x - x, b.z)); if (d) far.push(Math.hypot(b.x - d[0], b.z - d[1])); }
  }
  const middle = (a: number[]) => [...a].sort((p, q) => p - q)[a.length >> 1]; return { far: Math.max(...far), usual: middle(far), high: Math.max(...high), away: middle(away) };
}
test('a crash, not a cartoon: how high and how far things go', () => {
  for (const kmh of [60, 100, 140]) {
    for (const model of ['arrow_L', 'sign', 'flags', 'snowpole', 'block0']) for (const surface of [Surface.Gravel, Surface.Grass]) { const t = throws((x, s) => [prop(model, x, 0, s, 1, s)], kmh, surface); expect(t.high, `${model} ${kmh}: height`).toBeLessThan(5); if (kmh === 140 && model !== 'snowpole' && model !== 'block0') expect(t.high, `${model}: height`).toBeGreaterThan(2.5); expect(t.far, `${model} ${kmh}`).toBeLessThan(surface === Surface.Grass ? 12 : 25); }
    const rails = (surface: SurfaceId) => throws(x => fence(x - 1.5, 0, 1, 0), kmh, surface), gravel = rails(Surface.Gravel), grass = rails(Surface.Grass); expect(gravel.far).toBeLessThan(28); expect(grass.far).toBeLessThan(12); expect(gravel.high).toBeLessThan(5);
  }
  for (const surface of [Surface.Gravel, Surface.Grass]) for (const kmh of [40, 60]) { const t = throws((x, s) => [prop('bale0', x, 0, s * 6, 1, s)], kmh, surface); expect(t.far).toBeLessThan(25); expect(t.away, `a bale at ${kmh}`).toBeWithin(10, 32); expect(t.high).toBeLessThan(3); }
});

describe('what becomes of it', () => {
  test('snow crumbles off a bale while it rolls, and what bursts is yellow inside', () => {
    const f = new Field(SETS.bale0(), plain(), nothing, [], true), seen: number[] = []; let turned = 0; f.drive(straight(40), 20, 1 / 60, () => { const b = f.loosened[0]; if (!b) return; if (b.snow > 0) turned += Math.hypot(b.wx, b.wy, b.wz) / 60; seen.push(b.snow); });
    expect(seen[0]).toBeGreaterThan(0.8); expect(seen.at(-1)).toBe(0); expect(turned).toBeWithin(2, 6.5); for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeWithin(Math.max(0, seen[i - 1] - 0.6), seen[i - 1] + 1e-9);
    expect(new Field(SETS.bale0(), plain(), nothing, [], true).drive(straight(120)).loosened.every(b => b.snow === 0)).toBe(true); expect(new Field(SETS.bale0()).drive(straight(40), 0.6).loosened[0].snow).toBe(0);
    const stump = new Field(SETS.arrow_L(), plain(), nothing, [], true).drive(straight(80)).loose.bodies.find(b => b.shape.still)!; expect(stump.snow).toBe(1);
  });
  test('a round bale rolls away when it is pushed and bursts when it is struck hard', () => {
    expect(new Field(SETS.bale0()).drive(straight(40)).loosened.map(b => b.name)).toEqual(['drum']);
    const f = new Field(SETS.bale0()).drive(straight(120)), lumps = f.loosened; expect(lumps).toHaveLength(4); expect(lumps.every(b => b.name.startsWith('lump'))).toBe(true); expect(f.shed).toBeGreaterThan(100);
    const hill = new Field([prop('bale0', 0.3, 0, Math.PI / 2)], plain(-0.2)).drive(straight(25), 12); expect(hill.loosened[0].x).toBeGreaterThan(6); // sideways down the slope
  });
  test('nothing stays in front of the car or on it', () => {
    for (const [name, props] of Object.entries(SETS)) for (const kmh of [40, 60, 90]) {
      const f = new Field(props()); f.drive(straight(kmh), 7); const at = 8 - kmh / 3.6 * f.t; for (const b of f.loosened) expect(Math.abs(b.z - at) > 3 || Math.abs(b.x) > 1.2 || b.asleep, `${name} at ${kmh}`).toBe(true);
    }
  });
  test('a board breaks off at its foot and leaves a stump where it stood', () => {
    const f = new Field([prop('arrow_R', 0.4, 0, 3), prop('snowpole', 0.4, -30)]).drive(straight(80)), names = f.loose.bodies.map(b => b.name); expect(names.sort()).toEqual(['arrow', 'arrowStump', 'pole', 'poleStump']);
    const stump = f.loose.bodies.find(b => b.name === 'arrowStump')!; expect([stump.x, stump.z]).toEqual([0.4, 0]); expect(f.heard.slice(0, 1)).toEqual(['board']); expect(f.heard).toContain('pole');
  });
  test('only the bay that was hit goes; the next ones stand and the posts lean', () => {
    const f = new Field(fence(-4.5, 0, 3, 0)).drive(straight(70)), gone = f.loose.things.filter(t => t.gone); expect(gone.map(t => t.kind)).toEqual(['bay']); expect(gone[0].x).toBe(0); lying(f);
    const posts = f.loose.bodies.filter(b => b.root); expect(posts).toHaveLength(2); for (const b of posts) expect(b.root!.angle).toBeWithin(0.02, 0.25); for (const b of f.loosened) expect(['half', 'rail', 'shard']).toContain(b.name);
  });
  test('along a fence it opens like a zip, bay after bay, and stops where the car leaves it', () => {
    const f = new Field(fence(0.9, 0, 14)), order: number[] = []; const way: Way = (t, out) => { straight(80)(t, out); if (out.pos[2] < -24) out.pos[0] = out.pos[2] / 6 + 4; }; // after eight bays the car turns away to the left
    f.drive(way, 20, 1 / 60, () => { f.loose.things.forEach((t, i) => { if (t.gone && t.kind === 'bay' && !order.includes(i)) order.push(i); }); expect(f.loose.awake).toBeLessThanOrEqual(90); });
    expect(order.length).toBeWithin(7, 11); expect(order).toEqual([...order].sort((a, b) => a - b)); expect(f.loose.things.at(-2)!.gone).toBe(false); lying(f);
  });
  test('tape tears off its stakes, trails behind the car and is let go', () => {
    const f = new Field(fence(-6, 0, 4, 0, 'stake', 'tape')); let trailing = false; f.drive(straight(60), 20, 1 / 60, () => { for (const s of f.loose.strips) if (s.on) trailing = true; });
    expect(trailing).toBe(true); expect(f.loose.strips.length).toBeGreaterThan(0); for (const s of f.loose.strips) { expect(s.on).toBe(null); for (let i = 3; i < s.p.length; i += 3) expect(Math.hypot(s.p[i] - s.p[i - 3], s.p[i + 1] - s.p[i - 2], s.p[i + 2] - s.p[i - 1])).toBeLessThan(s.link * 1.6); }
    expect(f.loose.things[0].gone || f.loose.things.at(-1)!.gone).toBe(false);
  });
  test('a row of plastic barriers opens where the car goes through, and the others stay', () => {
    const f = new Field(row(-3.72, 7)).drive(straight(60)), gone = f.loose.things.filter(t => t.gone); expect(gone.length).toBeWithin(1, 4); for (const t of gone) expect(Math.abs(t.x)).toBeLessThan(2); expect(f.loosened.map(b => b.name)).toEqual(gone.map(() => 'block')); expect(f.heard).toContain('dropboard'); lying(f);
  });
  test('what shuts the longer way of a circuit is there only when it is shut, however often everything stands again', () => {
    const f = new Field([...SETS.arrow_L!(), ...row(-1.24, 3)]), w = f.loose; w.away = 1; w.reset(); expect([...f.hidden]).toEqual([1, 2, 3]); f.drive(straight(60)); expect(f.loosened.map(b => b.name)).toEqual(['arrow']); w.reset(); expect([...f.hidden]).toEqual([1, 2, 3]);
    w.away = Infinity; w.reset(); expect(f.hidden.size).toBe(0); f.t = 0; f.drive(straight(60)); expect(f.loosened.filter(b => b.name === 'block').length).toBeGreaterThan(0); w.reset(); expect(f.hidden.size).toBe(0);
  });
  test('an arch gives at its foot and stands again', () => {
    const f = new Field([{ ...prop('start', 0, 0), sx: 9.2 }]); let most = 0; f.drive(straight(60, 4.2), 20, 1 / 60, () => { for (const feet of f.swayed.values()) most = Math.max(most, ...feet.map(Math.abs)); });
    expect(most).toBeWithin(0.2, 2); expect(f.swayed.get(0)).toEqual([0, 0, 0, 0]); expect(f.hidden.size).toBe(0);
  });
  test('a car high above, beside it or standing still leaves it alone', () => {
    for (const [name, props] of Object.entries(SETS)) { const f = new Field(props()); f.drive(straight(60, 0, 0, 4), 3); f.t = 0; f.drive(straight(60, 9), 3); expect(f.hidden.size, name).toBe(0); expect(f.loose.bodies).toHaveLength(0); }
  });
  test('what lies about is struck again', () => {
    const f = new Field(SETS.bale0()).drive(straight(40)), b = f.loosened[0], x = b.x, z = b.z; f.t = 0; f.drive((t, out) => { straight(50, x)(t, out); out.pos[2] += z; }); expect(Math.hypot(b.x - x, b.z - z)).toBeGreaterThan(3); lying(f);
  });
  test('it bounces off a wall, and slips past people or flies over their heads', () => {
    const people: Stood[] = []; for (let i = 0; i < 40; i++) for (const side of [-4, 4]) people.push({ x: side, y: 0, z: -i * 1.5 - 1, r: 0.9 }); // close on both sides
    for (const props of Object.values(SETS)) for (const kmh of [50, 100, 150]) { const f = new Field(props(), plain(), nothing, people); f.drive(straight(kmh), 20, 1 / 60, () => { for (const b of f.loosened) if (b.y < 1.9) for (const p of people) expect(Math.hypot(b.x - p.x, b.z - p.z)).toBeGreaterThan(0.75); }); }
    const wall = { circles: new Float32Array(0), segments: Float32Array.of(-20, -14, 20, -14, 0.3, 50, Hit.Wall) }, f = new Field(SETS.bale0(), plain(), wall).drive((t, out) => straight(60)(Math.min(t, 1), out)); expect(f.loosened[0].z).toBeGreaterThan(-14);
  });
});

describe('time and replay', () => {
  const props = () => [...SETS.bale0(), ...fence(-4.5, -20, 3, 0), prop('arrow_L', 0.4, -40, 3), prop('bale1', 0.2, -60), ...fence(-6, -80, 4, 0, 'stake', 'tape'), prop('snowpole', 0.3, -95), ...fence(0.9, -120, 9)];
  const reel = (way: Way, duration: number) => ({ time: 0, duration, sample: (t: number, out: VehicleState) => { way(t, out); } }) as Reel & { time: number };
  test('the same drive leaves the same heap, in pictures of any length nearly so', () => {
    const a = new Field(props()).drive(straight(80)), b = new Field(props()).drive(straight(80)); expect(state(a.loose)).toBe(state(b.loose)); const c = new Field(props()).drive(straight(80), 25, 1 / 37); lying(c); expect(c.loose.things.map(t => t.gone)).toEqual(a.loose.things.map(t => t.gone));
  });
  test('a new run: everything stands again at once', () => {
    const f = new Field(props()).drive(straight(80)), first = state(f.loose); f.loose.reset(); expect(f.hidden.size).toBe(0); expect(f.loose.bodies).toHaveLength(0); expect(f.loose.strips).toHaveLength(0); expect(f.loose.things.some(t => t.gone || t.lean)).toBe(false);
    f.t = 0; f.drive(straight(80)); expect(state(f.loose)).toBe(first);
  });
  test('jumping about in a replay ends in the same place as watching it', () => {
    const r = reel(straight(80), 14), watched = new Field(props()), jumped = new Field(props()); const at = new Map<number, string>();
    for (let i = 0; i <= 14 * 60; i++) { r.time = i / 60; watched.loose.replay(r, 'vesper'); if (i % 90 === 0) at.set(i, state(watched.loose)); }
    for (const i of [810, 90, 360, 270, 720, 180, 0, 810, 540]) { r.time = i / 60; jumped.loose.replay(r, 'vesper'); expect(state(jumped.loose), `second ${i / 60}`).toBe(at.get(i)!); }
    const slow = new Field(props()); for (let t = 0; t <= 6; t += 1 / 240) { r.time = t; slow.loose.replay(r, 'vesper'); } r.time = 6; slow.loose.replay(r, 'vesper'); expect(state(slow.loose)).toBe(at.get(360)!);
  });
  test('a rival alone breaks the jars, even after winding the film back and forth', () => {
    const { stage, ground } = fixture(), foe = new FoeDriver(FOES[0], stage, ground, .9, 1), r = reel(straight(72, 80), 3);
    const props = [prop('market:jar', 0, 0)], watched = new Field(props), jumped = new Field(props);
    for (let i = 0; i <= 90; i++) { straight(72)(i / 60, foe.car); foe.tape.push(foe.car, i / 60); }
    r.rival = foe;
    for (let i = 0; i <= 180; i++) { r.time = i / 60; watched.loose.replay(r, 'vesper'); }
    expect(watched.hidden.has(0)).toBe(true);
    for (const time of [3, .1, 3]) {
      r.time = time; jumped.loose.replay(r, 'vesper');
      if (time === 3) expect(state(jumped.loose)).toBe(state(watched.loose)); else expect(jumped.hidden.size).toBe(0);
    }
    r.rival = null; jumped.loose.reset(); jumped.loose.replay(r, 'vesper'); expect(jumped.hidden.size).toBe(0);
  });
  test('a long jump makes no noise and does not take long', () => {
    const f = new Field(props()), r = reel((t, out) => straight(80)(t - 200, out), 300); r.time = 230; const t0 = performance.now(); f.loose.replay(r, 'vesper'); expect(performance.now() - t0).toBeLessThan(400); expect(f.loose.bodies.length).toBeGreaterThan(10); expect(f.heard).toHaveLength(0);
  });
  test('two cars: each one strikes what it meets', () => {
    const f = new Field([prop('bale0', 0, 0), prop('bale0', 6, 0)]), a = car(), b = car(); for (let t = 0; t < 14; t += dt) { straight(50)(t, a); straight(60, 6)(t, b); f.loose.live(dt, a, 'vesper', b, 'tarn'); } expect(f.loosened).toHaveLength(2); lying(f);
  });
  test('a whole field of bales stays within bounds', () => {
    const many: PropInstance[] = []; for (let i = 0; i < 300; i++) many.push(prop('bale' + i % 2, (i % 3 - 1) * 0.9, -i * 1.2, i)); for (let i = 0; i < 80; i++) many.push(...fence(-1.5, -370 - i * 2, 1, 0, 'stake', 'tape'));
    const f = new Field(many); let most = 0; f.drive(straight(150), 40, 1 / 60, () => { most = Math.max(most, f.loose.awake); expect(f.loose.bodies.length).toBeLessThanOrEqual(MOST); expect(f.loose.strips.length).toBeLessThanOrEqual(TAPES); }); /* 90 pieces, the tapes, and what the car wakes up again */ expect(most).toBeWithin(BUSY, 145); lying(f);
  });
});

describe('the shapes', () => {
  test('the market falls apart on the first pass and stands again after a restart', () => {
    for (const [name, count] of [['stall_spice', 6], ['cart', 1], ['jar', 12], ['crate', 7], ['baskets', 15], ['sacks', 4], ['skeins', 1], ['vat', 1], ['plant', 1]] as const) {
      const f = new Field([prop('market:' + name, 0, 0)]).drive(straight(75), .9);
      expect(f.hidden.has(0)).toBe(true); expect(f.loosened.length).toBe(count);
      for (const b of f.loosened) expect([b.x, b.y, b.z].every(Number.isFinite)).toBe(true);
      f.loose.reset(); expect(f.hidden.size).toBe(0); expect(f.loosened.length).toBe(0);
    }
  });
  test('every piece is cut from what stands there, and fills the box it is thought to fill', async () => {
    const nodes = await Promise.all(['dressing', 'rallycross'].map(async f => parseGLB(await Bun.file(`assets/props/${f}.glb`).arrayBuffer()))), stock = marketModels(parseGLB(await Bun.file('assets/props/medina.glb').arrayBuffer())), parts = pieceParts(new Map([...nodes.flat(), ...stock].map(n => [n.name, n])));
    for (const [name, shape] of Object.entries(SHAPES)) for (const key of name === 'arrow' ? ['arrow_L', 'arrow_R'] : name === 'sign' ? ['sign', 'split'] : name === 'block' ? ['block0', 'block1'] : [name]) {
      const p = parts.get(key)!; expect(p, key).toBeDefined(); expect(p.index.length, key).toBeGreaterThan(20); expect(p.position.every(Number.isFinite) && p.normal.every(Number.isFinite), key).toBe(true); expect(Math.max(...p.index), key).toBeLessThan(p.position.length / 3); expect(p.uv?.length).toBe(p.position.length / 3 * 2); expect(p.color?.length).toBe(p.position.length / 3 * 4);
      if ('still' in shape && shape.still) continue; /* its box is of no use: it never moves */
      for (let k = name === 'flag' ? 1 : 0; k < 3; k++) { let low = Infinity, high = -Infinity; /* cloth is no obstacle; single stalks stand off a lump */ for (let i = k; i < p.position.length; i += 3) { low = Math.min(low, p.position[i]); high = Math.max(high, p.position[i]); } const at = shape.at[k] + shape.mid[k]; expect(Math.abs((low + high) / 2 - at), `${key} ${'xyz'[k]}: ${low.toFixed(2)}…${high.toFixed(2)}`).toBeLessThan(0.12); expect(Math.abs((high - low) / 2 - shape.half[k]), `${key} ${'xyz'[k]}: ${low.toFixed(2)}…${high.toFixed(2)}`).toBeLessThan(name.startsWith('lump') ? 0.2 : 0.12); }
    }
    expect(parts.has('tape')).toBe(true);
  });
  test('a fence and a tape of a stage know their posts', () => {
    const placement = { x: 0, y: 0, z: 0, yaw: 0, s: 0, d: 6, seed: 2719 }, path = [5, 0, 0, 5, 0, -3, 5, 0, -6, 5, 0, -9];
    const stage = { spec: { place: 'glen', seed: 110 }, road: { s0: 0, count: 1, halfL: [3], halfR: [4] }, props: [{ ...placement, type: 'fence', path }, { ...placement, type: 'tape', path }, { ...placement, type: 'bale' }], colliders: nothing } as unknown as StageData;
    const things = thingsOf(layOut(stage, plain()).props), bays = things.filter(t => t.half); expect(bays).toHaveLength(6); for (const b of bays) { expect(b.ends.map(e => e?.kind)).toEqual(b.kind === 'bay' ? ['post', 'post'] : ['stake', 'stake']); b.ends.forEach((e, k) => { const side = k * 2 - 1; expect(e!.x).toBeCloseTo(b.x + b.cos * b.half * side, 5); expect(e!.z).toBeCloseTo(b.z - b.sin * b.half * side, 5); }); }
  });
});

describe('what the drive feels', () => {
  const past = (kind: number, z = -30) => { const f = fixture(); if (kind === Hit.Fence) f.stage.colliders.segments = Float32Array.of(-1.5, z, 1.5, z, 0.06, 0.8, kind); else if (kind === Hit.Block) f.stage.colliders.segments = Float32Array.of(-1.84, z, -0.64, z, 0.22, 0.86, kind, -0.6, z, 0.6, z, 0.22, 0.86, kind, 0.64, z, 1.84, z, 0.22, 0.86, kind); else if (kind >= 0) f.stage.colliders.circles = Float32Array.of(0.5, z, 0.03, 1.7, kind); return f; };
  test('a fence and a pole cost very little and turn nobody round', () => {
    const run = (kind: number) => { const v = past(kind).vehicle(), events: SimEvent[] = []; for (let i = 0; i < 300; i++) v.step(dt, gas(), events); return { v: v.state, hits: events.filter(e => e.type === 'impact') }; }, free = run(-1), rail = run(Hit.Fence), pole = run(Hit.Pole);
    expect(rail.hits.map(e => e.type === 'impact' && e.kind)).toEqual([Hit.Fence]); expect(pole.hits.map(e => e.type === 'impact' && e.kind)).toEqual([Hit.Pole]); expect(rail.v.speed).toBeWithin(free.v.speed * 0.97, free.v.speed); expect(pole.v.speed).toBeWithin(free.v.speed * 0.99, free.v.speed); for (const r of [rail, pole]) expect(Math.abs(r.v.pos[0] - free.v.pos[0])).toBeLessThan(0.1);
  });
  test('barriers across the joker take a good part of the speed, and nobody stands before them: slow or fast one comes through, straight on', () => {
    for (const speed of [0, 25]) for (const full of [true, false]) { const v = past(Hit.Block).vehicle(), c = v.state, events: SimEvent[] = []; v.place(0, 0, true, speed); let before = 0, after = 0; for (let i = 0; i < 1200 && !after; i++) { v.step(dt, full || speed < 5 && c.speed < 3 ? gas() : { ...gas(), throttle: 0 }, events); if (events.some(e => e.type === 'impact')) { if (c.s > 34) after = c.speed; } else before = c.speed; }
      expect(after, `${speed} m/s`).toBeGreaterThan(1); if (speed) expect(after / before).toBeWithin(0.55, 0.95); expect(Math.abs(c.d)).toBeLessThan(0.6); expect(events.filter(e => e.type === 'impact').every(e => e.type === 'impact' && e.kind === Hit.Block)).toBe(true); }
  });
  test('back on the road: what is down stays down; a new run: it stands again', () => {
    const f = past(Hit.Fence), v = f.vehicle(), hits = () => { const events: SimEvent[] = []; for (let i = 0; i < 300; i++) v.step(dt, gas(), events); return events.filter(e => e.type === 'impact').length; };
    v.place(0); expect(hits()).toBe(1); v.place(0, 0, false); expect(hits()).toBe(0); v.place(0); expect(hits()).toBe(1);
  });
  test('a low basket clears the Daft in the drive, the rival’s path and the film', () => {
    const f = fixture(); f.stage.spec.place = 'medina';
    f.stage.colliders.segments = Float32Array.of(-.32, -8, .32, -8, .54, .49, Hit.Fence);
    const street = () => new Field([{ ...prop('market:baskets', 0, -8), y: 0 }]);
    for (const id of ['daft', 'vesper'] as const) {
      const first = f.vehicle(id), next = f.vehicle(), live = street(), film = street(), hits: SimEvent[] = [], later: SimEvent[] = [];
      first.place(0, 0, true, 15); next.place(-20);
      for (let i = 0; i < 60; i++) {
        first.step(dt, gas(), hits); live.loose.live(dt, null, 'vesper', first.state, id);
        next.meet(first.state, id); next.step(dt, gas(), later);
      }
      next.meet(null); next.place(0, 0, false, 15);
      for (let i = 0; i < 60; i++) next.step(dt, gas(), later);
      film.loose.replay({ time: 1, duration: 1, sample: (t, out) => straight(54)(t + 8 / 15, out) }, id);
      const hit = (events: SimEvent[]) => events.some(e => e.type === 'impact' && e.kind === Hit.Fence), breaks = id === 'vesper';
      expect([hit(hits), hit(later), live.hidden.has(0), film.hidden.has(0)], id).toEqual([breaks, !breaks, breaks, breaks]);
    }
  });
  test('what the other car has run down is gone for this one as well', () => {
    const f = past(Hit.Fence), v = f.vehicle(), other = car(), events: SimEvent[] = []; for (let i = 0; i < 300; i++) { straight(120, 0)(i * dt, other); other.pos[2] -= 8; v.meet(other); v.step(dt, gas(), events); } expect(events.filter(e => e.type === 'impact' && e.kind === Hit.Fence)).toHaveLength(0);
  });
});

test('an unwary wooden fence behind the Fish Tank gets the blast, the one in front stays up', () => {
  const f = new Field([...fence(-1.5, 4, 1, 0), ...fence(-1.5, -4, 1, 0)]), c = car();
  c.shed = [1, 0, 0, 0]; f.loose.live(dt, c, 'fishtank'); expect(f.hidden.size).toBe(0);
  c.shed = [.003, Math.PI, 1, .5]; f.loose.live(dt, c, 'fishtank');
  expect(f.hidden.has(1)).toBe(true); expect(f.hidden.has(4)).toBe(false);
  expect(f.loosened.some(b => b.vz > 2)).toBe(true);
  f.loose.reset(); f.loose.live(dt, c, 'fishtank'); expect(f.hidden.has(1)).toBe(true);
  f.loose.reset(); f.loose.live(dt, c, 'vesper'); expect(f.hidden.size).toBe(0);
});

test('the Fish Tank blows the jars off the street but leaves the cart and spice stall standing', () => {
  const f = new Field(['jar', 'baskets', 'cart', 'stall_spice'].map(name => prop('market:' + name, 0, -4.2))), c = car();
  c.shed = [1, 0, 0, 0]; f.loose.live(dt, c, 'fishtank'); expect(f.hidden.size).toBe(0);
  c.shed = [.003, 0, 1, .5]; f.loose.live(dt, c, 'fishtank');
  expect([...f.hidden]).toEqual([0, 1]); expect(f.loosened.some(b => b.vz < -2)).toBe(true);
});
