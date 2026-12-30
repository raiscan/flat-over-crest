import { expect, spyOn, test } from 'bun:test';
import { effect } from '../../src/audio/monster.ts';
import { listen, knock } from '../../src/shared/monster-sound.ts';
import { gull } from '../../src/gfx/monsters/gull.ts';
import { CAR_SPEC } from '../../src/contracts.ts';
import { MONSTERS, TRAVEL } from '../../src/shared/monsters.ts';
import { CarModel, KIND } from '../../src/gfx/carmodel.ts';
import { tile } from '../../src/gfx/monsters/surface.ts';
import { Device } from '../../src/gfx/gl.ts';
import { line, plugIn, unplug } from './fakecard.ts';
import { assemble } from '../../src/gfx/monsters/coach.ts';
import { BodyKit, type Body } from '../../src/gfx/monsters/body.ts';
import helpinghand from '../../src/gfx/monsters/bodies/helpinghand.ts';
import pickup from '../../src/gfx/monsters/bodies/pickup.ts';
import { Panel } from '../../src/gfx/people/cut.ts';
import { rotate } from '../../src/gfx/mat.ts';
import { springs } from '../../src/gfx/monsters/springs.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { checkBody, checkShell, home, packed, readBody } from '../../tools/monster-check.ts';
import type { Moment } from '../../src/gfx/shed/index.ts';

for (const file of new Bun.Glob('*.ts').scanSync(home)) {
  test(file + ' fits its pins, clears the moving tyres and lets the driver see the road', async () => {
    const body = await readBody(file);
    const sizes = checkBody(body, packed(file));
    expect(sizes.length).toBe(body.frames.length * 3);
  }, 30000);
}
const draw = (add: Body['draw']): Body => ({ ...pickup, draw(k) { pickup.draw(k); add(k); } });

test('a low mudguard, a hidden floor and an obstructed windscreen all fail the bench', () => {
  expect(() => checkShell('pogo', 2, draw(k => k.box('trim', [1.25, 1.92, -1.79], [1, .03, 2])))).toThrow('tyre');
  expect(() => checkShell('pogo', 2, draw(k => k.box('trim', [0, 2.81, -1.2], [2, 1, .01])))).toThrow('Blocks the road');
  expect(() => checkShell('pogo', 2, draw(k => k.box('trim', [0, 2.81, .031], [2, .1, .02])))).toThrow('driving seat');
  expect(() => checkShell('pogo', 2, { ...pickup, draw(k) { k.number('back', [0, 2.53, 2]); k.lights(); } })).toThrow('Missed pin');
});

test('a narrow post on the bend, a low blind and a high dashboard each spoil the view', () => {
  const pole = (y: number) => draw(k => k.spring('post', [.45, y, -1.2], {}, () => k.box('trim', [.45, y, -1.2], [.041, .031, .018])));
  expect(() => checkShell('pogo', 2, pole(2.81))).toThrow('Blocks the road');
  expect(() => checkShell('pogo', 2, pole(2.754))).toThrow('Blocks the road');
  expect(() => checkShell('pogo', 2, draw(k => k.outside(() => {
    k.box('trim', [0, 2.81, -1.2], [2, .5, .02]);
    k.spring('lid', [0, 2.81, -1], { horn: .5 }, () => k.box('trim', [0, 2.81, -1], [.3, .2, .01]));
  })))).not.toThrow();
  expect(() => checkShell('pogo', 2, draw(k => {
    k.box('trim', [0, 2.674, -1.2], [2, .116, .02]);
    k.box('trim', [0, 2.893, -1.2], [2, .101, .02]);
  }))).toThrow('windscreen');
});

test('a sign keeps its colours, the number changes and a plain door has no digits', () => {
  const k = new BodyKit('pogo', 0); pickup.draw(k);
  const a = k.signs.print(14), b = k.signs.print(25), c = k.signs.print(25, true);
  expect(a.mask.some(x => x !== 0)).toBeTrue();
  expect(Buffer.compare(a.decals, b.decals)).not.toBe(0); expect(Buffer.compare(b.decals, c.decals)).not.toBe(0);
  expect(Buffer.compare(a.mask, b.mask)).toBe(0);
});
test('a hinge takes a load, hangs from its clip and disappears on the second knock. A rewind and a new start put it back', () => {
  const k = new BodyKit('pogo', 0);
  k.spring('jump', [0, 2, 0], { force: [0, .4, 0], hang: 8, lose: 16 }, () => k.box('trim', [0, 2, 0], [.2, .1, .2]));
  const spring = springs(k.hinges), m: Moment = { car: vehicleState(), time: 0, dt: 1 / 60, events: [], push: [0, 9, 0], parked: false, inside: false };
  const angle = () => spring.pose('spring_jump')?.q[0];
  for (let i = 0; i < 20; i++) spring.update(m);
  expect(angle()!).toBeGreaterThan(.09);
  const impact = (speed: number) => ({ type: 'impact' as const, speed, kind: -1 as const, pos: m.car.pos, normal: m.car.vel });
  m.push = [0, 0, 0]; m.events = [impact(9)];
  for (let i = 0; i < 40; i++) spring.update(m);
  expect(angle()!).toBeGreaterThan(.36);
  m.events = [impact(18)]; spring.update(m); expect(angle()).toBeUndefined();
  m.events = []; spring.reset(); spring.update(m); expect(angle()).toBe(0);
  m.reel = { time: 4, duration: 6, sample() {}, events: [{ time: 2, event: impact(18) }] };
  spring.update(m); expect(angle()).toBeUndefined();
  m.reel.time = 1; spring.update(m); expect(angle()).toBe(0);
});

