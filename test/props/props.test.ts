import { describe, expect, test } from 'bun:test';
import { Hit, Surface, type Ground, type StageData, type VehicleState } from '../../src/contracts.ts';
import { lateLook } from '../../src/gfx/place/index.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { CLEARANCE, LOOK_AHEAD, updateSpectator, type Spectator } from '../../src/gfx/props/crowd.ts';
import { chimney, layOut, Motion } from '../../src/gfx/props/layout.ts';
import { Poses, POSE_PREVIOUS, POSE_STRIDE, writePose } from '../../src/gfx/props/pose.ts';

const ground: Ground = {
  height: (x, z) => 0.02 * x + 0.01 * z,
  sample: (x, z, hit) => Object.assign(hit, { y: ground.height(x, z), nx: 0, ny: 1, nz: 0, surface: Surface.Grass, wet: 0, s: -z, d: x }),
};

const person = (x: number, z: number): Spectator => ({
  style: 4, scale: .75, phase: .1, act: 1, homeX: x, homeZ: z, homeYaw: x > 0 ? Math.PI / 2 : -Math.PI / 2,
  x, y: ground.height(x, z), z, yaw: 0, head: 0, look: 0, stride: 0, speed: 0, jump: 0, hold: 0, escaping: false,
});

const vehicle = (x: number, z: number, vx = 0, vz = 0) =>
  ({ pos: [x, 0, z], vel: [vx, 0, vz] }) as VehicleState;

function sweptClearance(p: Spectator, car: VehicleState) {
  const x = p.x - car.pos[0], z = p.z - car.pos[2];
  const vx = car.vel[0] * LOOK_AHEAD, vz = car.vel[2] * LOOK_AHEAD;
  const t = Math.max(0, Math.min(1, (x * vx + z * vz) / (vx * vx + vz * vz || 1)));
  return Math.hypot(x - t * vx, z - t * vz);
}

describe('crowd safety', () => {
  test('people on either side react to the same approaching car before it reaches them', () => {
    const car = vehicle(0, 50, 0, -44);
    for (const x of [-5.4, 5.4]) {
      const p = person(x, 0);
      updateSpectator(p, ground, 1 / 60, car);
      expect(p.escaping).toBe(true);
      expect(p.jump).not.toBe(0);
      expect(Math.sign(p.x)).toBe(Math.sign(x));
      expect(Math.abs(p.x)).toBeGreaterThan(Math.abs(x));
      expect(sweptClearance(p, car)).toBeGreaterThan(CLEARANCE);
    }
  });

  test('guard resolves overlap immediately for a spawn, a fast sideways car and a reverse', () => {
    for (const car of [vehicle(6, -11), vehicle(-15, -11, 52, 0), vehicle(6, -25, 0, 22)]) {
      const p = person(6, -11);
      updateSpectator(p, ground, 0, car);
      expect(p.escaping).toBe(true);
      expect(sweptClearance(p, car)).toBeGreaterThan(CLEARANCE + .5);
      expect(p.y).toBe(ground.height(p.x, p.z));
    }
  });

  test('the horn makes people nearby jump for joy, but nobody leaves their place and nobody far away hears it', () => {
    const near = person(9, 0), far = person(9, 0), car = vehicle(0, 30), away = vehicle(0, 90);
    let jumps = 0, was = 0;
    for (let frame = 0; frame < 180; frame++) {
      updateSpectator(near, ground, 1 / 60, car, true);
      updateSpectator(far, ground, 1 / 60, away, true);
      if (near.jump > 0 && was <= 0) jumps++;
      was = near.jump;
      expect(far.jump).toBe(0);
    }
    expect(jumps).toBeGreaterThan(1);
    expect(near.look).toBeGreaterThan(.95);
    expect(near.x).toBe(near.homeX);
    for (let frame = 0; frame < 90; frame++) updateSpectator(near, ground, 1 / 60, car);
    expect(near.jump).toBe(0);
  });

  test('somebody on a roof still jumps for the horn without stepping off it', () => {
    const p = person(3, 0); p.floor = p.y = 9;
    const car = vehicle(3, 0, 0, -40);
    for (let i = 0; i < 20; i++) updateSpectator(p, ground, 1 / 60, car, true);
    expect(p.jump).not.toBe(0);
    expect(p.escaping).toBeFalse();
    expect([p.x, p.y, p.z]).toEqual([3, 9, 0]);
  });

  test('whoever sees a car coming gets away on their own legs, and none in a bend sweeps them along the bank', () => {
    for (const hz of [30, 60]) for (const aside of [-4, -1.5, 0, .4, 3]) {
      const p = { ...person(aside, 0), scale: .67, phase: 0 }; let near = 9, fast = 0; // nobody runs slower
      for (let z = 70; z > -20; z -= 31 / hz) {
        const { x, z: was } = p; updateSpectator(p, ground, 1 / hz, vehicle(0, z, 0, -31));
        fast = Math.max(fast, Math.hypot(p.x - x, p.z - was) * hz); near = Math.min(near, Math.hypot(p.x, p.z - z));
        const at = [p.x, p.z]; updateSpectator(p, ground, 0, vehicle(0, z, 0, -31)); expect([p.x, p.z]).toEqual(at); // a photograph in between moves nobody
      }
      expect(fast).toBeLessThan(5); expect(near).toBeGreaterThan(CLEARANCE + .5);
    }
    // 120 m round the corner. The way the car points goes over whoever stands outside, the car itself does not.
    const p = person(128.6, 0); let far = 0;
    for (let turn = -.8; turn < .3; turn += 31 / 60 / 120) {
      updateSpectator(p, ground, 1 / 60, vehicle(120 * Math.cos(turn), 120 * Math.sin(turn), -31 * Math.sin(turn), 31 * Math.cos(turn)));
      far = Math.max(far, Math.hypot(p.x - p.homeX, p.z - p.homeZ));
    }
    expect(far).toBeGreaterThan(.3); expect(far).toBeLessThan(4);
  });

  test('a parked car holds the crowd at clearance, then people walk home', () => {
    const p = person(6, -11), car = vehicle(5, -10);
    for (let frame = 0; frame < 800; frame++) {
      updateSpectator(p, ground, 1 / 60, car);
      expect(sweptClearance(p, car)).toBeGreaterThan(CLEARANCE + .5);
    }
    const distance = Math.hypot(p.x - p.homeX, p.z - p.homeZ);
    expect(distance).toBeGreaterThan(2);
    updateSpectator(p, ground, 1 / 60, null);
    expect(Math.hypot(p.x - p.homeX, p.z - p.homeZ)).toBeGreaterThan(distance - .03);
    for (let frame = 0; frame < 500; frame++) updateSpectator(p, ground, 1 / 60, null);
    expect(p.x).toBeCloseTo(p.homeX, 2);
    expect(p.z).toBeCloseTo(p.homeZ, 2);
    expect(p.jump).toBe(0);
    expect(p.y).toBe(ground.height(p.x, p.z));
  });

  test('motion vectors keep the last frame and reset at a camera cut', () => {
    const p = person(5.5, 1), poses = new Float32Array(POSE_STRIDE);
    writePose(poses, 0, p, 0, true);
    const first = poses.slice(0, POSE_PREVIOUS * 4);
    updateSpectator(p, ground, 1 / 60, vehicle(4, 1));
    writePose(poses, 0, p, 1 / 60, false);
    expect(poses.slice(POSE_PREVIOUS * 4, POSE_PREVIOUS * 8)).toEqual(first);
    expect(poses[0]).not.toBe(first[0]);
    writePose(poses, 0, p, .56, true);
    expect(poses.slice(POSE_PREVIOUS * 4, POSE_PREVIOUS * 8)).toEqual(poses.slice(0, POSE_PREVIOUS * 4));
    expect(poses.every(Number.isFinite)).toBe(true);
  });
});

