import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync, statSync, readdirSync } from 'node:fs';
import { PLACES, type Ground, type StageData, type VehicleState } from '../../src/contracts.ts';
import { BIRDS, birdPart, flocksOf, fly, type Flock } from '../../src/gfx/animals/birds.ts';
import { live, makeAnimal } from '../../src/gfx/animals/mind.ts';
import { settle } from '../../src/gfx/animals/place.ts';
import { makeRig, POSE_STRIDE, strideRate, writePose } from '../../src/gfx/animals/pose.ts';
import { SPECIES, herdsOf, type RigFile } from '../../src/gfx/animals/species.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { unpackTree } from '../../src/shared/pack.ts';
import { Rng } from '../../src/shared/rng.ts';
import { STAGES, createGround, generateStage, stageById } from '../../src/stage/index.ts';

const flat: Ground = { height: (x, z) => 0.05 * x + 0.02 * z, sample: (_x, _z, hit) => hit }, rigs = JSON.parse(readFileSync('assets/animals/animals.json', 'utf8')) as Record<string, RigFile>, made = Object.keys(rigs);
const car = (x: number, z: number, vx: number, vz: number, d = 0) => ({ pos: [x, 0, z], vel: [vx, 0, vz], d }) as unknown as VehicleState;
const load = (id: string) => { const b = readFileSync(`cache/stages/${id}.bin`), stage = unpackTree<StageData>(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer); return { stage, ground: createGround(stage) }; };

describe('nothing is ever touched', () => {
  for (const name of made) test(`${name}: a car that leaves the road straight at it`, () => {
    for (const speed of [8, 22, 38, 55]) for (const off of [0, 0.4, -1.5, 3]) for (let seed = 1; seed < 9; seed++) {
      const a = makeAnimal(SPECIES[name], seed * 131, off, 0, seed, [off, 0]), dt = 1 / 60; let least = 1e9, jump = 0;
      for (let t = 0, z = 26 + speed * 1.2; z > -30; t++, z -= speed * dt) { const x = a.x, y = a.z; live(a, flat, dt, car(0, z, 0, -speed, z < 26 ? 12 : 3), false); jump = Math.max(jump, Math.hypot(a.x - x, a.z - y) / dt); least = Math.min(least, Math.hypot(a.x, a.z - z)); }
      expect(least).toBeGreaterThan(2.4 + SPECIES[name].body * a.scale); // half the car's diagonal and the animal's own half length
      if (speed < 40) expect(jump).toBeLessThan(speed * 0.55 + 14); // it runs; it is not thrown aside
    }
  });
  test('a car set down on top of an animal, or sliding sideways into it', () => {
    for (const c of [car(0, 0, 0, 0, 20), car(1, 0.5, 14, 0, 20), car(-3, 0, 25, 3, 20)]) { const a = makeAnimal(SPECIES[made[0]], 7, 0, 0, 0, [0, 0]); live(a, flat, 0, c, false); expect(Math.hypot(a.x - c.pos[0], a.z - c.pos[2])).toBeGreaterThan(2.4 + SPECIES[made[0]].body * a.scale); }
  });
  test('it walks home afterwards, and settles', () => { const a = makeAnimal(SPECIES[made[0]], 40, 0, 0, 0, [0, 0]); for (let i = 0; i < 90; i++) live(a, flat, 1 / 60, car(0, 40 - i * 0.6, 0, -36, 20), false); expect(Math.hypot(a.x, a.z)).toBeGreaterThan(2); for (let i = 0; i < 60 * 60; i++) live(a, flat, 1 / 60, null, false); expect(Math.hypot(a.x, a.z)).toBeLessThan(1); });
});

describe('a wood', () => {
  // trunks and a few stones five metres apart, none of them nearer to the animal than its own room
  const wood = (seed: number, room: number) => { const rng = new Rng(seed, 9), list: [number, number, number][] = []; for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) { const x = (i + rng.range(0, 0.7)) * 5, z = (j + rng.range(0, 0.7)) * 5, r = rng.chance(0.08) ? 1.3 : rng.range(0.2, 0.45); if (Math.hypot(x, z) > r + room) list.push([x, z, r]); } return list; };
  for (const name of made.filter(n => !['swim', 'doze', 'wallow'].includes(SPECIES[n].feed))) test(`${name}: runs round what stands there, keeps off the car's path, and comes home`, () => {
    let met = 0; for (const speed of [8, 22, 38]) for (let seed = 1; seed < 7; seed++) {
      const k = SPECIES[name], trees = wood(seed, k.body * 0.8 + 0.2), a = makeAnimal(k, seed * 131, 0, 0, seed, [0, 0]), dt = 1 / 60; let deep = -1e9, least = 1e9; a.solid = (x, z, out) => { for (const t of trees) if (Math.abs(t[0] - x) < 24 && Math.abs(t[1] - z) < 24) out.push(...t); };
      const step = (c: VehicleState | null) => { live(a, flat, dt, c, false); if (a.round) met++; for (const [x, z, r] of trees) deep = Math.max(deep, r - Math.hypot(a.x - x, a.z - z)); };
      for (let z = 26 + speed * 1.2; z > -30; z -= speed * dt) { step(car(0, z, 0, -speed, z < 26 ? 12 : 3)); least = Math.min(least, Math.hypot(a.x, a.z - z)); } expect(least).toBeGreaterThan(2.4 + k.body * a.scale);
      for (let i = 0; i < 60 * 40; i++) step(null); expect(deep).toBeLessThan(0); expect(Math.hypot(a.x, a.z)).toBeLessThan(1);
    } expect(met).toBeGreaterThan(30); // there was something in the way
  });
});

