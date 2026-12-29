import { expect, test } from 'bun:test';
import { CAR_SPEC, CARS, liveryOf, type PaceNote, type StageData } from '../../src/contracts.ts';
import { CameraRig, newCamera } from '../../src/game/camera.ts';
import { smoothSteering, stickCurve } from '../../src/game/input.ts';
import { interpolateCar, RunTape, vehicleState } from '../../src/game/pose.ts';
import { DEFAULTS, Ghost, kept, packGhost, Records } from '../../src/game/records.ts';
import { Rescue } from '../../src/game/rescue.ts';
import { awardMedal, Calls, lineTime, medalTimes, STEP, Welcome } from '../../src/game/rules.ts';
import { MOTORBIKES } from '../../src/shared/shed.ts';
import { STAGES, otherWay } from '../../src/stage/index.ts';

function flatStage(): StageData {
  const count = 122, s0 = -10, f = () => new Float32Array(count);
  return {
    spec: STAGES[0],
    road: { count, s0, length: 100, x: f(), y: f(), z: Float32Array.from(f(), (_, i) => -i - s0),
      psi: f(), k: f(), grade: f(), bank: f(), halfL: f().fill(3.5), halfR: f().fill(3.5), surface: new Uint8Array(count) },
    terrain: { levels: [], minY: 0, maxY: 0, lakes: [], bounds: { x0: -10, z0: -112, x1: 10, z1: 10 } },
    scatter: [], props: [], notes: [], splits: [], cameras: [],
    colliders: { circles: new Float32Array(0), segments: new Float32Array(0) },
    medals: { gold: 0, silver: 0, bronze: 0 },
  };
}

test('keyboard steering builds more slowly at speed and returns quickly', () => {
  const slow = smoothSteering(0, 1, 2, 0.1), fast = smoothSteering(0, 1, 44, 0.1);
  expect(slow).toBeGreaterThan(fast);
  expect(fast).toBeGreaterThan(0.3);
  expect(smoothSteering(slow, 0, 2, 0.1)).toBeLessThan(0.2);
  expect(stickCurve(-0.15)).toBe(0);
  expect(stickCurve(0.43)).toBeCloseTo(0.266, 2);
  expect(stickCurve(-0.95)).toBe(-1);
});

test('line crossing interpolates between steps and thresholds are forgiving', () => {
  expect(lineTime(10, 12, 10.5, 7, 0.01)).toBeCloseTo(7.0025, 7);
  const medals = medalTimes(2600, 162, 120, 107);
  expect(medals.gold).toBeLessThan(medals.silver);
  expect(awardMedal(320, medals)).toBe('bronze');
  expect(awardMedal(140, medals)).toBe('silver');
  expect(awardMedal(110, medals)).toBe('gold');
  expect(awardMedal(Infinity, medals)).toBeNull();
});

const note = (s: number, clip: string, into = false): PaceNote => ({
  s, apex: s + 10, kind: 'corner', dir: 'L', grade: 3, mods: [], gap: 0, into, text: clip, voice: into ? [clip, 'into'] : [clip],
});
test('co-driver joins close notes, warns early with speed, and skips old calls', () => {
  const calls = new Calls([note(40, 'old'), note(120, 'left3', true), note(155, 'right2'), note(420, 'left1')]);
  const heard: [string[], boolean][] = [];
  const say = (clips: string[], urgent: boolean) => heard.push([clips, urgent]);
  calls.update(45, 12, 2, say);
  expect(heard).toHaveLength(0);
  calls.update(45, 25, 2.5, say);
  expect(heard).toEqual([[['left3', 'into', 'right2'], false]]);
  calls.update(412, 20, 13, say);
  expect(heard.at(-1)).toEqual([['left1'], true]);
});

test('the faster the car, the earlier the call: there is time to hear it and to brake from two hundred', () => {
  const before = (speed: number) => { const calls = new Calls([{ s: 3000, apex: 3000, end: 3000, kind: 'corner', mods: [], gap: 0, into: false, text: '', voice: ['left3'] } as PaceNote]); let at = NaN; calls.reset(); for (let t = 0, s = 0; s < 3000 && isNaN(at); t += STEP, s += speed * STEP) calls.update(s, speed, t, () => { at = 3000 - s; }); return at; };
  for (const [v, seconds] of [[12, 3.5], [41, 5], [50, 5]] as const) expect(before(v) / v).toBeCloseTo(seconds, 1);
  for (const v of [60, 75, 90]) expect(before(v) - (v ** 2 - 25 ** 2) / 20).toBeGreaterThan(2.8 * v); // braking to 25 m/s at 10 m/s^2 takes so far, and that is left for two words and a foot
});