test('two knocks release the latches in order. The door underneath follows the same arm and a film can seek through both knocks', () => {
  const k = new BodyKit('stilts', 1);
  const click = [[0, .18, 170, 54, .6, 'clack']] as const;
  k.spring('arm', [0, 3, 0], { axis: [0, 1, 0], rear: .86, limit: .3, hz: 4, damping: .35, stop: click }, () => {});
  k.spring('one', [0, 3, 1], { parent: 'arm', lose: 6 }, () => {});
  k.spring('two', [0, 3, 2], { parent: 'arm', lose: 6, hit: 2, toss: [2, 1, 1], roll: .26, off: click }, () => {});
  k.reveal('one', () => {});
  const s = springs(k.hinges, 'stilts'), car = vehicleState();
  const m: Moment = { car, time: 0, dt: 1 / 60, events: [], push: [0, 0, 0], parked: false, inside: false };
  car.wheels[2].steer = .105;
  const place = (key: string) => s.pose('spring_' + key);
  for (let j = 0; j < 15; j++) { m.time += m.dt; s.update(m); }
  expect(listen(car)).toEqual(click); expect(listen(car)).toBeUndefined();
  expect(place('one')?.at[0]).toBeCloseTo(Math.sin(.3), 2);
  expect(place('under_one')).toBeNull();
  const event = { type: 'impact' as const, speed: 8, kind: -1 as const, pos: car.pos, normal: car.vel };
  m.reel = { time: 1.1, duration: 9, sample() {}, events: [1, 1.01, 2].map(time => ({ time, event })) };
  s.update(m); expect(place('one')).toBeNull(); expect(place('under_one')).toBeTruthy();
  expect(place('two')?.at[1]).toBeCloseTo(3);
  m.reel.time = 2.2; s.update(m);
  const displaced = place('two')!.at[0];
  expect(displaced).toBeGreaterThan(.32);
  m.reel.time = 7; s.update(m); expect(place('two')).toBeNull();
  m.reel.time = 2.2; s.update(m); expect(place('two')!.at[0]).toBeCloseTo(displaced, 6);
  m.reel.time = .6; s.update(m); expect(place('one')).toBeTruthy(); expect(place('under_one')).toBeNull();
});

test('the gull takes its prize up at the horn and lands, and a delayed hinge follows', () => {
  const k = new BodyKit('pogo', 0);
  gull(k, [.35, 3, 0], p => k.oval('accent', p, [.04, .04, .04], 6));
  k.spring('late', [1, 2, 0], { delay: .4, duration: .35, horn: .42 }, () => {});
  const s = springs(k.hinges), car = vehicleState();
  const m: Moment = { car, time: 0, dt: 1 / 60, events: [], push: [0, 0, 0], parked: false, inside: false };
  car.shed = [0, 0, 0, 0];
  const wing = () => s.pose('spring_gull1')!, bird = () => s.pose('spring_gull')!, late = () => s.pose('spring_late')!;
  for (let i = 1; i <= 18; i++) { m.time = car.shed[1] = i / 60; s.update(m); }
  expect(bird().at[1]).toBeGreaterThan(3.56); expect(wing().at[1]).toBeGreaterThan(3.56); expect(late().q[0]).toBe(0);
  for (let i = 19; i <= 37; i++) { m.time = car.shed[1] = i / 60; s.update(m); }
  expect(bird().at[1]).toBeCloseTo(3.111); expect(late().q[0]).toBeGreaterThan(.14);
});
test('a short rasp, a click and a ringing stop give repeatable sound buffers without a speaker', () => {
  const steps = [[0, .22, 105, 123, .78, 'horn'], [.18, .09, 950, 144, .71, 'clack'], [.24, .19, 810, 730, .42, 'ring']] as const;
  const pcm = effect(steps, 24000);
  expect(pcm.length).toBeCloseTo(.43 * 24000, -1);
  expect(pcm).toEqual(effect(steps, 24000));
  expect(pcm.some(x => x > .25)).toBeTrue();
  expect(pcm.every(x => Math.abs(x) < .85)).toBeTrue();
  expect(Math.abs(pcm.at(-1)!)).toBeLessThan(.001);
});

