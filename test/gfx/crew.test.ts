import { drawTruck } from '../../src/gfx/monsters/build.ts';
import { monster } from '../../src/shared/monsters.ts';
import { TWIN } from '../../src/shared/dressed.ts';
import { expect, test } from 'bun:test';
import { crew, crewMaterials } from '../../art/range/crew.ts';
import { Press } from '../../art/range/press.ts';
import { BIKES, SHED, type Vec3 as V } from '../../src/contracts.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { add, length, quatAxis, rotate, sub } from '../../src/gfx/mat.ts';
import { Figure, LOWER, SHIN, THIGH, UPPER } from '../../src/gfx/shed/crew.ts';
import { actOf, type Moment, type Place } from '../../src/gfx/shed/index.ts';
import { FRAME, type Bike } from '../../src/shared/bikes.ts';
import { quad } from '../../src/shared/quads.ts';

const tip = (p: Place, d: number) => add(p.at, rotate(p.q, [0, -d, 0]));
const gap = (a: V, b: V) => length(sub(a, b));
function check(f: Figure, s: number) {
  const part = (n: string) => f.pose('crew_one_' + n + (s < 0 ? '_L' : '_R'))!;
  const arm = part('arm'), sleeve = part('sleeve'), thigh = part('thigh'), shin = part('shin');
  for (const p of [arm, sleeve, thigh, shin]) expect(Math.hypot(...p.q)).toBeCloseTo(1, 8);
  expect(gap(tip(arm, UPPER), sleeve.at)).toBeLessThan(1e-7);
  expect(gap(tip(thigh, THIGH), shin.at)).toBeLessThan(1e-7);
  expect(gap(tip(sleeve, LOWER), f.grip(s))).toBeLessThan(1e-7);
  expect(gap(tip(shin, SHIN), f.sole(s))).toBeLessThan(1e-7);
  return [...sleeve.at, ...shin.at, ...f.sole(s), ...f.grip(s)];
}

test('the same ten parts at every distance, nobody in the garage, only our own helmet disappears in the seat', () => {
  const m: Moment = { car: vehicleState(), events: [], dt: 0, time: 0, push: [0, 0, 0], parked: false, inside: true };
  const f = new Figure('one'), other = new Figure('two');
  for (let lod = 0; lod < 3; lod++) {
    const p = new Press(lod); crew(p, 'one'); crew(p, 'two', 'wax', { passenger: true });
    expect(p.nodes.size).toBe(20); m.parked = false;
    f.seated(0, .5, .1).solve(m); other.seated(.6, .5, .1).solve(m, false);
    for (const [name, node] of p.nodes) {
      expect(node.parts.length).toBeGreaterThan(0);
      const mine = name.startsWith('crew_one_');
      expect((mine ? other : f).pose(name)).toBeUndefined();
      if (name === 'crew_one_head') expect(f.pose(name)).toBeNull();
      else expect((mine ? f : other).pose(name)).toBeTruthy();
    }
    m.parked = true; f.solve(m);
    for (const name of p.nodes.keys()) if (name.startsWith('crew_one_')) expect(f.pose(name)).toBeNull();
  }
});

test('grip and soles stay put, knees and elbows move continuously from sitting to standing and hanging out', () => {
  const f = new Figure('one');
  for (const s of [-1, 1]) {
    let last: number[] | undefined;
    for (let i = 0; i <= 600; i++) {
      const t = i / 600, bar: V = [s * .31, 1.25, -.29 + s * .1 * Math.sin(t * Math.PI)], peg: V = [s * .2, .365, .11];
      f.pegs(0, 1, .245, t, Math.sin(2 * Math.PI * t), .4 * (1 - t)).hand(s, ...bar).foot(s, ...peg).solve();
      const now = check(f, s);
      if (last) expect(Math.max(...now.map((n, j) => Math.abs(n - last![j])))).toBeLessThan(.014);
      expect(gap(f.grip(s), bar)).toBeLessThan(.001); expect(gap(f.sole(s), peg)).toBeLessThan(.001);
      last = now;
    }
  }
});

test('a reclining chair, straightening the legs past full reach, then turning the whole outfit', () => {
  const f = new Figure('one');
  let last: number[] | undefined;
  for (let i = 0; i <= 500; i++) {
    const t = i / 500, foot: V = [.092, .6 - .45 * (1 - t), -.53 - .48 * t];
    f.seated(0, .6, 0).foot(1, ...foot).hand(1, .19, 1.05, -.45 - .3 * t).solve();
    const now = check(f, 1);
    if (last) expect(Math.max(...now.map((n, j) => Math.abs(n - last![j])))).toBeLessThan(.03);
    expect(gap(f.sole(1), [.092, .6, 0])).toBeCloseTo(Math.min(.935, gap(foot, [.092, .6, 0])), 6);
    last = now;
  }
  f.turn(quatAxis([1, 0, 0], -Math.PI)); check(f, 1);
  expect(f.grip(1)[2]).toBeCloseTo(.66, 6); expect(f.sole(1)[2]).toBeCloseTo(.935, 6);
});