test('what the co-driver says besides the calls never comes on top of one, and not twice in a row', () => {
  const corner = (s: number, ...voice: string[]) => ({ s, apex: s, end: s, kind: voice.length ? 'corner' : 'finish', mods: [], gap: 0, into: false, text: '', voice }) as PaceNote;
  const calls = new Calls([corner(300, 'left3'), corner(900, 'right2'), corner(1500, 'left5'), corner(1800)]), heard: string[] = [];
  let time = 0, s = 0; const say = (clips: string[]) => heard.push(clips.join('+')), drive = (seconds: number, speed = 30) => { for (let n = Math.round(seconds / STEP); n--;) { time += STEP; s += speed * STEP; calls.update(s, speed, time, say); } };
  calls.reset(); drive(1); calls.remark('praise', time); drive(1); expect(heard).toEqual([]); // so early nobody needs praise
  calls.remark('air', time); drive(0.1); expect(heard).toEqual(['air1']); // 240 m to the next corner: time enough
  drive(3.5); expect(heard).toEqual(['air1', 'left3']); calls.remark('splitup', time); drive(0.5); expect(heard).toHaveLength(2); drive(2); expect(heard.at(-1)).toBe('splitup'); // waits until the corner has been said
  calls.remark('air', time); drive(1); expect(heard).toHaveLength(3); drive(7); s = 640; calls.remark('crash', time); drive(0.5); expect(heard).toHaveLength(3); // nothing twice within 20 s, and no crash within 9 s of anything else
  drive(5); expect(heard.at(-1)).toBe('right2'); drive(5); calls.remark('air', time); drive(0.1); expect(heard.at(-1)).toBe('air2');
  calls.remark('splitdown', time); calls.remark('praise', time); drive(3); expect(heard.at(-1)).toBe('splitdown'); // praise pushes nothing aside
  drive(14); expect(heard.slice(-2)).toEqual(['left5', 'lastcorner']);
  calls.remark('wrongway', time); drive(3); calls.remark('wrongway', time); drive(3); expect(heard.filter(w => w === 'wrongway')).toHaveLength(1);
});

test('a welcome to every new place; whoever tries again is not greeted each time', () => {
  const w = new Welcome();
  expect(w.words('glen-1', 'glen')).toEqual(['welcome_glen', 'goodluck']); expect([1, 2, 3, 4].map(() => w.words('glen-1', 'glen')[0])).toEqual(['reset', undefined, 'goodluck', 'reset'] as string[]);
  expect(w.words('glen-2', 'glen')).toEqual(['goodluck']); expect(w.words('col-1', 'col')).toEqual(['welcome_col', 'goodluck']);
});

test('interpolation uses the shortest quaternion arc and preserves wheel pose', () => {
  const a = vehicleState(), b = vehicleState(), out = vehicleState();
  b.pos[2] = 6; b.quat[3] = -1; b.handwheel = 1;
  b.wheels[0].spin = 2; b.wheels[0].travel = 0.1; b.wheels[0].steer = 0.2;
  interpolateCar(out, a, b, 0.25);
  expect(out.pos[2]).toBe(1.5);
  expect(out.quat[3]).toBe(1);
  expect(out.handwheel).toBe(0.25);
  expect(out.wheels[0]).toMatchObject({ spin: 0.5, travel: 0.025, steer: 0.05 });
});

test('replay preserves its final fractional timestamp and cuts across resets', () => {
  const tape = new RunTape(), car = vehicleState(), out = vehicleState();
  tape.push(car, 0);
  car.pos[0] = 10; car.wheels[2].load = 3300; car.gear = 3;
  tape.push(car, 1 / 60, true);
  car.pos[0] = 11; tape.push(car, 0.026);
  tape.sample(0.015, out);
  expect(out.pos[0]).toBe(0);
  tape.sample(0.02, out);
  expect(out.pos[0]).toBeGreaterThan(10);
  expect(out.wheels[2].load).toBe(3300);
  expect(out.gear).toBe(3);
  expect(tape.duration).toBe(0.026);
});

test('the film and the line keep what the spoiler was told, beside the flags and the power of an electric car', () => {
  const tape = new RunTape(), car = vehicleState(), out = vehicleState(), all = [undefined, false, true, undefined, true, false];
  all.forEach((blade, i) => { Object.assign(car, { blade, power: i % 2 ? undefined : i / 2 - 1, limiter: i > 2, shifting: i < 2 }); tape.push(car, i); });
  all.forEach((blade, i) => { tape.read(i, out); expect(out.blade).toBe(blade); expect(out.power).toBe(i % 2 ? undefined : i / 2 - 1); expect([out.limiter, out.shifting, out.upsideDown]).toEqual([i > 2, i < 2, false]); });
  tape.sample(1.8, out); expect(out.blade).toBe(true); tape.sample(1.2, out); expect(out.blade).toBe(false);
});

test('ghost packs pose tightly, interpolates finite values through counter wrap and finds time by distance', () => {
  const { road, spec } = flatStage(), tape = new RunTape(), car = vehicleState();
  for (let i = 0; i <= 60; i++) {
    const s = i * 0.25, r = Math.round(s - road.s0);
    car.pos[0] = road.x[r] + 0.2; car.pos[1] = road.y[r] + 0.3; car.pos[2] = road.z[r] - 0.4;
    car.s = s; car.wheels[0].spin = 99 + 0.3 * i;
    tape.push(car, i / 60);
  }
  const packed = packGhost(tape, road, spec, 'dorata')!;
  expect(packed.length).toBeLessThan(1150);
  expect(Ghost.open(packed, road, { ...spec, seed: spec.seed + 1 })).toBeNull();
  const back = otherWay(spec), home = packGhost(tape, road, back, 'dorata')!;
  expect(Ghost.open(packed, road, back)).toBeNull(); expect(Ghost.open(home, road, spec)).toBeNull();
  expect(Ghost.open(home, road, back)!.sample(0).car).toBe('dorata');
  const ghost = Ghost.open(packed, road, spec)!;
  const pose = ghost.sample(0.05);
  expect(pose.car).toBe('dorata');
  expect(Math.cos(pose.wheels[0].spin)).toBeCloseTo(Math.cos(99.9), 2);
  expect(Math.abs(ghost.atDistance(7.5) - 0.5)).toBeLessThan(0.01);
  expect(ghost.sample(1).pos[0]).toBeCloseTo(car.pos[0], 2);
});