test('the generated truck needs no car files and two players can paint it independently', async () => {
  const g = new Device(plugIn());
  try {
    line.asked = [];
    for (const id of MONSTERS) {
      const model = await CarModel.load(g, id);
      const paint = { ...CAR_SPEC[id].works, wrap: 'none' as const, number: 8 };
      await model.firstCoat(paint, 0); await model.whole;
      expect(model.fine).toBeTrue();
      expect(model.lods.length).toBe(3);
      expect(model.index.has('shell')).toBeTrue();
      expect(model.names.length).toBeLessThanOrEqual(40);
      expect(model.parts.length).toBeLessThanOrEqual(64);
      expect(model.names).toContain('paint');
      for (const lod of model.lods) {
        expect(lod.solid.count).toBeGreaterThan(300);
        expect(lod.glass.count).toBeGreaterThan(0);
        expect(lod.wheels.length).toBe(id === 'sixpence' ? 7 : 5);
      }
      const other = model.twin(); other.paint({ ...paint, number: 17, primary: '#190917' }, 0);
      expect(other.livery).not.toBe(model.livery);
      await other.dry(); other.dispose();
      model.paint({ ...paint, plain: true }, 0); await model.dry(); model.dispose();
    }
    expect(line.asked).toEqual([]);
  } finally { unplug(); }
});

test('a hinge follows a turned panel, and folded beams and curved pipes meet at each bend', () => {
  const k = new BodyKit('pogo', 1);
  k.rotate([0, 3, 0], [0, Math.PI / 2, 0], () => k.aerial([1, 3, 0], .38));
  const h = k.hinges[0];
  expect(h.axis[2]).toBeCloseTo(-1); expect(h.pin[2]).toBeCloseTo(-1); expect(h.pin[0]).toBeCloseTo(0);
  expect(() => k.spring('pin', [0, 2, 0], {}, () => k.aerial([1, 3, 0], .4, 'primary', 'off'))).toThrow('beside');
  expect(checkShell('pogo', 1, draw(k => {
    k.rail('rubber', [0, .17, .25].map(z => [[-.12, 3.26, z], [.12, 3.26, z], [.12, 3.31 + z, z], [-.12, 3.31 + z, z]]));
    k.curve('primary', [[-.16, 3.25, -.24], [-.16, 3.8, -.24], [.16, 3.8, -.24], [.16, 3.25, -.24]], .041);
  })).triangles).toBeGreaterThan(1000);
});

test('pitch, passing cars, tricks and hard landings carry through to the replay', () => {
  const k = new BodyKit('sixpence', 0);
  let rpm = 0, pitch = 0, pass = 0, landings = 0, toots = 0;
  k.spring('motion', [0, 2, 0], { move(m) { ({ rpm, pitch, pass, landings, toots } = m); return 0; } }, () => {});
  const s = springs(k.hinges), car = vehicleState(), host = vehicleState();
  car.rpm = 3670; car.quat = [Math.sin(.3), 0, 0, Math.cos(.3)]; host.pos[0] = -3.1; host.vel[2] = -4;
  const m: Moment = { car, time: 0, dt: 1 / 60, events: [], push: [0, 0, 0], parked: false, inside: false, race: {} as Moment['race'], host };
  s.update(m); expect(rpm).toBe(3670); expect(pitch).toBeCloseTo(.6, 5); expect(pass).toBe(-1);
  host.pos[0] = 3.1; s.update(m); expect(pass).toBe(1);
  host.vel[2] = 0; m.events = [{ type: 'land', speed: 2.8 }, { type: 'land', speed: 3 }]; s.update(m);
  expect(pass).toBe(0); expect(landings).toBe(1);
  m.events = [{ type: 'trick', what: 'crab', size: 1, pos: car.pos }]; s.update(m); expect(toots).toBe(1);
  m.reel = { time: 6, duration: 7, sample() {}, events: [1, 3, 5].map(time => ({ time, event: { type: 'land' as const, speed: 4 } })) };
  s.update(m); expect(landings).toBe(3); expect(toots).toBe(0);
  m.reel.time = 4; s.update(m); expect(landings).toBe(2);
  s.reset(); m.events = []; m.reel = null; s.update(m); expect(landings).toBe(0);
});

test('a print goes round the folds of a sheet without a join, even over a sleeping gull', () => {
  const folded = draw(k => {
    gull(k, [.28, 3.3, 0], undefined, { sleep: true });
    const grid = [3.63, 3.42, 3.21].map(y => [-.46, -.19, 0, .24, .46].map((x, j): [number, number, number] => [x, y, .85 + (j % 2) * .084]));
    k.drape(grid, [.92, .42], 'primary', pen => pen.text('accent', 'BED'));
    k.box('torch', [.2, 3.3, 1.1], [.15, .12, .1]);
  });
  expect(checkShell('pogo', 0, folded).triangles).toBeGreaterThan(50);
  const k = new BodyKit('pogo', 1);
  expect(() => k.drape([[], []], [1, 1], 'primary', () => {})).toThrow('rectangular grid');
});