test('a fall can be played backwards, skipped or repeated, and ends exactly on the saddle', () => {
  const p = new Press(2); crew(p, 'one', 'cross');
  const names = [...p.nodes.keys()], f = new Figure('one');
  const take = (k: number, seed: number, way: number) => {
    f.pegs(0, .975, .2).tumble(k, seed, way).solve();
    return names.map(n => structuredClone(f.pose(n)!));
  };
  const normal = take(0, 0, 1);
  for (const seed of [0, 1, 2]) for (const way of [-1, 1]) {
    const mid = take(.216, seed, way);
    expect(take(1, seed, way)).toEqual(normal);
    expect(take(.216, seed, way)).toEqual(mid);
    const hip = names.indexOf('crew_one_chest'), head = names.indexOf('crew_one_head');
    let previous = normal, high = 0, low = 3, speed = 0, dot = 1;
    for (let i = 1; i <= 500; i++) {
      const now = take(i / 500, seed, way);
      high = Math.max(high, now[hip].at[1]); low = Math.min(low, now[hip].at[1]);
      expect(now[head].at[1]).toBeGreaterThan(.35);
      if (i === 280) expect(now[hip].at[0] * way).toBeGreaterThan(.9);
      for (let j = 0; j < now.length; j++) {
        speed = Math.max(speed, gap(now[j].at, previous[j].at));
        dot = Math.min(dot, Math.abs(now[j].q.reduce((d, v, k) => d + v * previous[j].q[k], 0)));
      }
      previous = now;
    }
    expect(high).toBeGreaterThan(1.7); expect(low).toBeLessThan(.13);
    expect(speed).toBeLessThan(.09); expect(dot).toBeGreaterThan(.98);
  }
});

test('both the flat shoes and the riding boots touch the road in the run back to the saddle', () => {
  const f = new Figure('one');
  for (const clothes of ['cross', 'chef'] as const) {
    const p = new Press(0); crew(p, 'one', clothes);
    for (const name of ['crew_one_shin_L', 'crew_one_shin_R']) {
      let low = Infinity, high = 0;
      for (let i = 330; i <= 418; i++) {
        if (clothes === 'cross') f.pegs(0, 1.006, .207); else f.seated(0, .847, .186);
        const shin = f.tumble(i / 500, 1, 1).solve().pose(name)!;
        let sole = Infinity;
        for (const { position: v } of p.node(name).parts) for (let j = 0; j < v.length; j += 3) {
          sole = Math.min(sole, shin.at[1] + rotate(shin.q, [v[j], v[j + 1], v[j + 2]])[1]);
        }
        low = Math.min(low, sole); high = Math.max(high, sole);
      }
      expect(low).toBeGreaterThan(-.01); expect(low).toBeLessThan(.02);
      expect(high).toBeGreaterThan(.28);
    }
  }
});

test('both hands stay on the bars when the boots go flying', () => {
  const f = new Figure('one');
  for (let i = 0; i <= 100; i++) for (const hang of [false, true]) {
    f.pegs(0, .975, .2);
    if (hang) f.hanging(i / 100); else f.kick(i / 100);
    f.solve();
    for (const s of [-1, 1]) {
      expect(gap(f.grip(s), [s * .342, 1.22, -.366])).toBeLessThan(1e-6);
      if (i === 50 && !hang) expect(f.sole(s)[0] * s).toBeGreaterThan(.85);
      if (i === 100 && hang) expect(f.sole(s)[2]).toBeGreaterThan(1.45);
      if (i === 100 && !hang) expect(gap(f.sole(s), [s * .193, .362, .065])).toBeLessThan(1e-6);
    }
  }
});

test('the farther grip checks the rider’s flight when the bars turn under both hands', () => {
  const f = new Figure('one'), left: V = [-.291, 1.149, -.188], right: V = [.311, 1.24, -.431];
  for (let i = 0; i <= 100; i++) {
    f.pegs(0, 1.006, .207, .14, -.59).hand(-1, ...left).hand(1, ...right).hanging(i / 100).solve();
    expect(gap(f.grip(-1), left)).toBeLessThan(.001);
    expect(gap(f.grip(1), right)).toBeLessThan(.001);
  }
  expect(f.sole(1)[2]).toBeGreaterThan(1.3);
});