test('the ghost of a motorbike brings its rider along: on one wheel, in the air and in the ditch', () => {
  const { road, spec } = flatStage(), tape = new RunTape(), car = vehicleState(), numbers = [[1, 0, 0, 0], [1, 0, .6, -1], [1, 2.98, 0, 0], [1, 3, 0, 0]];
  numbers.forEach((n, i) => { car.pos[2] = -i; car.s = i; car.shed = n as never; for (let k = 0; k < 12; k++) tape.push(car, (i * 12 + k) / 60); });
  for (const id of MOTORBIKES) {
    const packed = packGhost(tape, road, spec, id)!, ghost = Ghost.open(packed, road, spec)!; expect(Ghost.carOf(packed)).toBe(id); expect(ghost.sample(0).car).toBe(id);
    expect(ghost.sample(.1).shed).toEqual([1, 0, 0, 0]); const up = ghost.sample(.3).shed!, thrown = id === 'margherita' ? 0 : 1; expect(up[2]).toBeCloseTo(.6 * thrown, 2); expect(up[3]).toBeCloseTo(-thrown, 2);
    if (id !== 'sidekick') { expect(ghost.sample(.5).shed![1]).toBeCloseTo(.98, 2); for (let t = .58; t < .64; t += .004) expect([0, 1]).toContain(Math.round(ghost.sample(t).shed![1])); expect(ghost.sample(.7).shed![1]).toBeCloseTo(0, 2); }
  }
  expect(Ghost.open(packGhost(tape, road, spec, 'vesper')!, road, spec)!.sample(0).shed).toBeUndefined();
});

test('real cars have times of their own beside the old ones, and the menus show the better medal of both', () => {
  const contents = new Map<string, string>([['foc.v1.records', '{"glen-1":{"best":120,"medal":"silver","splits":[120]},"col-1":{"best":130,"medal":"gold","splits":[130]}}']]), storage = { get length() { return contents.size; }, key: (i: number) => [...contents.keys()][i], getItem: (k: string) => contents.get(k) ?? null, removeItem: (k: string) => contents.delete(k), setItem: (k: string, v: string) => { contents.set(k, v); }, clear: () => contents.clear() } as Storage, records = new Records(() => storage);
  expect(records.shown('glen-2', true)).toBeNull(); expect(records.shown('glen-1', false)!.best).toBe(120); expect(records.shown('glen-1', true)).toEqual({ best: NaN, medal: 'silver', splits: [] });
  records.save(kept('glen-1', true), { best: 110, medal: 'gold', splits: [110] }, 'real ghost'); records.save(kept('col-1', true), { best: 170, medal: null, splits: [170] }, null);
  expect([records.shown('glen-1', false)!.best, records.shown('glen-1', false)!.medal, records.shown('glen-1', true)!.best, records.shown('glen-1', true)!.medal]).toEqual([120, 'gold', 110, 'gold']); expect([records.shown('col-1', true)!.best, records.shown('col-1', true)!.medal]).toEqual([170, 'gold']);
  records.save(kept('jarvi-1', true), { best: 128, medal: 'silver', splits: [128] }, null); records.save(kept('jarvi-1', true), { best: 127, medal: 'bronze', splits: [127] }, null); expect(records.get(kept('jarvi-1', true))).toEqual({ best: 127, medal: 'silver', splits: [127] }); // a silver from easier times stays
  records.save(kept('glen-2', true), { best: 140, medal: 'gold', platinum: 141, splits: [140] }, null); for (const real of [false, true]) expect([records.shown('glen-2', real)!.platinum, new Records(() => storage).shown('glen-2', real)!.medal, records.shown('glen-1', real)!.platinum]).toEqual([141, 'gold', undefined]); // platinum stays, whatever is set
  expect(records.ghost('glen-1')).toBeNull(); expect(records.ghost(kept('glen-1', true))).toBe('real ghost'); expect(JSON.parse(contents.get('foc.v1.records')!)['glen-1']).toEqual({ best: 120, medal: 'silver', splits: [120] }); // what was there is as it was
});

test('records survive malformed data, missing storage and a full store', () => {
  const contents = new Map<string, string>([['foc.v1.records', '{broken']]);
  const storage = {
    get length() { return contents.size; }, key: (i: number) => [...contents.keys()][i],
    getItem: (k: string) => contents.get(k) ?? null, removeItem: (k: string) => contents.delete(k),
    setItem(k: string, v: string) { if (k.startsWith('foc.v1.ghost.')) throw new Error('QuotaExceeded'); contents.set(k, v); },
    clear: () => contents.clear(),
  } as Storage;
  const records = new Records(() => storage);
  const best = { best: 127, splits: [48, 91, 127], medal: 'silver' as const };
  expect(records.get('glen-1')).toBeNull();
  records.save('glen-1', best, 'ghost');
  expect(new Records(() => storage).get('glen-1')).toEqual(best);
  records.saveSettings(records.settings());
  records.reset();
  expect(records.get('glen-1')).toBeNull();
  expect(contents.has('foc.v1.settings')).toBe(true);
  const unavailable = new Records(() => { throw new Error('blocked'); });
  unavailable.save('glen-1', best, 'ghost');
  expect(unavailable.get('glen-1')).toEqual(best);
  expect(unavailable.settings().help).toBe('strong');
});