test('the quiet motor leaves the exhaust at home and four separate clinks can be heard together', () => {
  const body = { ...pickup, engine: 'hum' as const };
  const { nodes } = assemble('sixpence', 0, body);
  expect(nodes.some(n => ['motor', 'mouth', 'belt'].includes(n.name))).toBeFalse();
  expect(checkBody(body, 0)).toHaveLength(9);
  const c = vehicleState(), notes = [82, 126, 322, 429].map(hz => [[0, .21, hz, hz, .4, 'ring']] as const);
  for (const n of notes) { knock(c, n); knock(c, n); }
  expect(listen(vehicleState())).toBeUndefined();
  for (const n of notes) expect(listen(c)).toBe(n);
  expect(listen(c)).toBeUndefined();
});

test('a brush follows its own front wheel through the whole stroke and takes the little brush with it', () => {
  const k = new BodyKit('pogo', 0), car = vehicleState();
  for (const side of [-1, 1] as const) {
    k.spring('bar' + side, [side, 2, -1.6], { frontHub: side }, () => k.box('trim', [side, 2, -1.6], [.1, .1, .1]));
    k.spring('brush' + side, [side, 2.1, -1.6], { parent: 'bar' + side }, () => k.box('trim', [side, 2.1, -1.6], [.08, .08, .08]));
  }
  const s = springs(k.hinges), m: Moment = { car, time: 0, dt: 1 / 60, events: [], push: [0, 0, 0], parked: false, inside: false };
  for (const t of [-.36, 0, .39]) {
    car.wheels[0].travel = t; car.wheels[1].travel = .03 - t;
    s.update(m);
    expect(s.pose('spring_bar-1')!.at[1]).toBeCloseTo(2 + t - .39, 5);
    expect(s.pose('spring_brush-1')!.at[1]).toBeCloseTo(2.1 + t - .39, 5);
    expect(s.pose('spring_brush1')!.at[1]).toBeCloseTo(2.1 - t - .36, 5);
  }
});

test('a beacon turns at rest, on its roof and in reverse on the film. A sliding truck knows its right from its left', () => {
  const k = new BodyKit('sixpence', 0), car = vehicleState();
  let side = 0;
  k.spring('light', [0, 3, 0], { motor: Math.PI, move(m) { side = m.side; return 0; } }, () => k.box('trim', [0, 3, 0], [.1, .1, .1]));
  const s = springs(k.hinges, 'sixpence'), m: Moment = { car, time: .5, dt: 1 / 60, events: [], push: [0, 0, 0], parked: true, inside: false };
  const angle = () => s.pose('spring_light')!.q[0];
  s.update(m); expect(angle()).toBeCloseTo(Math.SQRT1_2);
  m.parked = false; car.vel = [3, 1, -4]; car.quat = [0, Math.SQRT1_2, 0, Math.SQRT1_2]; m.time = 1;
  s.update(m); expect(side).toBeCloseTo(4); expect(angle()).toBeCloseTo(1);
  car.quat = [0, 0, 1, 0]; m.time = .5;
  s.update(m); expect(side).toBeCloseTo(-3); expect(angle()).toBeCloseTo(Math.SQRT1_2);
});

test('an upright bottle rolls on its barrel even when the truck turns away', () => {
  const k = new BodyKit('stilts', 0), car = vehicleState();
  k.spring('milk', [0, 3, 0], { lose: 4, toss: [0, 0, -6], roll: .157, lay: Math.PI / 2 }, () => {});
  car.quat = [0, Math.SQRT1_2, 0, Math.SQRT1_2];
  const s = springs(k.hinges, 'stilts'), events: Moment['events'] = [{ type: 'impact', speed: 8, kind: -1, pos: car.pos, normal: car.vel }];
  const m: Moment = { car, time: 0, dt: 1 / 60, events, push: [0, 0, 0], parked: false, inside: false };
  s.update(m);
  const milk = s.pose('spring_milk')!;
  expect(milk.q[3]).toBeCloseTo(1);
  car.quat = [0, 0, 0, 1];
  for (const time of [1.3, 1.71, 2]) {
    s.update({ ...m, time, events: [] });
    const axis = rotate(milk.q, [0, 1, 0]);
    expect(axis[2]).toBeCloseTo(1); expect(milk.at[0]).toBeLessThan(-3); expect(milk.at[1]).toBeCloseTo(.157);
  }
});

test('a panel that drops only when the horn sounds must still miss the tyre', () => {
  const lift = (dy: number) => draw(k => {
    const pin: [number, number, number] = [1, 2.4, -1.8];
    k.spring('pin', pin, { hop: [0, dy, 0] }, () => k.box('trim', pin, [.1, .1, .1]));
  });
  expect(() => checkShell('pogo', 2, lift(.5))).not.toThrow();
  expect(() => checkShell('pogo', 2, lift(-.5))).toThrow('tyre');
});

test('the bench swings a loose end even when the first knock has to uncover it', () => {
  const end = draw(k => {
    k.spring('clip', [0, 3, 0], { lose: 4 }, () => {});
    k.spring('tail', [1.25, 2.47, 1.45], { show: 'clip', flutter: .2, limit: 1 }, () =>
      k.box('crepe', [1.25, 2.47, 2.13], [.1, .1, .1]));
  });
  expect(() => checkShell('pogo', 2, end)).toThrow('tyre');
});