test('each outfit fits its share of the model at all three distances', () => {
  const hat = new Press(0); crew(hat, 'hatch', 'rally', { headOnly: true, stripe: [.4, .4] });
  expect([...hat.nodes.keys()]).toEqual(['crew_hatch_head']);
  expect(hat.node('crew_hatch_head').parts.find(part => part.material === 'paint')?.uv).toBeTruthy();
  for (const clothes of ['rally', 'cross', 'gown', 'tweed', 'wax', 'chef'] as const) for (const lod of [0, 1, 2]) {
    const p = new Press(lod); crew(p, 'one', clothes);
    let triangles = 0;
    expect(p.nodes.size).toBe(10);
    for (const n of p.nodes.values()) for (const part of n.parts) {
      triangles += part.index.length / 3;
      expect(part.material in crewMaterials).toBe(true);
      expect(part.position.every(Number.isFinite) && part.normal.every(Number.isFinite)).toBe(true);
    }
    expect(triangles, clothes).toBeLessThan([7600, 2300, 560][lod]);
  }
});

for (const id of [...SHED.filter(id => !(id in TWIN)), ...BIKES.filter(quad)] /* in a truck they sit as in any car */) test(id + ' keeps its crew together at all three distances and leaves them behind when parked', async () => {
  const act = actOf(id)!, car = vehicleState(), m: Moment = { car, events: [], dt: 0, time: 1, push: [5, 1, -4], parked: false, inside: false, pillion: true };
  car.shed = [1, 0, 0, 0]; car.speed = 18; car.wheels[0].steer = car.wheels[1].steer = .19; car.handwheel = .8;
  let heads: string[] = [];
  for (const lod of ['', '_lod1', '_lod2']) {
    const parts = (monster(id) ? drawTruck(id, Number(lod.slice(-1))) : parseGLB(await Bun.file('assets/car/' + id + '/car' + lod + '.glb').arrayBuffer())).filter(n => n.name.startsWith('crew_'));
    const pose = (n: typeof parts[number]) => act.pose(n.name, n.rotation, n.translation);
    m.inside = m.parked = false; act.update(m);
    const places = new Map(parts.map(n => [n.name, pose(n)!]));
    expect(places.size).toBeGreaterThan(0);
    for (const [name, p] of places) {
      expect(p, name).toBeTruthy();
      expect(p.at.every(Number.isFinite)).toBe(true);
      expect(Math.hypot(...p.q)).toBeCloseTo(1, 5);
      if (!name.endsWith('_chest')) continue;
      // An enclosed passenger can be just a helmet in the distance. Any jacket needs both sleeves and both legs.
      const root = name.slice(0, -5);
      expect(places.has(root + 'head')).toBe(true);
      for (const side of ['_L', '_R']) {
        const part = (n: string) => places.get(root + n + side)!;
        expect(gap(tip(part('arm'), UPPER), part('sleeve').at)).toBeLessThan(1e-5);
        expect(gap(tip(part('thigh'), THIGH), part('shin').at)).toBeLessThan(1e-5);
      }
    }
    if (id !== 'fishtank') {
      const helmets = parts.filter(n => n.name.endsWith('_head'));
      if (!lod) heads = helmets.map(n => n.name).sort();
      expect(helmets.map(n => n.name).sort()).toEqual(heads);
      m.inside = true; act.update(m);
      expect(helmets.filter(n => pose(n) === null)).toHaveLength(id === 'piggyback' || id in FRAME || quad(id) ? 2 : 1); // our own; and the pig's sits right on top of it, and nobody looks round for the co-driver on a bike
    }
    m.inside = false; m.parked = true; act.update(m);
    for (const n of parts) if (id === 'piggyback' && n.name === 'crew_pig_head') expect(pose(n)).toBeTruthy(); /* the helmet waits on the board */ else expect(pose(n), n.name).toBeNull();
  }
});