test('a full store gives up the ghosts of random stages before times, options and the ghosts of real ones', () => {
  const contents = new Map<string, string>(), size = () => [...contents].reduce((n, [k, v]) => n + k.length + v.length, 0);
  const storage = {
    get length() { return contents.size; }, key: (i: number) => [...contents.keys()][i], getItem: (k: string) => contents.get(k) ?? null, removeItem: (k: string) => { contents.delete(k); },
    setItem(k: string, v: string) { const old = contents.get(k); contents.delete(k); if (size() + k.length + v.length > 10_000) { if (old !== undefined) contents.set(k, old); throw new Error('QuotaExceeded'); } contents.set(k, v); },
    clear: () => contents.clear(),
  } as Storage;
  const records = new Records(() => storage), run = { best: 100, splits: [100], medal: null }, ghosts = () => [...contents.keys()].filter(k => k.includes('.ghost.random-')).length;
  for (let i = 0; i < 9; i++) records.save(`random-glen-${i}.8000.0.5.glen_mist`, run, 'x'.repeat(1200));
  expect(ghosts()).toBe(5); // the newest ones
  expect(records.ghost('random-glen-8.8000.0.5.glen_mist')).not.toBeNull(); expect(records.ghost('random-glen-2.8000.0.5.glen_mist')).toBeNull();
  records.save('glen-1', run, 'y'.repeat(6000));
  expect(records.ghost('glen-1')).toHaveLength(6000); expect(ghosts()).toBe(0);
  expect(new Records(() => storage).get('random-glen-3.8000.0.5.glen_mist')).toEqual(run);
  contents.set('filler', 'z'.repeat(10_000 - size() - 6)); contents.set('foc.v1.ghost.random-old', 'left over'); // one byte short of everything
  records.saveSettings({ ...records.settings(), units: 'kmh' }); // no room at all: must not throw
  // Only ghosts of real stages are left. What was won in a career goes in all the same, and the shortest of them makes room. A new ghost takes nobody's place.
  contents.clear(); records.reset(); records.save('glen-1', run, 'a'.repeat(4000)); records.save('col-1', run, 'b'.repeat(2000)); records.save('jarvi-1', run, 'c'.repeat(3000)); contents.set('filler', 'z'.repeat(10_000 - size() - 6));
  records.store.setItem('foc.v1.privateer', 'the finish in the great square'); expect(contents.get('foc.v1.privateer')).toBe('the finish in the great square');
  expect(['glen-1', 'col-1', 'jarvi-1'].map(id => records.ghost(id)?.length)).toEqual([4000, undefined, 3000]); expect(records.get('col-1')).toEqual(run);
  records.save('fjell-1', run, 'd'.repeat(5000)); expect(['glen-1', 'jarvi-1', 'fjell-1'].map(id => records.ghost(id)?.length)).toEqual([4000, 3000, undefined]); expect(new Records(() => storage).get('fjell-1')).toEqual(run);
});

test('stored options of the wrong kind are ignored one by one', () => {
  const saved = JSON.stringify({ renderScale: 'big', motionBlur: null, help: 'lots', aids: { brakes: 9, spin: 'x', slides: 1.4, jumps: -3 }, car: 'tank', units: 'kmh', volumes: { master: 'loud', voice: 0.2 }, livery: 7 });
  const s = new Records(() => ({ getItem: (k: string) => k === 'foc.v1.settings' ? saved : null }) as unknown as Storage).settings();
  expect(s.renderScale).toBe(0); expect(s.motionBlur).toBe(0.25); expect(s.help).toBe('strong'); expect(s.aids).toEqual({ ...DEFAULTS.aids, brakes: 4, slides: 1, jumps: 0 }); expect(s.car).toBe('vesper'); expect(s.units).toBe('kmh');
  expect(s.volumes.master).toBe(0.7); expect(s.volumes.voice).toBe(0.2); expect(s.number).toBe(21); expect(s.cars.oni.paint).toEqual(CAR_SPEC.oni.works);
});

test('stickers: settings from before there were any have none, what nobody knows comes off, and every car keeps its own', () => {
  const store = new Map([['foc.v1.settings', JSON.stringify({ car: 'tarn', cars: { tarn: { paint: CAR_SPEC.tarn.works }, vesper: { wrap: 'cheese' }, dorata: { wrap: 7 }, dado: { wrap: 'poo' } } })]]);
  const records = new Records(() => ({ getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } }) as unknown as Storage), s = records.settings();
  expect([s.cars.tarn.wrap, s.cars.vesper.wrap, s.cars.dorata.wrap, s.cars.dado.wrap]).toEqual(['none', 'none', 'none', 'poo']); expect(liveryOf(s).wrap).toBe('none');
  s.cars.tarn.wrap = 'bananas'; records.saveSettings(s); expect(records.settings().cars.tarn.wrap).toBe('bananas'); expect(liveryOf(records.settings()).wrap).toBe('bananas'); expect(records.settings().cars.dorata.wrap).toBe('none'); // gold stays gold
});

test('the driving help used to have four levels: whoever chose one drives on with the same help', () => {
  const now = (saved: object) => new Records(() => ({ getItem: (k: string) => k === 'foc.v1.settings' ? JSON.stringify(saved) : null }) as unknown as Storage).settings().help;
  expect([0, 1, 2, 3, 9].map(assist => now({ assist }))).toEqual(['off', 'light', 'strong', 'full', 'strong']);
  expect(now({ assist: 3, help: 'custom' })).toBe('custom'); expect(now({})).toBe('strong');
});