test('a row of bottles lights up once on entry to a clean bend and remembers the speed', () => {
  const k = new BodyKit('stilts', 0), car = vehicleState();
  let age = 0, speed = 0;
  k.spring('shine', [0, 3, 0], { move: m => { age = m.bend; speed = m.bendSpeed; return 0; } }, () => {});
  const s = springs(k.hinges, 'stilts');
  const tick = (time: number) => s.update({ car, time, events: [], dt: 1 / 60, inside: false, push: [0, 0, 0], parked: false });
  car.speed = 10; tick(0);
  car.angVel[1] = -.4; car.airTime = .12; tick(.02);
  car.airTime = 0; car.wheels[2].slipLat = .46; tick(.04); expect(age).toBe(Infinity); expect(speed).toBe(0);
  car.wheels[2].slipLat = .1; tick(.06); expect(age).toBe(0); expect(speed).toBe(10);
  car.speed = 18; for (let i = 1; i <= 9; i++) tick(.06 + i / 10);
  expect(age).toBeCloseTo(.9); expect(speed).toBe(10);
  car.angVel[1] = 0; tick(.98); car.angVel[1] = -.3; tick(1);
  expect(age).toBe(0); expect(speed).toBe(18);
  tick(.16); expect(age).toBe(Infinity); expect(speed).toBe(0);
});

test('a bumper takes the hardest knock in a picture, including on a seek', () => {
  const k = new BodyKit('pogo', 0), car = vehicleState();
  let age = 0, speed = 0;
  k.spring('ring', [0, 2, 0], { move: m => { age = m.knock; speed = m.knockSpeed; return 0; } }, () => {});
  const s = springs(k.hinges);
  const hit = (speed: number) => ({ type: 'impact' as const, speed, kind: -1 as const, pos: car.pos, normal: car.vel });
  const m: Moment = { car, time: 1, events: [hit(11), hit(0), hit(4)], dt: 1 / 60, inside: false, push: [0, 0, 0], parked: false };
  s.update(m); expect(age).toBe(0); expect(speed).toBe(11);
  m.events = []; m.time = 1.3; s.update(m); expect(age).toBeCloseTo(.3);
  m.reel = { time: 4.2, duration: 6, sample() {}, events: [{ time: 2, event: hit(14) }, { time: 4, event: hit(3) }] };
  s.update(m); expect(age).toBeCloseTo(.2); expect(speed).toBe(3);
  m.reel.time = 2.4; s.update(m); expect(age).toBeCloseTo(.4); expect(speed).toBe(14);
  m.reel.time = 1; s.update(m); expect(age).toBe(Infinity); expect(speed).toBe(0);
});

test('a coloured bulb can face the crowd on either side without adding lamps to the nose', () => {
  const lamp = (finish: string) => draw(k => k.both(s => k.oval(finish, [s, 2.8, 0], [.03, .03, .03])));
  const { table } = assemble('stilts', 0, lamp('bulb_ffda83'));
  expect(table.bulb_ffda83.base[0]).toBe(1);
  expect(table.bulb_ffda83.base[1]).toBeCloseTo(.701, 2);
  expect(table.bulb_ffda83.base[2]).toBeCloseTo(.227, 2);
  expect(() => assemble('stilts', 0, lamp('bulb_badhex'))).toThrow('Unknown finish');
});

test('a bulb too small to see from the middle distance stays on its moving pin close up', async () => {
  const g = new Device(plugIn()), original = pickup.draw;
  const stub = spyOn(pickup, 'draw').mockImplementation(k => {
    original(k);
    k.spring('pearl', [.6, 2.82, -1], { flutter: .11 }, () => {
      if (!k.lod) k.oval('bulb_ffda83', [.6, 2.9, -1], [.04, .04, .04]);
    });
  });
  let model: CarModel | undefined;
  try {
    model = await CarModel.load(g, 'stilts');
    expect(model.materials[model.names.indexOf('bulb_ffda83') * 8 + 6]).toBe(KIND.dial);
    const part = model.index.get('spring_pearl');
    expect(part).toBeDefined();
    expect(model.parts[part!].at).toEqual([.6, 2.82, -1]);
  } finally { model?.dispose(); stub.mockRestore(); unplug(); }
});

test('red wool has a matt finish and shares the short fur on the card', async () => {
  const g = new Device(plugIn()), original = pickup.draw;
  const stub = spyOn(pickup, 'draw').mockImplementation(k => {
    original(k);
    k.both(s => k.oval(s < 0 ? 'wool' : 'fur', [s * .4, 3.2, 0], [.11, .11, .11]));
  });
  let model: CarModel | undefined;
  try {
    model = await CarModel.load(g, 'pogo');
    const at = (name: string) => model!.names.indexOf(name) * 8;
    expect(model.materials[at('wool')]).toBeCloseTo(.53, 3);
    expect(model.materials[at('wool') + 3]).toBeGreaterThan(.9);
    expect(model.materials[at('wool') + 7]).toBeGreaterThanOrEqual(0);
    expect(model.materials[at('wool') + 7]).toBe(model.materials[at('fur') + 7]);
    expect(tile('wool')).toBe(tile('fur'));
  } finally { model?.dispose(); stub.mockRestore(); unplug(); }
});