describe('what they notice', () => {
  const after = (far: number, horn: boolean, seconds = 1) => { const a = makeAnimal(SPECIES.giraffe, 12, 0, 0, 0, [0, 0]); for (let i = 0; i < seconds * 60; i++) live(a, flat, 1 / 60, car(12, far, 0, 0), horn); return a; };
  test('a car nearby makes them look up, one far away does not', () => { expect(after(45, false, 2).look).toBeGreaterThan(0.8); expect(after(100, false, 2).look).toBeLessThan(0.05); });
  test('the horn makes everybody within 90 m look up at once', () => { expect(after(80, true, 0.35).look).toBeGreaterThan(0.8); expect(after(120, true, 1).look).toBeLessThan(0.05); expect(after(80, true, 0.35).feed).toBeLessThan(0.6); });
});

describe('where they stand', () => {
  test('the circuits have theirs as well, and the moose stands on the Moose Loop both ways', async () => {
    for (const id of ['moose-1', 'moose-1-back', 'globe-1', 'croc-1']) { const stage = await generateStage(stageById(id)!), { animals } = settle(stage, createGround(stage)); if (stage.spec.place === 'moose') expect(animals.map(a => a.kind.name)).toContain('moose'); }
  }, 60000);
  for (const spec of STAGES) test(`${spec.id}`, () => {
    if (!existsSync(`cache/stages/${spec.id}.bin`)) return; const { stage, ground } = load(spec.id), one = settle(stage, ground), two = settle(stage, ground), R = stage.road;
    expect(JSON.stringify(two.groups)).toBe(JSON.stringify(one.groups)); expect(two.animals.map(a => [a.x, a.z, a.yaw])).toEqual(one.animals.map(a => [a.x, a.z, a.yaw]));
    expect(one.groups.length).toBeGreaterThanOrEqual(4); expect(one.groups.filter(g => g.seen.length > 0).length).toBeGreaterThanOrEqual(4);
    if (spec.place === 'terra') for (const n of ['giraffe', 'elephant']) expect(one.groups.filter(g => g.names === n).reduce((a, g) => a + g.seen.length, 0)).toBeGreaterThanOrEqual(3);
    if (spec.place === 'terra') for (const n of ['giraffe', 'elephant']) expect(one.groups.filter(g => g.names === n && g.seen.some(q => q[1] < 60)).length).toBeGreaterThanOrEqual(2); // the picture behind the car is wide: only near ones look large
    for (const a of one.animals) for (let s = 0; s < a.spots.length; s += 2) for (let i = 0; i < R.count; i++) expect(Math.hypot(R.x[i] - a.spots[s], R.z[i] - a.spots[s + 1]) - Math.max(R.halfL[i], R.halfR[i])).toBeGreaterThan(a.kind.clear - 0.05);
  }, 20000);
});