test('the one livery of the first version goes onto both cars it was painted on, and every car keeps its own from then on', () => {
  const store = new Map([['foc.v1.settings', JSON.stringify({ car: 'tarn', metal: 1, livery: { primary: '#f0641e', secondary: '#f4f2ec', accent: '#14245c', number: 6 } })]]);
  const records = new Records(() => ({ getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } }) as unknown as Storage), s = records.settings(), mine = { primary: '#f0641e', secondary: '#f4f2ec', accent: '#14245c' };
  expect(s.car).toBe('tarn'); expect(s.metal).toBe(1); expect(s.number).toBe(6);
  expect(s.cars.vesper.paint).toEqual(mine); expect(s.cars.tarn.paint).toEqual(mine); expect(s.cars.fubuki.paint).toEqual(CAR_SPEC.fubuki.works); expect(liveryOf(s)).toEqual({ ...mine, number: 6, wrap: 'none' });
  s.cars.vesper.paint.primary = '#000000'; s.cars.vesper.fit = { tyres: 'snow', springs: 1, gears: -1, engine: 0 }; (s.cars.oni.fit as { tyres: string; springs: number }).tyres = 'square'; (s.cars.oni.fit as { springs: number }).springs = 7; records.saveSettings(s);
  const again = records.settings();
  expect(again.cars.vesper).toEqual({ paint: { ...mine, primary: '#000000' }, plain: CAR_SPEC.vesper.works.primary, wrap: 'none', fit: { tyres: 'snow', springs: 1, gears: -1, engine: 0 } }); expect(again.cars.tarn.paint).toEqual(mine); expect(again.cars.oni.fit).toEqual({ tyres: 'team', springs: 1, gears: 0, engine: 0 });
  expect(records.settings().cars.dado.paint).not.toBe(records.settings().cars.dado.paint); // nobody can paint the defaults
});

test('chase camera pulls clear of a tree and switches with a cut', () => {
  const stage = flatStage();
  stage.colliders.circles = new Float32Array([0, 3, 0.6, 8, 0]);
  const rig = new CameraRig(stage, { height: () => 0, sample: (_x, _z, out) => out }, newCamera());
  const car = vehicleState();
  rig.update(car, 'chase', false, 0, 1 / 120);
  expect(rig.view.cut).toBe(true);
  const [x, y, z] = rig.view.pos, away = Math.hypot(x, z), across = Math.abs(x * 3) / away; // how far the line of sight passes the trunk
  expect(Math.hypot(x, z - 3)).toBeGreaterThan(0.8);
  expect(across).toBeGreaterThan(0.8);
  expect(away).toBeGreaterThan(3.3);
  expect(y).toBeGreaterThan(0.3);
  rig.update(car, 'chase', false, 0, 1 / 120);
  expect(rig.view.cut).toBe(false);
  rig.update(car, 'cockpit', false, 0, 1 / 120);
  const eye = CAR_SPEC.vesper.eye; rig.view.pos.forEach((v, i) => expect(v).toBeCloseTo([eye[0], eye[1] + 0.05, eye[2]][i], 6));
  expect(rig.view.cut).toBe(true);
});

test('chase camera is never inside the car: in a lake, between four trees', () => {
  const lake = new CameraRig(flatStage(), { height: () => 0, sample: (_x, _z, out) => out }, newCamera()), sunk = vehicleState(); sunk.pos[1] = -1.3;
  for (let i = 0; i < 240; i++) lake.update(sunk, 'chase', false, 0, 1 / 120);
  expect(Math.hypot(lake.view.pos[0], lake.view.pos[2])).toBeGreaterThan(3.3);
  expect(lake.view.pos[1]).toBeGreaterThan(0.3);

  const stage = flatStage(), trunks: number[] = []; for (let i = 0; i < 24; i++) trunks.push(Math.sin(i * Math.PI / 12) * 2.6, Math.cos(i * Math.PI / 12) * 2.6, 0.4, 9, 0);
  stage.colliders.circles = new Float32Array(trunks);
  const caged = new CameraRig(stage, { height: () => 0, sample: (_x, _z, out) => out }, newCamera()), car = vehicleState();
  for (let i = 0; i < 240; i++) caged.update(car, 'chase', false, 0, 1 / 120);
  expect(caged.view.pos[1]).toBeGreaterThan(CAR_SPEC.vesper.size[1] + 0.4);
});

test('the free camera follows through a wood without ever flying through a crown', () => {
  const stage = flatStage(), count = 400, road = stage.road, f = (at: (i: number) => number) => Float32Array.from({ length: count }, (_, i) => at(i)); // a gentle bend, 380 metres
  Object.assign(road, { count, length: 380, psi: f(i => 0.35 * Math.sin(i / 60)), y: f(() => 0), k: f(() => 0) }); road.x = f(() => 0); road.z = f(() => 0);
  for (let i = 1; i < count; i++) { road.x[i] = road.x[i - 1] - Math.sin(road.psi[i]); road.z[i] = road.z[i - 1] - Math.cos(road.psi[i]); }
  const trees: number[] = []; for (let i = 90; i < 300; i += 6) for (const side of [-1, 1]) trees.push(road.x[i] + Math.cos(road.psi[i]) * side * 5.3, road.z[i] - Math.sin(road.psi[i]) * side * 5.3, 0.25, 18, 0);
  stage.colliders.circles = new Float32Array(trees);
  const rig = new CameraRig(stage, { height: () => 0, sample: (_x, _z, out) => out }, newCamera()), car = vehicleState(); let highest = 0, lowest = 99, hard = 0; const was = [0, 0, 0], went = [0, 0, 0];
  for (let t = 0; t < 12; t += 1 / 60) {
    const at = 20 + t * 28, i = Math.floor(at), h = road.psi[i]; car.s = at + road.s0; car.pos[0] = road.x[i]; car.pos[2] = road.z[i]; car.quat[1] = Math.sin(h / 2); car.quat[3] = Math.cos(h / 2); car.speed = 28; car.vel[0] = -Math.sin(h) * 28; car.vel[2] = -Math.cos(h) * 28;
    rig.update(car, 'helicopter', false, 0, 1 / 60); const [x, y, z] = rig.view.pos;
    expect(rig.leafy(x, y, z)).toBe(false); expect(Math.hypot(x - car.pos[0], z - car.pos[2])).toBeLessThan(18); highest = Math.max(highest, y); lowest = Math.min(lowest, y);
    const goes = [x, y, z].map((v, n) => (v - was[n]!) * 60); if (t > 0.1) hard = Math.max(hard, Math.hypot(...goes.map((v, n) => v - went[n]!)) * 60); [x, y, z].forEach((v, n) => { was[n] = v; went[n] = goes[n]!; });
  }
  expect(hard).toBeLessThan(90); // m/s2; it used to be over a thousand. It sinks below the branches in good time and never drops
  expect(highest).toBeGreaterThan(11); expect(lowest).toBeLessThan(3.2); // high over open land, below the branches in the wood
});