test('the two hands keep their own skin tones and the same white bandage', async () => {
  const g = new Device(plugIn());
  const look = { ...CAR_SPEC.pogo.works, primary: '#00ff00', number: 5, wrap: 'none' as const, body: helpinghand.id };
  let model: CarModel | undefined, guest: CarModel | undefined;
  try {
    model = await CarModel.load(g, 'pogo', false, { look });
    await model.firstCoat(look, 0);
    guest = model.twin(); guest.paint({ ...look, primary: '#0000ff', accent: '#00ffff' }, 0);
    expect(model.colors).not.toBe(guest.colors);
    expect(model.bumps).toBe(guest.bumps);
    for (const name of ['skin', 'crepe']) {
      const t = tile(name)!;
      expect([t.w, t.h]).toEqual([model.colors.width, model.colors.height]);
      expect([t.w, t.h]).toEqual([guest.colors.width, guest.colors.height]);
    }
    const skin = model.names.indexOf('skin') * 8, band = model.names.indexOf('crepe') * 8;
    expect(model.materials[skin + 7]).toBeGreaterThanOrEqual(0);
    expect(model.materials[band + 7]).toBeGreaterThanOrEqual(0);
    expect(model.materials[skin + 7]).not.toBe(model.materials[band + 7]);
    expect([...model.materials.slice(skin, skin + 3)]).toEqual([0, 1, 0]);
    model.paint({ ...look, primary: '#ffffff' }, 0);
    expect([...guest.materials.slice(skin, skin + 3)]).toEqual([0, 0, 1]);
    expect(guest.materials.slice(band, band + 8)).toEqual(model.materials.slice(band, band + 8));
    // Neither driver wears the skin of their hand.
    const sleeve = (m: CarModel) => [...m.crew[0].dyes.slice(4 * Panel.Sleeve, 4 * Panel.Sleeve + 3)];
    expect(sleeve(guest)).toEqual(sleeve(model));
    expect(sleeve(model)[1]).toBeGreaterThan(3 * sleeve(model)[0]);
  } finally { guest?.dispose(); model?.dispose(); unplug(); }
});

test('Helping Hand drums from the little finger and opens on a jump', () => {
  const s = springs(assemble('pogo', 2, helpinghand).hinges, 'pogo'), car = vehicleState();
  const m: Moment = { car, time: 0, dt: 1 / 120, events: [], push: [0, 0, 0], parked: false, inside: false };
  const taps = new Set<string>(), fingers = ['index', 'middle', 'ring', 'little'];
  const lift = (finger: string) => s.pose('spring_' + finger)!.q[0];
  function step() { m.time += m.dt; s.update(m); }
  for (let i = 0; i < 384; i++) {
    step();
    for (const finger of fingers) if (lift(finger) > .02) taps.add(finger);
  }
  expect([...taps]).toEqual(['little', 'ring', 'middle', 'index']);
  expect(fingers.every(f => Math.abs(lift(f)) < .001)).toBeTrue();
  m.parked = true;
  for (let i = 0; i < 12; i++) step();
  expect(lift('little')).toBeGreaterThan(.03);
  expect(lift('middle')).toBe(0);
  m.parked = false;
  car.speed = 10; car.airTime = .3;
  for (let i = 0; i < 25; i++) step();
  expect(fingers.every(f => lift(f) > .05)).toBeTrue();
  car.airTime = 0; car.wheels[0].travel = car.wheels[1].travel = TRAVEL.pogo.bump;
  for (let i = 0; i < 25; i++) step();
  expect(fingers.every(f => lift(f) < -.01)).toBeTrue();
});

test('the first knock uncovers a kiss and the second lets out the bandage, also on film', () => {
  const s = springs(assemble('pogo', 2, helpinghand).hinges, 'pogo'), car = vehicleState();
  const m: Moment = { car, time: 0, dt: 1 / 60, events: [], push: [0, 0, 0], parked: false, inside: false };
  m.reel = { time: 0, duration: 7, sample() {}, events: [1, 2, 2.03, 3].map(time => ({
    time, event: { type: 'impact', speed: time === 1 ? 8 : 10, kind: -1, pos: car.pos, normal: car.vel },
  })) };
  for (const t of [1.8, 2.6, 6.5, 2.2, 0]) {
    m.reel.time = t; s.update(m);
    expect(!!s.pose('spring_under_plaster')).toBe(t >= 2);
    expect(!!s.pose('spring_plaster')).toBe(t < 6);
    expect(!!s.pose('spring_unrolled')).toBe(t >= 3);
    expect(!!s.pose('spring_tuck')).toBe(t < 3);
  }
});