/** where the soles rest, to the right, up and aft */
/** whoever has something better to hold on to than the rider */ const CHAIR: Partial<Record<Bike, V>> = { settee: [.262, 1.128, .69], longweekend: [.2, 1.45, 1.36] };
const PEGS: Record<Bike, [number, number, number]> = { secondwind: [.155, .332, .158], puddle: [.19, .38, .056], margherita: [.154, .232, -.17], billycan: [.2, .325, .1], conker: [.19, .308, .095], mousetrap: [.195, .437, .15], lighthouse: [.168, .432, .17], elbows: [.158, .318, .125], carryon: [.193, .418, .268], organetto: [.18, .335, .14], teaspoon: [.112, .32, .355], tembo: [.18, .418, .17], tabby: [.19, .408, .245], carousel: [.16, .342, .19], longweekend: [.235, .372, -.095], fullenglish: [.285, .262, -.232], boilwash: [.18, .462, .33], kettle: [.232, .196, -.135], toaster: [.18, .462, .33], settee: [.235, .318, .12] };
for (const id of Object.keys(FRAME) as Bike[]) test(id + ' holds the turning bars and keeps both feet planted over bumps', () => {
  const act = actOf(id)!, car = vehicleState(), m: Moment = { car, events: [], dt: 0, time: 0, push: [0, 0, 0], parked: false, inside: false };
  const get = (n: string) => act.pose(n, [0, 0, 0, 1], [0, 0, 0])!;
  const [x, y, z] = FRAME[id].grip;
  car.shed = [1, 0, 0, 0]; car.speed = 12;
  for (const steer of [-.38, 0, .38]) for (const travel of [0, .06, .12]) {
    car.wheels[0].steer = steer; car.wheels[0].travel = travel; act.update(m);
    const bar = get('bars');
    for (const s of [-1, 1]) {
      const side = s < 0 ? '_L' : '_R', grip = add(bar.at, rotate(bar.q, sub([s * x, y, z], bar.at)));
      expect(gap(tip(get('crew_rider_sleeve' + side), LOWER), grip)).toBeLessThan(.002);
      expect(gap(tip(get('crew_rider_shin' + side), SHIN), [s * PEGS[id][0], PEGS[id][1] - (id === 'secondwind' ? s * .16 : 0), PEGS[id][2]])).toBeLessThan(.002);
    }
  }
});

for (const id of Object.keys(FRAME) as Bike[]) test(id + ' takes the co-driver along, and nobody sits in the way', () => {
  const act = actOf(id)!, car = vehicleState(), m: Moment = { car, events: [], dt: 1 / 60, time: 0, push: [0, 0, 0], parked: false, inside: false, pillion: true };
  const get = (n: string) => act.pose(n, [0, 0, 0, 1], [0, 0, 0]), helmets = () => gap(get('crew_rider_head')!.at, get('crew_mate_head')!.at), front = id === 'margherita' || id === 'secondwind';
  car.shed = [1, 0, 0, 0]; car.speed = 14; act.update(m);
  // both hands on the coat in front, on the leg shield, or on the arms of the chair; the page is there to be read
  const coat = get('crew_rider_chest')!; expect(get('notes')).toBeTruthy(); expect(helmets()).toBeGreaterThan(.27);
  for (const side of ['_L', '_R']) { const glove = tip(get('crew_mate_sleeve' + side)!, LOWER); if (front) expect(glove[2]).toBeLessThan(-.35); else if (CHAIR[id]) { const [x, y, z] = CHAIR[id]; expect(gap(glove, [side === '_L' ? -x : x, y, z])).toBeLessThan(.02); } else expect(gap(glove, coat.at)).toBeLessThan(.26); }
  // up, over a crest, upside down and in a bend: two helmets never share one place
  for (const [up, stunt, air, roll] of [[1, 0, 0, 0], [.4, 1, .5, 0], [.4, -1, .5, 0], [0, 0, .5, 0], [0, 0, 0, .8], [0, 0, 0, -.8]] as const) {
    car.shed = [1, 0, front ? 0 : up, front ? 0 : stunt]; car.airTime = air; car.quat = [0, 0, Math.sin(roll / 2), Math.cos(roll / 2)]; for (let i = 0; i < 20; i++) act.update(m); expect(helmets(), `${up} ${stunt} ${air} ${roll}`).toBeGreaterThan(.25);
  }
  // both come off, to different sides, and both are back in the end
  car.airTime = 0; car.quat = [0, 0, Math.sin(.6), Math.cos(.6)]; car.shed = [1, .4, 0, 0]; act.update(m); const a = rotate(car.quat, get('crew_rider_chest')!.at), b = rotate(car.quat, get('crew_mate_chest')!.at); expect(a[0] * b[0]).toBeLessThan(0);
  car.quat = [0, 0, 0, 1]; car.shed = [1, 1, 0, 0]; for (let i = 0; i < 60; i++) act.update(m); expect(Math.abs(get('crew_mate_chest')!.at[0])).toBeLessThan(.05);
  // not from the saddle, not in the garage, and not when nobody was asked
  for (const no of [{ inside: true }, { parked: true }, { pillion: false }]) { act.update({ ...m, ...no }); expect([get('notes'), get('crew_mate_head'), get('crew_mate_sleeve_L')]).toEqual([null, null, null]); }
});