test('bumper view clears the body and the bonnet view is above the hood on each car', () => {
  const stage = flatStage(), car = vehicleState();
  const rig = new CameraRig(stage, { height: () => 0, sample: (_x, _z, out) => out }, newCamera());
  for (const id of CARS) {
    rig.setCar(id);
    rig.update(car, 'bonnet', false, 0, 1 / 120);
    expect(rig.view.pos[1]).toBeGreaterThan(CAR_SPEC[id].lid ? 1.3 : CAR_SPEC[id].size[1] * 0.8); // the bonnet of a van is far below its roof
    rig.update(car, 'bumper', false, 0, 1 / 120);
    expect(rig.view.pos[2]).toBeLessThan(-CAR_SPEC[id].size[2] / 2);
    rig.update(car, 'bumper', true, 0, 1 / 120);
    expect(rig.view.pos[2]).toBeGreaterThan(CAR_SPEC[id].size[2] / 2);
  }
});

/** a camera on open land behind a car that stands there, or drives in a circle; `aside`: how far the right stick is pushed */
function onlooker(ground = (_x: number, _z: number) => 0, stage = flatStage()) {
  const rig = new CameraRig(stage, { height: ground, sample: (_x, _z, out) => out }, newCamera()), car = vehicleState(), DEG = 180 / Math.PI; let t = 0;
  return { rig, car, /** to the right, in degrees */ get turned() { return -Math.atan2(rig.view.back[0], rig.view.back[2]) * DEG; }, get away() { return Math.hypot(rig.view.pos[0] - car.pos[0], rig.view.pos[2] - car.pos[2]); },
    look(mode: Parameters<CameraRig['update']>[1], aside: number, seconds: number, back = false, rate = 120, speed = 0) {
      let cuts = 0; for (let n = Math.max(1, Math.round(seconds * rate)); n > 0; n--) {
        t += 1 / rate; const h = speed * t / 40; if (speed) { car.pos[0] = 40 * Math.cos(h) - 40; car.pos[2] = -40 * Math.sin(h); car.quat[1] = Math.sin(h / 2); car.quat[3] = Math.cos(h / 2); car.speed = speed; car.vel[0] = -Math.sin(h) * speed; car.vel[2] = -Math.cos(h) * speed; }
        rig.update(car, mode, back, 0, 1 / rate, 0, 50, aside); cuts += Number(rig.view.cut);
      } return cuts;
    } };
}

test('looking aside from outside: the camera goes round the car, to its left to see what is on the right, and the car stays in the middle', () => {
  for (const mode of ['chase', 'far'] as const) for (const back of [false, true]) for (const to of [1, -1]) {
    const eye = onlooker(); eye.look(mode, 0, 1, back); const { away } = eye, { pos } = eye.rig.view, high = pos[1], ahead = back ? 180 : 0, side = back ? -1 : 1; expect(Math.abs(eye.turned)).toBeCloseTo(ahead, 4);
    expect(eye.look(mode, to, 1.5, back)).toBe(0); expect(eye.away).toBeCloseTo(away, 3); expect(pos[1]).toBeCloseTo(high, 3); // a circle, and no cut
    expect(pos[0]).toBeCloseTo(-side * to * Math.min(3.4, away / 2), 2); // from far behind it does not leave the road: the last part of the way only the look turns
    const turn = (eye.turned - ahead + 540) % 360 - 180; expect(turn).toBeCloseTo(to * 30, 2);
    const at = Math.atan2(eye.car.pos[0] - pos[0], -(eye.car.pos[2] - pos[2])) * 180 / Math.PI; expect(Math.abs((at - eye.turned + 540) % 360 - 180)).toBeLessThan(mode === 'chase' ? 0.01 : 10);
    eye.look(mode, to / 2, 1.5, back); expect(Math.abs((eye.turned - ahead + 540) % 360 - 180)).toBeCloseTo(15, 2);
  }
});

test('looking aside from inside: the camera stays where it is and only the look turns', () => {
  for (const mode of ['bonnet', 'bumper', 'cockpit'] as const) for (const back of [false, true]) {
    const eye = onlooker(); eye.look(mode, 0, 1, back); const at = [...eye.rig.view.pos], ahead = back ? 180 : 0;
    expect(eye.look(mode, 1, 1.5, back)).toBe(0); expect([...eye.rig.view.pos]).toEqual(at); const right = (eye.turned - ahead + 540) % 360 - 180; expect(right).toBeGreaterThan(20); expect(right).toBeLessThan(30.01);
    eye.look(mode, -1, 1.5, back); expect((eye.turned - ahead + 540) % 360 - 180).toBeCloseTo(-right, 2);
  }
});