test('a smooth section shares the closing edge and keeps the cut ends flat', () => {
  const k = new BodyKit('stilts', 0);
  k.skin('trim', [0, 1, 2].map(z => [[1, 0, z], [0, 1, z], [-1, 0, z], [0, -1, z]]));
  const { position, normal, index } = k.finish()[0].parts[0];
  expect(position.length).toBe((3 + 2) * 4 * 3);
  expect(index.length).toBe((2 * 4 * 2 + 2 * 2) * 3);
  expect(Array.from(index.slice(18, 24))).toEqual([3, 0, 4, 3, 4, 7]);
  for (const [at, direction] of [[0, [1, 0, 0]], [7, [0, -1, 0]], [12, [0, 0, -1]], [16, [0, 0, 1]]] as const) {
    expect(Array.from(normal.slice(at * 3, at * 3 + 3), x => x || 0)).toEqual([...direction]);
  }
});

test('one eye can follow the front wheels even as the back points the other way', () => {
  for (const id of MONSTERS) {
    const k = new BodyKit(id, 1), car = vehicleState(), readings: number[] = [];
    k.spring('eye', [0, 3, 0], { move(m) { readings.push(m.front, m.rear); return 0; } }, () => {});
    const rig = springs(k.hinges, id);
    for (const side of [.5, -1, 1.1]) {
      car.wheels[0].steer = TRAVEL[id].lock * side;
      car.wheels[2].steer = -TRAVEL[id].rear * side;
      rig.update({ car, events: [], push: [0, 0, 0], parked: false, inside: false, time: 1, dt: 1 / 60 });
    }
    expect(readings).toEqual([.5, -.5, -1, 1, 1, -1]);
  }
});

test('the intricate shapes must still pack small', () => {
  for (const [id, bytes] of [['paws', 14000], ['numbernine', 20000], ['crocula', 20000], ['matador', 16000], ['helpinghand', 30000], ['other', 30000]] as const) {
    expect(() => checkBody({ ...pickup, id }, bytes + 1)).toThrow('Limit is ' + bytes);
  }
});

test('a coat can pick out the rims at every distance and leave the axles and the next pickup alone', () => {
  for (const lod of [0, 1, 2]) {
    const painted = assemble('stilts', lod, { ...pickup, rim: 'accent' }).nodes;
    const plain = assemble('stilts', lod, pickup).nodes;
    for (const p of painted.filter(p => p.name.startsWith('wheel_'))) {
      const before = plain.find(q => q.name === p.name)!;
      expect(p.parts.some(t => t.material === 'paint')).toBeTrue();
      expect(before.parts.some(t => t.material === 'paint')).toBeFalse();
    }
    expect(painted.find(p => p.name.startsWith('axle_'))).toEqual(plain.find(p => p.name.startsWith('axle_')));
  }
});

test('the nozzle sees the two readings from the tape. The walking beams never light a flame', () => {
  const k = new BodyKit('stilts', 1), car = vehicleState();
  k.spring('flame', [0, 2, 2], { exhaust: m => m.burn, hop: [0, 0, 3] }, () => {});
  k.spring('hot', [0, 2, 2], { exhaust: m => !m.burn && m.heat > .8 ? m.heat : 0 }, () => {});
  const s = springs(k.hinges, 'stilts'), beam = springs(k.hinges, 'sixpence');
  const m: Moment = { car, time: 0, dt: 1 / 60, events: [], push: [0, 0, 0], parked: false, inside: false };
  car.shed = [1, 0, 0, 0]; s.update(m); expect(s.pose('spring_flame')).toBeNull();
  car.shed = [.5, 2, .75, .5]; m.time += m.dt; s.update(m); beam.update(m);
  expect(s.pose('spring_flame')?.at[2]).toBe(4.25); expect(s.pose('spring_hot')).toBeNull();
  expect(beam.pose('spring_flame')).toBeNull();
  car.shed = [.01, 4, 0, .99]; m.time += m.dt; s.update(m);
  expect(s.pose('spring_flame')).toBeNull(); expect(s.pose('spring_hot')).toBeTruthy();
  const smoke = draw(k => k.spring('smoke', [0, 2.99, 2], { exhaust: m => m.burn }, () => k.box('trim', [0, 2.99, k.tail + 3], [.17, .22, .46])));
  expect(() => checkShell('stilts', 0, smoke)).toThrow('needs a jet');
  expect(() => checkShell('stilts', 0, { ...smoke, jet: true })).not.toThrow();
  expect(() => checkShell('pogo', 0, { ...smoke, jet: true })).toThrow('needs Stilts');
});