describe('roadside props', () => {
  test('uses the stage path, road width and collider contract without mutating the stage', () => {
    const placement = { x: 0, y: 0, z: 0, yaw: 0, s: 0, d: 6, seed: 2719 };
    const path = [5, .1, 0, 5, .07, -3, 5, .04, -6];
    const stage = {
      spec: { place: 'glen', seed: 110 },
      road: { s0: 0, count: 1, halfL: [3], halfR: [4] },
      props: [
        { ...placement, type: 'start', n: 7 },
        { ...placement, type: 'crowd', n: 11, path, yaw: Math.PI / 2 },
        { ...placement, type: 'tape', path },
        { ...placement, type: 'wall', path },
        { ...placement, type: 'parked', n: 2 },
        { ...placement, type: 'timber', n: 8 },
      ],
      colliders: { circles: new Float32Array([0, 1, .2, 4, Hit.Post]), segments: new Float32Array(0) },
    } as unknown as StageData;
    const original = structuredClone(stage);
    const result = layOut(stage, ground);
    expect(layOut(stage, ground)).toEqual(result);
    expect(stage).toEqual(original);
    expect(result.people).toHaveLength(11);
    expect(result.props.filter(p => p.mode === Motion.Person)).toHaveLength(11);
    const arch = result.props.find(p => p.model === 'start')!;
    expect(arch.sx).toBe(9.2);
    expect(arch.x).toBe(.5);
    expect(result.props.filter(p => p.model === 'tape')).toHaveLength(2);
    expect(result.props.filter(p => p.model === 'stake')).toHaveLength(3);
    expect(result.props.some(p => p.model === 'wall')).toBe(false);
    expect(result.props.find(p => p.model === 'timber')?.sz).toBe(8);
    expect(result.props.some(p => p.model === 'parked2')).toBe(true);
  });

  test('the smoke starts at the chimney even on a slope and on the distant model', async () => {
    const houses = { 'homes-glen': 2, 'homes-jarvi': 2, 'homes-fjell': 2, 'homes-col': 2, 'homes-terra': 2, 'homes-coast': 1, coast: 6, island: 3 };
    for (const [file, count] of Object.entries(houses)) {
      const place = file.replace('homes-', ''), coastal = lateLook(place)?.chimneys;
      const models = parseGLB(await Bun.file(`assets/props/${file}.glb`).arrayBuffer());
      let checked = 0;
      for (const model of models) {
        const type = model.name.split('/')[0], yaw = .84, c = Math.cos(yaw), s = Math.sin(yaw);
        const prop = { type, x: 7, y: 0, z: 3, yaw, s: 0, d: 8, seed: 14 };
        const smoke = coastal ? coastal([prop], [], ground)[0] : chimney(prop, ground);
        if (!smoke) continue;
        const stage = { spec: { place, seed: 1 }, props: [prop], colliders: { circles: new Float32Array(0), segments: new Float32Array(0) } } as unknown as StageData;
        const home = layOut(stage, ground).props[0];
        if (type === 'cabin' || type === 'barn') expect(home.y).not.toBeCloseTo(prop.y, 2);
        // Pots can be open. Find the top of the rim immediately around the plume in model space.
        const dx = smoke[0] - home.x, dz = smoke[2] - home.z, x = c * dx - s * dz, z = s * dx + c * dz;
        let top = -Infinity;
        for (const { position: v } of model.parts) for (let i = 0; i < v.length; i += 3) {
          if (Math.hypot(v[i] - x, v[i + 2] - z) < (coastal ? .14 : .46)) top = Math.max(top, v[i + 1]);
        }
        expect(home.y + top, file + ' ' + model.name).toBeCloseTo(smoke[1], 2);
        checked++;
      }
      expect(checked, file).toBe(count * 3);
    }
  });

  test('ships all crowd detail levels within the download budget', async () => {
    const root = new URL('../../assets/props/', import.meta.url);
    let bytes = Bun.file(new URL('surfaces.webp', root)).size;
    for (const file of ['dressing', ...['glen', 'jarvi', 'fjell', 'col', 'terra'].map(p => 'homes-' + p), 'crowd-wet', 'crowd-warm', 'crowd-snow']) {
      const asset = Bun.file(new URL(file + '.glb', root));
      bytes += asset.size;
      const models = parseGLB(await asset.arrayBuffer());
      expect(models.length).toBeGreaterThan(0);
      if (file.startsWith('crowd-')) {
        expect(models).toHaveLength(file === 'crowd-wet' ? 68 : 60); // the hands for everybody come with the first file
        for (const model of models) {
          const lod = Number(model.name.split('/')[1]);
          expect(model.parts.reduce((n, p) => n + p.index.length / 3, 0)).toBeLessThan([7300, 3000, 590][lod]);
          expect(model.parts.every(part => part.color && part.uv && part.normal.every(Number.isFinite))).toBe(true);
        }
      }
    }
    expect(bytes).toBeLessThan(22_000_000);
  });
});