test('looking aside swings and comes back quickly, without a jerk, the same at any number of pictures', () => {
  const swing = (rate: number, seconds: number, from = 0, to = 1) => { const eye = onlooker(); eye.look('chase', from, 1.5, false, rate); eye.look('chase', to, seconds, false, rate); return eye.turned; };
  for (const [from, to] of [[0, 1], [1, 0], [-1, 1]] as const) for (const t of [0.1, 0.2, 0.3]) { const fine = swing(240, t, from, to); expect(swing(30, t, from, to)).toBeCloseTo(fine, 1); expect(swing(60, t, from, to)).toBeCloseTo(fine, 1); }
  expect(swing(60, 0.1)).toBeGreaterThan(4); expect(swing(60, 0.4)).toBeGreaterThan(27); expect(swing(60, 0.4, 1, 0)).toBeLessThan(3);
  const eye = onlooker(); eye.look('chase', 0, 1); let was = eye.turned, pace = 0; for (const aside of [1, -1, 0]) for (let n = 0; n < 120; n++) { eye.look('chase', aside, 1 / 120); const now = (eye.turned - was) * 120; expect(Math.abs(now - pace)).toBeLessThan(100); expect(Math.abs(eye.turned)).toBeLessThan(30.01); pace = now; was = eye.turned; }
});

test('after looking aside the view is again just what it would have been, and nothing but the driving cameras listens', () => {
  for (const mode of ['chase', 'far', 'bonnet', 'bumper', 'cockpit'] as const) for (const back of [false, true]) {
    const one = onlooker(), other = onlooker(); for (const [aside, seconds] of [[0, 1], [1, 0.5], [-0.6, 0.5], [0, 5]] as const) { one.look(mode, aside, seconds, back, 120, 20); other.look(mode, 0, seconds, back, 120, 20); }
    for (const what of ['pos', 'back', 'right', 'up'] as const) one.rig.view[what].forEach((v, i) => expect(v).toBeCloseTo(other.rig.view[what][i]!, 9)); expect(one.rig.view.fov).toBe(other.rig.view.fov);
  }
  for (const mode of ['photo', 'intro', 'menu', 'replay', 'helicopter'] as const) { const one = onlooker(), other = onlooker(); one.look('chase', 1, 1); other.look('chase', 0, 1); one.look(mode, 1, 1); other.look(mode, 0, 1); expect(one.rig.view).toEqual(other.rig.view); }
  // the button for the view behind still cuts, once, and keeps the turn
  const eye = onlooker(); eye.look('chase', 1, 1.5); expect(eye.look('chase', 1, 0.1, true)).toBe(1); expect((eye.turned + 540 - 180) % 360 - 180).toBeCloseTo(30, 1); expect(eye.look('chase', 1, 0.1)).toBe(1); expect(eye.turned).toBeCloseTo(30, 1);
  const still = [...eye.rig.view.pos]; for (const stick of [1, 0, -1]) eye.rig.update(eye.car, 'chase', false, 0, 0, 0, 50, stick); eye.rig.view.pos.forEach((v, i) => expect(v).toBeCloseTo(still[i]!, 9)); // while the picture stands still, so does the view
});

test('looking aside never ends in a bank, a tree or a high wall', () => {
  const bank = onlooker(x => Math.max(0, -x - 1.5) * 1.6); bank.look('chase', 0, 1); for (let n = 0; n < 180; n++) { bank.look('chase', 1, 1 / 120); const [x, y] = bank.rig.view.pos; expect(y).toBeGreaterThan(Math.max(0, -x - 1.5) * 1.6 + 0.3); }
  const wood = flatStage(); wood.colliders.circles = new Float32Array([-2.8, 4.8, 0.5, 9, 0]); const tree = onlooker(undefined, wood); tree.look('chase', 0, 1); for (let n = 0; n < 180; n++) { tree.look('chase', 1, 1 / 120); expect(Math.hypot(tree.rig.view.pos[0] + 2.8, tree.rig.view.pos[2] - 4.8)).toBeGreaterThan(0.6); }
  const lane = flatStage(); lane.colliders.segments = new Float32Array([-1.9, 30, -1.9, -30, 0.3, 4, 2]); const wall = onlooker(undefined, lane), free = onlooker(); for (const eye of [wall, free]) eye.look('chase', 0, 1);
  expect([...wall.rig.view.pos]).toEqual([...free.rig.view.pos]); for (let n = 0; n < 180; n++) { wall.look('chase', 1, 1 / 120); expect(wall.rig.view.pos[0]).toBeGreaterThan(-1.6); }
  // one wall slants across behind the car, from the right to the left side: the camera stays on the car's side of it. The same wall ahead of the car is in nobody's way
  const across = flatStage(); across.colliders.segments = new Float32Array([4, 10, -5, 2, 0.3, 4, 2]); const corner = onlooker(undefined, across); corner.look('chase', 0, 1); const beyond = () => { const [x, , z] = corner.rig.view.pos; return (z - 10) * 9 - (x - 4) * 8; }; expect(beyond()).toBeLessThan(0);
  for (let n = 0; n < 240; n++) { corner.look('chase', 1, 1 / 120); expect(beyond()).toBeLessThan(0); }
  const before = flatStage(); before.colliders.segments = new Float32Array([4, -2, -5, -3, 0.3, 4, 2]); const open = onlooker(undefined, before), none = onlooker(); for (const eye of [open, none]) eye.look('chase', 1, 1.5); expect([...open.rig.view.pos]).toEqual([...none.rig.view.pos]);
});