test('a tooth breaks away from the moving jaw, then starts at its pin after a rewind', () => {
  const k = new BodyKit('pogo', 0), car = vehicleState();
  k.spring('jaw', [0, 3, 1], { throttle: .3, hz: 4 }, () => {});
  k.spring('tooth', [0, 3, -1], { parent: 'jaw', lose: 5, toss: [0, 2, -1] }, () => {});
  const s = springs(k.hinges), hit = { type: 'impact' as const, speed: 9, kind: -1 as const, pos: car.pos, normal: car.vel };
  const m: Moment = { car, time: 0, dt: 1 / 60, events: [], push: [0, 0, 0], parked: false, inside: false };
  car.throttle = 1;
  for (let i = 0; i < 60; i++) { m.time += m.dt; s.update(m); }
  const tooth = () => s.pose('spring_tooth')!, before = structuredClone(tooth());
  expect(before.at[1]).toBeGreaterThan(3.5);
  m.time += m.dt; m.events = [hit]; s.update(m);
  expect(tooth().at).toEqual(before.at);
  for (let i = 0; i < 4; i++) expect(tooth().q[i]).toBeCloseTo(before.q[i], 6);
  m.time += .4; m.events = []; s.update(m); expect(tooth().at[1]).not.toBe(before.at[1]);
  m.reel = { time: 0, duration: 2, sample() {}, events: [{ time: 0, event: hit }] };
  s.update(m);
  expect(tooth().at).toEqual([0, 3, -1]); expect(tooth().q[3]).toBe(1);
});

test('bristles in two colours share one layer and leave the plain pickup alone', async () => {
  const g = new Device(plugIn()), original = pickup.draw;
  let model: CarModel | undefined;
  try {
    model = await CarModel.load(g, 'pogo');
    expect(model.names.some(n => n.startsWith('bristle_'))).toBe(false);
    model.dispose(); model = undefined;
    const stub = spyOn(pickup, 'draw').mockImplementation(k => {
      original(k);
      k.bundle('#d89452', [0, k.roof, 0], [.06, k.roof + .24, 0], [0, 1, 0], .05, .08, 7, 4, true);
      k.nap('#762812', [1, 0, 0], m => k.box(m, [.26, k.roof, 0], [.3, .12, .26]));
    });
    try { model = await CarModel.load(g, 'pogo'); } finally { stub.mockRestore(); }
    const layer = (name: string) => model!.materials[model!.names.indexOf(name) * 8 + 7];
    const strand = layer('bristle_d89452');
    expect(strand).toBeGreaterThanOrEqual(0); expect(strand).toBeLessThan(8);
    expect(strand).toBe(layer('bristle_762812'));
    expect(strand).not.toBe(layer('rubber'));
  } finally { model?.dispose(); unplug(); }
});

test('the ninth texture fails the bench even if only used at a distance', () => {
  const tooMany = draw(k => {
    const names = k.lod ? ['wood', 'scales', 'fur', 'privet', 'torch'] : ['fabric', 'matt', 'rubber', 'bristle_631b13'];
    names.forEach((m, i) => k.box(m, [.16 * i, k.roof, k.cab], [.11, .12, .24]));
  });
  expect(() => checkBody(tooMany, 0)).toThrow('8 textures');
});

test('one inside-out piece cannot hide in a bigger piece of the same enamel', () => {
  const wrong = draw(k => {
    k.box('trim', [0, 3.38, -.22], [.7, .12, .16]);
    k.rail('trim', [.11, .26].map(z => [[-.06, 3.31, z], [-.06, 3.36, z], [.06, 3.36, z], [.06, 3.31, z]]));
  });
  expect(() => checkShell('pogo', 2, wrong)).toThrow('Inside out');
});

test('the garage Matador stands on the old centres, with a removable tyre on each wheel', async () => {
  const body = await readBody('matador');
  for (const lod of [0, 1, 2]) {
    const fit = checkShell('moonster', lod, body), { nodes } = assemble('moonster', lod);
    expect(fit.parts).toBeLessThanOrEqual(128);
    for (const [index, end] of ['FL', 'FR', 'RL', 'RR'].entries()) {
      const { translation, parts } = nodes.find(n => n.name === 'wheel_' + end)!;
      expect(translation[0]).toBeCloseTo(index % 2 ? 1.14 : -1.14, 6);
      expect(translation[1]).toBeCloseTo(.725, 6); expect(translation[2]).toBeCloseTo(index < 2 ? -1.5 : 1.5, 6);
      const rubber = parts.filter(p => p.material === 'tyre');
      expect(rubber).toHaveLength(1); expect(parts.length).toBeGreaterThan(1);
      let radius = 0, width = 0;
      const p = rubber[0].position;
      for (let i = 0; i < p.length; i += 3) {
        width = Math.max(width, Math.abs(p[i])); radius = Math.max(radius, Math.hypot(p[i + 1], p[i + 2]));
      }
      expect(Math.abs(radius - .725)).toBeLessThan(.03); expect(Math.abs(width - .3)).toBeLessThan(.04);
    }
  }
  const other = await readBody('fullfat');
  expect(() => assemble('moonster', 0, other)).toThrow('Only Matador');
  for (const lod of [0, 1, 2]) expect(checkShell('moonster', lod, pickup).parts).toBeLessThanOrEqual(128);
});