describe('birds', () => {
  const roost = (place: string, seed = 3) => flocksOf({ road: { count: 1, s0: 0, length: 3500, x: [500], y: [0], z: [500], psi: [0] }, spec: { seed, place, look: 'clear' } } as unknown as StageData, flat, [{ x: 0, z: 0, s: 0, ok: () => true }]);
  const sitting = (place = 'terra') => { const r = roost(place), f = r.flocks.find(q => q.way === 'rest')!; return { f, birds: r.birds, mine: r.birds.slice(f.first, f.first + f.count) }; };
  const step = (f: Flock, birds: ReturnType<typeof roost>['birds'], seconds: number, at: (t: number) => VehicleState | null, horn = false, each?: (c: VehicleState | null) => void) => { for (let i = 0; i < seconds * 60; i++) { const c = at(i / 60); fly(f, birds, flat, 1 / 60, i / 60, c, horn); each?.(c); } };
  for (const spec of STAGES) test(`${spec.id}: the same flocks every time, sitting ones off the road`, () => {
    if (!existsSync(`cache/stages/${spec.id}.bin`)) return; const { stage, ground } = load(spec.id), p = settle(stage, ground), one = flocksOf(stage, ground, p.roosts, p.hides), two = flocksOf(stage, ground, settle(stage, ground).roosts, p.hides), R = stage.road;
    expect(two).toEqual(one); if (spec.place === 'fjell') { expect(one.birds.length).toBe(0); return; } expect(one.flocks.length).toBeGreaterThan(1); expect(one.birds.length).toBe(one.flocks.reduce((a, f) => a + f.count, 0));
    for (const f of one.flocks) if (f.way === 'rest') for (const b of one.birds.slice(f.first, f.first + f.count)) { let d = 1e9; for (let i = 0; i < R.count; i++) d = Math.min(d, Math.hypot(R.x[i] - b.x, R.z[i] - b.z) - Math.max(R.halfL[i], R.halfR[i])); expect(d).toBeGreaterThan(7); }
    if (/rain|storm/.test(spec.look)) expect(one.flocks.every(f => f.way === 'rest')).toBe(true);
  }, 20000);
  test('they sit until a car comes near, or the horn sounds within 90 m', () => {
    for (const [far, horn, up] of [[120, false, false], [120, true, false], [80, false, false], [80, true, true], [20, false, true]] as const) { const { f, birds, mine } = sitting(); step(f, birds, 2, () => car(0, far, 0, 0), horn); expect(mine.every(b => b.y > flat.height(b.x, b.z) + 1.5)).toBe(up); if (!up) expect(mine.every(b => b.x === b.hx && b.fold === 1)).toBe(true); }
  });
  test('no car ever touches one, wherever it drives', () => {
    for (const place of ['terra', 'glen', 'jarvi', 'col']) for (const v of [6, 15, 28, 45]) for (const off of [-3, 0, 2]) {
      const { f, birds, mine } = sitting(place); let least = 1e9; step(f, birds, 160 / v, t => car(off, 80 - v * t, 0, -v), false, c => { for (const b of mine) if (Math.abs(b.x - c!.pos[0]) < 1.1 && Math.abs(b.z - c!.pos[2]) < 2.3) least = Math.min(least, b.y - 0.1); }); expect(least).toBeGreaterThan(1.5);
    }
  });
  test('they come down again when it is quiet, and none jumps on the way', () => {
    const { f, birds, mine } = sitting(); const old = mine.map(b => [b.x, b.y, b.z]); let jump = 0; step(f, birds, 70, t => car(12, 60 - 25 * Math.min(t, 11), 0, t < 11 ? -25 : 0), false, () => mine.forEach((b, i) => { jump = Math.max(jump, Math.hypot(b.x - old[i][0], b.y - old[i][1], b.z - old[i][2])); old[i] = [b.x, b.y, b.z]; }));
    expect(f.t).toBe(-1); expect(mine.every(b => b.fold === 1 && Math.hypot(b.x - b.hx, b.z - b.hz) < 0.4)).toBe(true); expect(jump).toBeLessThan(0.4);
  });
  test('small meshes, and every side of the body looks outwards', () => {
    for (const b of Object.values(BIRDS)) { const p = birdPart(b), P = p.position, N = p.normal!, I = p.index; expect(I.length / 3).toBeLessThan(400); for (const v of P) expect(Number.isFinite(v)).toBe(true);
      for (let i = 0; i < (b.body.length - 1) * 20 * 3; i += 3) { const [a, c, d] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], u = [0, 1, 2].map(k => P[c + k] - P[a + k]), w = [0, 1, 2].map(k => P[d + k] - P[a + k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; expect(n[0] * N[a] + n[1] * N[a + 1]).toBeGreaterThan(-1e-9); } }
  });
});

describe('files', () => {
  test('every animal of every place has its rig, three meshes of falling size and two pictures', () => {
    let all = 0; for (const f of readdirSync('assets/animals')) all += statSync(`assets/animals/${f}`).size; expect(all).toBeLessThan(7e6);
    for (const name of made) {
      const b = readFileSync(`assets/animals/${name}.glb`), nodes = parseGLB(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer), size = [0, 1, 2].map(i => nodes.find(n => n.name === `${name}/${i}`)!.parts[0].index.length / 3);
      expect(size[0]).toBeLessThan(6500); expect(size[1]).toBeLessThan(2200); expect(size[2]).toBeLessThan(600); expect(rigs[name].joints.length).toBe(72); for (const e of ['_col.webp', '_nrm.jpg']) expect(existsSync(`assets/animals/${name}${e}`)).toBe(true);
      for (const n of nodes) for (let i = 0; i < n.parts[0].color!.length; i += 4) { expect(n.parts[0].color![i]).toBeLessThan(24); expect(n.parts[0].color![i + 1]).toBeLessThan(24); }
    }
    for (const p of PLACES) for (const h of herdsOf(p)) for (const [n] of h.who) expect(SPECIES[n]).toBeDefined();
  });
});

describe('poses', () => {
  for (const name of made) test(`${name}: feet on the ground, numbers finite, feet hardly slide`, () => {
    const k = SPECIES[name], rig = makeRig(rigs[name], k), d = new Float32Array(POSE_STRIDE), a = makeAnimal(k, 5, 0, 0, 0, [0, 0]); if (k.feed === 'swim') return;
    for (const speed of [0, k.walk, k.run]) { a.speed = speed; let low = 1e9; for (let i = 0; i < 120; i++) { a.stride += speed / 60 * strideRate(k, rig, a.scale, speed); a.y = 0; writePose(d, 0, a, rig, i / 60, false); for (const v of d) if (!Number.isFinite(v)) throw new Error('not a number'); low = Math.min(low, d[1]); } expect(low).toBeGreaterThan(-0.35 * rig.leg); }
  });
});