test('a wedged car is put back even when it rocks; standing still, starting and spinning on the spot are left alone', () => {
  const road = flatStage().road, dt = 1 / 120, ground = { height: () => 0, sample: (_x: number, _z: number, out: any) => out };
  const wait = (move: (t: number, car: ReturnType<typeof vehicleState>) => { throttle?: number; brake?: number }, limit = 30) => {
    const rescue = new Rescue(), car = vehicleState(); let x = 0, z = 0; car.gear = 1;
    for (let t = 0; t < limit; t += dt) {
      const pedals = move(t, car); car.vel[0] = (car.pos[0] - x) / dt; car.vel[2] = (car.pos[2] - z) / dt; x = car.pos[0]; z = car.pos[2];
      if (rescue.step(car, { steer: 0, throttle: 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false, ...pedals }, road, ground, dt) !== 'no') return t;
    }
    return Infinity;
  };
  expect(wait(() => ({ throttle: 1 }))).toBeCloseTo(3, 1);
  expect(wait((t, car) => { car.pos[0] = 0.25 * Math.sin(t * 5); return { throttle: 1 }; })).toBeCloseTo(3, 1); // 1.25 m/s at its fastest
  expect(wait((t, car) => { car.pos[2] = -0.2 * t; return { throttle: 1 }; })).toBeLessThan(4);
  expect(wait(t => ({ throttle: t % 0.6 < 0.3 ? 1 : 0 }))).toBeLessThan(14); // tapping the pedal
  expect(wait((_, car) => { car.gear = -1; return { brake: 1 }; })).toBeCloseTo(3, 1);
  expect(wait(() => ({}))).toBe(Infinity);
  expect(wait(() => ({ brake: 1 }))).toBe(Infinity);
  expect(wait((t, car) => { car.pos[2] = -0.6 * t * t; return { throttle: 0.4 }; }, 10)).toBe(Infinity); // a gentle start: 1.2 m/s²
  expect(wait((t, car) => { car.pos[0] = 1.2 * Math.cos(t * 3); car.pos[2] = 1.2 * Math.sin(t * 3); return { throttle: 1 }; })).toBe(Infinity);
  const roof = vehicleState(), rescue = new Rescue(); roof.upsideDown = true; let n = 0;
  while (rescue.step(roof, { steer: 0, throttle: 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }, road, ground, dt) === 'no') { n++; if (n === 200) expect(rescue.hint).toBe(true); }
  expect(n * dt).toBeCloseTo(3, 1); rescue.clear(); expect(rescue.hint).toBe(false);
});

test('a graphics card that gives up twice in a short time is remembered, once is not held against it', () => {
  const kept = new Map<string, string>(), storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } } as unknown as Storage;
  const records = new Records(() => storage), minute = 60e3, t = 1e12;
  expect(records.graphicsShaky(t)).toBe(false);
  expect(records.graphicsLost(t)).toBe(false);
  expect(records.graphicsShaky(t + 5 * minute)).toBe(true);
  expect(records.graphicsLost(t + 5 * minute)).toBe(true);
  expect(records.graphicsLost(t + 60 * minute)).toBe(false);
  const blocked = new Records(() => { throw new Error('blocked'); });
  expect(blocked.graphicsLost(t)).toBe(false); expect(blocked.graphicsShaky(t)).toBe(false);
});

test('the jet opens the view for an instant, unless the driver turned camera shake off', () => {
  const stage = flatStage();
  for (const id of ['stilts', 'moonster'] as const) for (const mode of ['chase', 'cockpit', 'bonnet', 'photo'] as const) for (const shake of [0, 1]) {
    const car = vehicleState(), rig = new CameraRig(stage, { height: () => 0, sample: (_x, _z, out) => out }, newCamera());
    rig.setCar(id);
    rig.update(car, mode, false, shake, 1 / 60);
    const plain = rig.view.fov;
    for (let i = 1; i <= 10; i++) {
      car.shed = [1 - i / 240, i / 60, 1, i / 240];
      rig.update(car, mode, false, shake, 1 / 60);
    }
    if (mode === 'photo' || !shake) expect(rig.view.fov).toBe(plain);
    else expect(rig.view.fov - plain).toBeGreaterThan(.025);
    for (let i = 11; i <= 122; i++) {
      car.shed = [1 - i / 240, i / 60, 1, i / 240];
      rig.update(car, mode, false, shake, 1 / 60);
    }
    expect(rig.view.fov).toBeCloseTo(plain, 4);
  }
});

test('two windows keep the faster ghost and the better medal together in either direction', () => {
  const data = new Map<string, string>(), storage = () => ({ getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v), removeItem: (k: string) => data.delete(k) }) as unknown as Storage;
  const a = new Records(storage), b = new Records(storage), fast = { best: 105, medal: 'bronze' as const, splits: [55, 105] }, slow = { best: 111, medal: 'gold' as const, splits: [56, 111] };
  for (const id of ['soggy-1', 'soggy-1-back']) {
    a.save(id, fast, 'fast'); b.save(id, slow, 'slow'); a.save('glen-1', fast, null);
    const saved = new Records(storage); expect(saved.get(id)).toEqual({ ...fast, medal: 'gold' }); expect(saved.ghost(id)).toBe('fast');
  }
});