test('after the bang the crowd ducks and cheers, but will always move out of the way first', () => {
  const p = person(9, 0), v = vehicle(0, 0);
  p.duck = .54;
  for (let i = 0; i < 21; i++) updateSpectator(p, ground, 1/60, v, true);
  expect(p.jump).toBe(0);
  for (let i = 0; i < 13; i++) updateSpectator(p, ground, 1/60, v);
  expect(p.duck).toBe(0); expect(p.jump).not.toBe(0);
  p.duck = .54; updateSpectator(p, ground, 1/60, vehicle(8, 0));
  expect(p.escaping).toBe(true); expect(p.duck).toBe(0);
});

test('a distant spectator holds still between poses, moves at once in danger and casts the same shadow', () => {
  const p = person(80, 1), poses = new Poses([p]), a = poses.data, previous = POSE_PREVIOUS * 4;
  poses.begin(1); poses.show(0, 12, true, false);
  expect(a[0]).toBe(80); expect(a[previous]).toBe(80);
  p.x = 81; poses.begin(1.01); poses.show(0, 12, true, false);
  expect(a[0]).toBe(80);
  p.escaping = true; poses.begin(1.02); poses.show(0, 12, true, false);
  expect(a[0]).toBe(81); expect(a[previous]).toBe(80);
  poses.show(0, 8, false, false);
  expect(a[previous]).toBe(80);
  p.escaping = false; poses.begin(1.03); poses.show(0, 12, true, false);
  expect(a[previous]).toBe(81);
  p.x = 82; poses.begin(1.04); poses.show(0, 12, true, true);
  expect(a[0]).toBe(82); expect(a[previous]).toBe(82);
});

test('only the changed rows go to the card, even when the last row is short', () => {
  const people = Array.from({ length: 261 }, (_, i) => person(i, 0)), poses = new Poses(people);
  const calls: number[][] = [], device = { upload(_: unknown, data: Float32Array, b: { y: number; height: number }) {
    calls.push([data.byteOffset / 4 / POSE_STRIDE, b.y, b.height]);
  } } as Parameters<Poses['upload']>[0];
  poses.begin(1); poses.show(3, 60, true, false); poses.show(260, 60, true, false);
  poses.upload(device, null!); poses.upload(device, null!);
  expect(calls).toEqual([[0, 0, 64], [256, 256, 5]]);
});
