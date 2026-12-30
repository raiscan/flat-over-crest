import { expect, test } from 'bun:test';
import { BIKES, CAR_SPEC, Hit, Surface, type SimEvent, type SurfaceId } from '../../src/contracts';
import { FRAME, type Bike } from '../../src/shared/bikes';
import { LEVELS } from '../../src/shared/help';
import { createBot } from '../../src/sim';
import type { Drive } from '../../src/sim/induction';
import { tuningFor } from '../../src/sim/tuning';
import { dt, fixture, gas, run, winding } from './fixture';

const tricks = (events: SimEvent[]) => events.flatMap(e => e.type === 'trick' ? [e.what] : []);
const ramp = (s: number) => Math.max(0, Math.min((s - 18) * .23, (37 - s) * 1.61 / 12));

for (const id of Object.keys(FRAME) as Bike[]) {
  test(id + ' leans into a loose left, then dives on the brakes', () => {
    const v = fixture().vehicle(id), c = v.state;
    v.setAids(LEVELS.strong); v.place(0, 0, true, 16);
    run(v, 72, gas(.48, -1)); // the big ones take their time
    expect(c.quat[2]).toBeGreaterThan(.15); expect(c.wheels[2].slipLat).toBeGreaterThan(.35);
    expect(c.wheels[1].px).toBe(c.wheels[0].px); expect(c.wheels[3].pz).toBe(c.wheels[2].pz);
    run(v, 60, gas(.48)); run(v, 24, id === 'secondwind' ? gas(0, 0, 0, 1) : gas(0, 0, 1));
    expect(c.wheels[0].travel - c.wheels[2].travel).toBeGreaterThan(id === 'longweekend' || id === 'kettle' || id === 'carousel' /* hardly any brake in front, or none */ ? .01 : .035);
  });
  test(id + ' keeps the back tyre loaded when riding away up a steep hill', () => {
    const v = fixture(Surface.Tarmac, s => (id === 'kettle' /* one gear */ ? .16 : .31) * s).vehicle(id);
    v.setAids(LEVELS.off); v.place(10, 0, false, 6);
    if (id === 'secondwind') for (let i = 0; i < 220; i++) v.step(dt, i % 72 < 36 ? gas(0, 0, 1) : gas(), []);
    else run(v, 220, gas());
    expect(v.state.s).toBeGreaterThan(36); expect(v.state.speed).toBeGreaterThan(8);
  });
  test(id + ' comes off at a tree and rides away again on the road before a second and a half', () => {
    const f = fixture(Surface.Tarmac), events: SimEvent[] = [];
    f.stage.colliders.circles = Float32Array.of(2, -30, .6, 3, Hit.Tree);
    const v = f.vehicle(id), c = v.state;
    v.setAids(LEVELS.off /* with help it would steer round it */); v.place(0, 2, true, 22);
    const coast = gas(id === 'secondwind' ? 0 : 1);
    for (let i = 0; i < 100 && !c.shed![1]; i++) v.step(dt, coast, events);
    expect(tricks(events)).toEqual(['fall']);
    run(v, 30, coast, events);
    expect(Math.abs(c.quat[2])).toBeGreaterThan(.5);
    for (let i = 0; i < 59; i++) {
      const last = c.shed![1]; v.step(dt, coast, events);
      expect(c.shed![1] - last).toBeWithin(0, .02);
    }
    expect(tricks(events)).toEqual(['fall', 'mount']);
    expect(Math.abs(c.d)).toBeLessThan(.1); expect(c.speed).toBeGreaterThan(4);
    expect(c.quat[3]).toBeGreaterThan(.98); expect(c.shed![1]).toBe(1);
  });
}

/** degrees, to the left */
const leaning = (q: readonly number[]) => Math.asin(2 * (q[0]! * q[1]! + q[3]! * q[2]!)) * 180 / Math.PI;
/** the stick all the way to the left at a steady speed on level tarmac, picture by picture */
function tipIn(id: Bike, kmh: number, level: keyof typeof LEVELS = 'off') {
  const v = fixture(Surface.Tarmac).vehicle(id), c = v.state, hold = (steer: number) => gas(Math.min(1, Math.max(0, .15 + (kmh / 3.6 - c.speed) * .4)), steer); v.setAids(LEVELS[level]); v.place(0, 0, true, kmh / 3.6); for (let i = 0; i < 60; i++) v.step(dt, hold(0), []);
  const lean: number[] = [], turn: number[] = [], bars: number[] = []; for (let i = 0; i < 180; i++) { v.step(dt, hold(-1), []); lean.push(leaning(c.quat)); turn.push(c.angVel[1]); bars.push(c.wheels[0].steer); }
  const end = lean.at(-1)!, when = (list: number[], share: number) => list.findIndex(x => x >= share * list.at(-1)!) / 60; return { lean, turn, bars, end, when, rate: Math.max(...lean.map((x, i) => i ? (x - lean[i - 1]!) * 60 : 0)) };
}
const LEANERS = Object.keys(FRAME) as Bike[];

test('a heavy bike tips in more slowly than a light one, and all of them more slowly the faster they go', () => {
  const slow = Object.fromEntries(LEANERS.map(id => [id, tipIn(id, 50).rate])) as Record<Bike, number>, fast = Object.fromEntries(LEANERS.map(id => [id, tipIn(id, 90).rate])) as Record<Bike, number>;
  const order: Bike[] = ['teaspoon', 'conker', 'billycan', 'carryon', 'fullenglish', 'longweekend']; for (let i = 1; i < order.length; i++) expect(slow[order[i]!], order[i]).toBeLessThan(slow[order[i - 1]!] * .93);
  for (const [id, least, most] of [['teaspoon', 85, 115], ['mousetrap', 80, 110], ['conker', 70, 90], ['toaster', 70, 95], ['puddle', 70, 85], ['margherita', 90, 120], ['boilwash', 70, 90], ['carousel', 85, 100], ['tabby', 58, 70], ['tembo', 46, 57], ['billycan', 55, 75], ['elbows', 55, 75], ['lighthouse', 42, 58], ['organetto', 40, 58], ['carryon', 40, 56], ['fullenglish', 32, 46], ['settee', 30, 41], ['kettle', 30, 42], ['longweekend', 19, 31]] as const) { expect(slow[id], id).toBeWithin(least, most); expect(fast[id], id).toBeLessThan(slow[id] * .98); }
});

test('the bars go against the bend for a moment, then the bike leans, and only then does it turn; it settles without swinging past', () => {
  for (const id of LEANERS) for (const kmh of [50, 90]) for (const level of ['off', 'strong'] as const) {
    const { lean, turn, bars, end, when } = tipIn(id, kmh, level), name = `${id} at ${kmh}, ${level}`;
    expect(Math.min(...bars.slice(0, 12)), name).toBeLessThan(-.0005); expect(when(turn, .5), name).toBeGreaterThan(when(lean, .5) - (id === 'carousel' ? .02 : 0)); /* its tail comes round while it leans */ expect(when(lean, .1), name).toBeGreaterThan(.05);
    expect(Math.max(...lean) - end, name).toBeLessThan(id === 'margherita' /* small wheels, and a bit nervous */ ? 1.6 : .6); if (id !== 'margherita') for (let i = 1; i < lean.length; i++) expect(lean[i]! - lean[i - 1]!, name).toBeGreaterThan(-.05);
  }
});

test('a short tap is a small correction, and with the stick let go the bike comes upright by itself', () => {
  for (const id of LEANERS) { const v = fixture(Surface.Tarmac).vehicle(id), c = v.state; v.place(0, 0, true, 20); run(v, 30, gas(.3)); let most = 0; for (let i = 0; i < 150; i++) { v.step(dt, gas(.3, i < 9 ? -1 : 0), []); most = Math.max(most, leaning(c.quat)); } expect(most, id).toBeWithin(1, 16); expect(Math.abs(leaning(c.quat)), id).toBeLessThan(.5); }
});

test('it leans the same at thirty, sixty and a hundred and forty-four pictures a second', () => {
  const at = (hz: number) => { const v = fixture(Surface.Tarmac).vehicle('lighthouse'); v.place(0, 0, true, 18); for (let i = 0; i < hz; i++) v.step(1 / hz, gas(.3, -.7), []); return [leaning(v.state.quat), v.state.d] as const; }, [lean, d] = at(60);
  for (const hz of [30, 144]) { const [l, e] = at(hz); expect(l).toBeCloseTo(lean, 1); expect(e).toBeCloseTo(d, 1); }
});

/** how far the nose points away from where it goes, degrees */
const sliding = (c: { quat: readonly number[]; vel: readonly number[]; speed: number }) => { const [x, y, z, w] = c.quat as [number, number, number, number], psi = Math.atan2(2 * (w * y + x * z), 1 - 2 * (x * x + y * y)); return Math.abs(Math.atan2(c.vel[0]! * Math.cos(psi) - c.vel[2]! * Math.sin(psi), c.speed)) * 180 / Math.PI; };
test('braked hard out of a slight lean it stays in line, and the handbrake still swings the tail round', () => {
  for (const id of LEANERS) {
    for (const surface of [Surface.Tarmac, Surface.Gravel]) { const v = fixture(surface).vehicle(id), events: SimEvent[] = []; let most = 0; v.setAids(LEVELS.off); v.place(0, 0, true, 33); run(v, 40, gas(.4, .25), events); for (let i = 0; i < 300 && v.state.speed > 4; i++) { v.step(dt, id === 'secondwind' ? gas(0, 0, 0, 1) : gas(0, 0, 1), events); most = Math.max(most, sliding(v.state)); } expect(most, id).toBeLessThan(6); expect(tricks(events), id).not.toContain('fall'); }
    if (id === 'secondwind') continue; // a brake lever here, no handbrake to lock the back wheel
    const v = fixture().vehicle(id), events: SimEvent[] = []; let most = 0; v.setAids(LEVELS.strong); v.place(0, 0, true, 15); run(v, 60, gas(.4, .7), events); for (let i = 0; i < 90; i++) { v.step(dt, i < 30 ? gas(0, .7, 0, 1) : gas(.6, i < 60 ? .7 : 0), events); most = Math.max(most, sliding(v.state)); } expect(most, id).toBeGreaterThan(15); expect(tricks(events), id).not.toContain('fall');
  }
});

test('with all the help and nothing but the gas every bike gets round hairpins and from one side to the other', () => {
  const hairpins = (s: number) => { const x = s % 160; return (s % 320 < 160 ? .1 : -.1) * Math.max(0, Math.min(1, (x - 60) / 9, (95 - x) / 9)); };
  for (const id of LEANERS) for (const [surface, road] of [[Surface.Tarmac, hairpins], [Surface.Gravel, winding], [Surface.Snow, winding]] as const) {
    const v = fixture(surface, undefined, road, 620).vehicle(id), events: SimEvent[] = []; v.setAids(LEVELS.full); let wide = 0; for (let i = 0; i < 60 * 90 && v.state.s < 615; i++) { v.step(dt, gas(), events); wide = Math.max(wide, Math.abs(v.state.d)); }
    expect(v.state.s, id).toBeGreaterThanOrEqual(615); expect(wide, id).toBeLessThan(3.4); expect(tricks(events), id).not.toContain('fall');
  }
});

test('one wheel, faster, for as long as the button is down, then a single thump', () => {
  const f = fixture(Surface.Tarmac), v = f.vehicle('puddle'), ordinary = f.vehicle('puddle'), events: SimEvent[] = [];
  for (const bike of [v, ordinary]) bike.place(0, 0, true, 14);
  run(v, 140, { ...gas(), aero: true }, events); run(ordinary, 140, gas());
  expect(v.state.s).toBeGreaterThan(ordinary.state.s + 5);
  expect(v.state.speed).toBeCloseTo(-v.state.vel[2], 1);
  expect(v.state.wheels.map(w => w.contact)).toEqual([false, false, true, true]);
  run(v, 55, gas(), events);
  expect(v.state.wheels.every(w => w.contact)).toBe(true);
  expect(tricks(events)).toEqual(['wheelie', 'thump']);
});

test('holding a wheelie through level bends keeps the driven tyre down and earns no jump bonus', () => {
  const f = fixture(Surface.Gravel, () => 0, winding, 460), v = f.vehicle('puddle'), events: SimEvent[] = [];
  v.setAids(LEVELS.strong);
  const bot = createBot(f.stage, .78, 'puddle');
  let airtime = 0, wide = 0;
  for (let frame = 0; frame < 2400 && v.state.s < 455; frame++) {
    const input = bot.control(v.state, dt);
    input.aero = true; v.step(dt, input, events);
    airtime = Math.max(airtime, v.state.airTime); wide = Math.max(wide, Math.abs(v.state.d));
  }
  expect(v.state.s).toBeGreaterThanOrEqual(455); expect(wide).toBeLessThan(3.4);
  expect(airtime).toBe(0); expect(tricks(events)).not.toContain('bravo');
});

test('over a crest the rider lets go and earns a push, the scooter loses a pizza', () => {
  const f = fixture(Surface.Gravel, ramp), v = f.vehicle('puddle'), events: SimEvent[] = [];
  v.setAids(LEVELS.strong); v.place(0, 0, true, 21);
  run(v, 80, gas(), events); expect(v.state.airTime).toBeGreaterThan(.1);
  run(v, 25, { ...gas(), aero: true }, events); expect(v.state.shed![3]).toBeGreaterThan(.8);
  run(v, 75, gas(), events);
  expect(tricks(events)).toEqual(['bravo']);
  const delivery = f.vehicle('margherita'); delivery.place(0, 0, true, 21);
  events.length = 0; run(delivery, 180, gas(), events);
  expect(tricks(events)).toEqual(['pizza']);
});

test('a held button opens the lid once and only real deliveries count, on arrival', () => {
  const f = fixture(), events: SimEvent[] = [], button = { ...gas(), aero: true };
  f.stage.props.push({ type: 'crowd', x: 9, y: 0, z: -20, s: 20, d: 9, yaw: 0, path: [9, 0, -20, 9, 0, 4] });
  const v = f.vehicle('margherita'); v.setHeld(true); run(v, 40, button, events); v.setHeld(false);
  run(v, 10, button, events); expect(tricks(events)).toEqual(['pizza']);
  expect(events.find(e => e.type === 'trick')?.pos).toEqual([9, .045, 0]);
  run(v, 160, button, events); expect(tricks(events)).toEqual(['pizza', 'delivered']);
});

test('eight quick taps are one trick kept, not eight in a row', () => {
  for (const [id, what] of [['puddle', 'wheelie'], ['margherita', 'pizza'], ['longweekend', 'notch'], ['fullenglish', 'sizzle'], ['boilwash', 'spin'], ['kettle', 'whistle']] as const) {
    const v = fixture().vehicle(id), events: SimEvent[] = [];
    for (let i = 0; i < 8; i++) { run(v, 2, { ...gas(.2), aero: true }, events); run(v, 2, gas(.2), events); }
    const during = tricks(events).filter(w => w === what).length; events.length = 0; run(v, 720, gas(.2), events);
    expect(during).toBe(1); expect(tricks(events).filter(w => w === what)).toHaveLength(1);
  }
});

test('the horn of a bike from the garage is only a horn: nothing pushes, and no step is any different', () => {
  for (const id of BIKES) {
    const ride = (aero: boolean) => { const v = fixture().vehicle(id), events: SimEvent[] = []; v.place(0, 0, true, 12); for (let i = 0; i < 240; i++) v.step(dt, { ...gas(.8, .1 * Math.sin(i / 40)), aero }, events); return [JSON.stringify(v.state), tricks(events)] as const; };
    expect(ride(true), id).toEqual(ride(false)); expect(ride(true)[1], id).toEqual([]);
  }
});

/** two-strokes, and the others: what the engine takes away with the throttle shut */
const TWO: readonly Bike[] = ['conker', 'mousetrap', 'margherita', 'teaspoon', 'boilwash', 'toaster'], FOUR: readonly Bike[] = ['billycan', 'lighthouse', 'elbows', 'carryon', 'organetto', 'longweekend', 'fullenglish', 'settee', 'tembo', 'tabby', 'carousel'];
test('the Toaster wags its tail when it is opened too early in a bend; it throws nobody who has any help, and without help only whoever holds it open for seconds', () => {
  const ride = (id: Bike, help: keyof typeof LEVELS, kmh: number, throttle: number, surface: SurfaceId = Surface.Gravel, stick = -.6, most = 600) => { const v = fixture(surface, undefined, undefined, 5000).vehicle(id), c = v.state, events: SimEvent[] = [], turns: number[] = []; v.setAids(LEVELS[help]); v.place(0, 0, true, kmh / 3.6); let i = 0; for (; i < most && !c.shed![1]; i++) { v.step(dt, gas(throttle, stick), events); if (i > 180) turns.push(sliding(c)); } return { falls: tricks(events).filter(t => t === 'fall').length, after: i * dt, swing: Math.max(...turns) - Math.min(...turns) }; };
  for (const surface of [Surface.Tarmac, Surface.Gravel, Surface.Snow]) for (const kmh of [40, 60, 100]) for (const stick of [-.5, -1]) {
    for (const help of ['light', 'medium', 'strong', 'full'] as const) expect(ride('toaster', help, kmh, 1, surface, stick).falls, `${help} ${kmh} ${stick}`).toBe(0);
    if (surface !== Surface.Snow) expect(ride('toaster', 'off', kmh, .5, surface, stick).falls).toBe(0); // on snow half the gas is a lot
    for (const throttle of [.5, 1]) { const wild = ride('toaster', 'off', kmh, throttle, surface, stick); if (wild.falls) expect(wild.after).toBeGreaterThan(2.3); }
  }
  expect(ride('toaster', 'off', 60, 1).falls).toBe(1); expect(ride('toaster', 'light', 60, 1).swing).toBeGreaterThan(ride('tabby', 'light', 60, 1).swing + 1);
});

test('off the throttle at eighty a two-stroke runs on, and a four-stroke holds back', () => {
  // m/s² over three seconds on level tarmac
  const slowing = (id: Bike) => { const v = fixture(Surface.Tarmac).vehicle(id), c = v.state; v.place(0, 0, true, 80 / 3.6); run(v, 24, gas(.3)); const from = c.speed; run(v, 180, gas(0)); return (from - c.speed) / 3; };
  const two = TWO.map(slowing), four = FOUR.map(slowing); expect(Math.max(...two)).toBeLessThan(1.15); expect(Math.min(...four)).toBeGreaterThan(Math.max(...two) + .5);
  for (const id of TWO) { const { engineBrake, torque } = tuningFor(id).drive; expect(engineBrake / Math.max(...torque), id).toBeWithin(.005, .035); } for (const id of FOUR) { const { engineBrake, torque } = tuningFor(id).drive; expect(engineBrake / Math.max(...torque), id).toBeGreaterThan(.18); }
});

test('between the Lighthouse and the Organetto stand three more, each a step stronger than the last', () => {
  const power = (id: Bike) => { const { torque, limit } = tuningFor(id).drive; let kw = 0; for (let rpm = 1000; rpm < limit; rpm += 50) { const i = Math.floor(rpm / 1000); kw = Math.max(kw, (torque[i]! + (torque[i + 1]! - torque[i]!) * (rpm / 1000 - i)) * rpm / 9549); } return kw / .7457; };
  const hp = (['lighthouse', 'carousel', 'tembo', 'tabby', 'organetto'] as const).map(power); expect(hp).toEqual([...hp].sort((a, b) => a - b));
  expect(hp[1]).toBeWithin(87, 93); expect(hp[2]).toBeWithin(97, 103); expect(hp[3]).toBeWithin(110, 116);
});

test('the Carousel is steered with its back wheel: braked into a bend on gravel its tail comes round further than that of the others, and nobody falls', () => {
  const tail = (id: Bike) => { const v = fixture().vehicle(id), events: SimEvent[] = []; let most = 0; v.setAids(LEVELS.off); v.place(0, 0, true, 55 / 3.6); for (let i = 0; i < 210; i++) { v.step(dt, i < 30 ? gas(.3, -.6) : i < 66 ? gas(0, -.8, 1) : gas(1, -.7), events); most = Math.max(most, sliding(v.state)); } expect(tricks(events), id).not.toContain('fall'); return most; };
  expect(tail('carousel')).toBeWithin(24, 38); for (const id of ['lighthouse', 'tembo', 'tabby'] as const) expect(tail(id), id).toBeLessThan(.6 * tail('carousel'));
});

test('the Carousel hangs its tail out as long as it is fed: the more gas the further and the tighter, less on tarmac and with help, and it comes back by itself', () => {
  const slide = (surface: SurfaceId, gasses: (t: number) => ReturnType<typeof gas>, help: 'off' | 'medium' = 'off', id: Bike = 'carousel') => {
    const v = fixture(surface, undefined, undefined, 1500).vehicle(id), c = v.state, events: SimEvent[] = []; v.setAids(LEVELS[help]); v.place(0, 0, true, 18); const angle: number[] = []; let turned = 0, last = 0, way = 0;
    for (let i = 1; i <= 300; i++) { v.step(dt, gasses(i * dt), events); const q = c.quat, psi = Math.atan2(2 * (q[3] * q[1] + q[0] * q[2]), 1 - 2 * (q[0] * q[0] + q[1] * q[1])), at = Math.atan2(-c.vel[0], -c.vel[2]); angle.push(Math.atan2(c.vel[0] * Math.cos(psi) - c.vel[2] * Math.sin(psi), Math.max(1, c.speed)) * 180 / Math.PI); if (i > 180) { turned += Math.atan2(Math.sin(at - last), Math.cos(at - last)); way += Math.hypot(c.vel[0], c.vel[2]) * dt; } last = at; }
    expect(events.some(e => e.type === 'trick' && e.what === 'fall')).toBe(false); return { angle, stays: Math.min(...angle.slice(180)), most: Math.max(...angle.slice(180)), end: Math.abs(angle.at(-1)!), radius: way / Math.abs(turned) };
  };
  const fed = (most: number) => (t: number) => gas(t < .8 ? .3 : most, -.8), full = slide(Surface.Gravel, fed(1)), half = slide(Surface.Gravel, fed(.5));
  expect(full.stays).toBeGreaterThan(25); expect(full.most).toBeLessThan(31); expect(half.most).toBeLessThan(full.stays - 4); expect(half.radius).toBeGreaterThan(full.radius);
  expect(slide(Surface.Sand, fed(1)).stays).toBeWithin(24, 34); expect(slide(Surface.Tarmac, fed(1)).most).toBeLessThan(15); expect(slide(Surface.Gravel, fed(1), 'medium').most).toBeLessThan(18); expect(slide(Surface.Gravel, fed(1), 'off', 'tabby').most).toBeLessThan(14);
  const dab = slide(Surface.Gravel, t => t < .6 ? gas(.3, -.8) : t < .85 ? gas(0, -.8, 1) : gas(1, -.8)); expect(dab.angle[59]!).toBeGreaterThan(24); expect(dab.stays).toBeGreaterThan(25);
  expect(slide(Surface.Gravel, t => gas(t < 2.6 ? 1 : .3, t < 2.6 ? -.8 : 0)).end).toBeLessThan(3); expect(slide(Surface.Gravel, t => gas(t < 2.6 ? 1 : 0, -.8)).end).toBeLessThan(15);
});

test('the Carousel has no brake in front and needs twice the way to stop on tarmac', () => {
  const stop = (id: Bike) => { const v = fixture(Surface.Tarmac).vehicle(id), c = v.state; v.setAids(LEVELS.strong); v.place(0, 0, true, 80 / 3.6); for (let i = 0; i < 900 && c.speed > .5; i++) v.step(dt, gas(0, 0, 1), []); expect(c.speed, id).toBeLessThan(.6); return c.s; };
  expect(tuningFor('carousel').drive.frontBias).toBe(0); expect(stop('carousel')).toBeWithin(1.8 * stop('tembo'), 3.2 * stop('tembo'));
});

test('the Mousetrap has a light front wheel at full gas on tarmac, but it is no brute, and its gearbox keeps it screaming', () => {
  const pull = (level: keyof typeof LEVELS) => {
    const v = fixture(Surface.Tarmac).vehicle('mousetrap'), events: SimEvent[] = [], c = v.state; v.setAids(LEVELS[level]); v.place(0, 0, true, 8); let light = 0, most = 0, low = Infinity;
    for (let i = 0; i < 300; i++) { v.step(dt, gas(1), events); if (c.wheels[0].load < 40) light++; most = Math.max(most, 2 * Math.asin(c.quat[0])); if (i > 30 && !c.shifting) low = Math.min(low, c.rpm); }
    expect(tricks(events)).toEqual([]); return [light, most, low] as const;
  };
  const [free, high, band] = pull('off'), [held, , helped] = pull('full'); expect(free).toBeGreaterThan(8); expect(high).toBeWithin(.02, .2); expect(held).toBeLessThan(free); expect(Math.min(band, helped)).toBeGreaterThan(8800);
  const { drive: d } = tuningFor('mousetrap'); expect(d.torque[7]!).toBeLessThan(.4 * Math.max(...d.torque)); expect(d.torque[9]!).toBeGreaterThan(.85 * Math.max(...d.torque)); // nothing, nothing, nothing, snap
});

test('the Conker keeps its rider where the others have long let go', () => {
  const crash = (id: Bike, speed: number) => {
    const f = fixture(Surface.Tarmac), events: SimEvent[] = []; f.stage.colliders.circles = Float32Array.of(0, -30, .6, 3, Hit.Tree);
    const v = f.vehicle(id); v.setAids(LEVELS.medium); v.place(0, 0, true, speed); run(v, 200, gas(.3), events); return tricks(events).includes('fall');
  };
  expect(crash('billycan', 14)).toBe(true); expect(crash('conker', 14)).toBe(false); expect(crash('conker', 25)).toBe(true);
});

test('out of a bend at full gas the rider of the Mousetrap leans on the front wheel, and with help it goes on steering', () => {
  const pull = (level: keyof typeof LEVELS) => {
    const v = fixture(Surface.Tarmac, s => -.12 * s).vehicle('mousetrap'), c = v.state; v.setAids(LEVELS[level]); v.place(0, 0, false, 11); let light = 0;
    for (let i = 0; i < 90; i++) { v.step(dt, gas(1, .45), []); if (c.wheels[0].load < 60) light++; } return light;
  };
  expect(pull('strong')).toBeLessThan(12); expect(pull('off')).toBeGreaterThan(pull('strong') + 3);
});

test('what the clay cards say about our motorbikes is what they do: power, top speed, and how much the engine holds back', async () => {
  const cards = await Bun.file(new URL('../../art/bikes/machines.json', import.meta.url)).json() as Record<string, { short: string; kerb: number; torque: [number, number][] }>;
  const ours = (Object.keys(FRAME) as Bike[]).filter(id => id !== 'puddle' && id !== 'margherita' && id !== 'secondwind'); expect(ours.length).toBeGreaterThan(7);
  for (const id of ours) {
    const card = cards[id]!, { drive: d, chassis } = tuningFor(id), step = (d as Drive).step ?? 1000, at = (rpm: number) => { const i = Math.floor(rpm / step); return d.torque[i]! + ((d.torque[i + 1] ?? d.torque[i]!) - d.torque[i]!) * (rpm / step - i); };
    let kw = 0; for (let rpm = step; rpm <= CAR_SPEC[id].limit; rpm += step / 20) kw = Math.max(kw, at(rpm) * rpm / 9549);
    const said = Math.max(...card.torque.map(([rpm, nm]) => rpm * nm / 9549)); expect(Math.abs(kw / said - 1), `${id}: ${kw} kW, card ${said}`).toBeLessThan(.05); expect(chassis.mass, id).toBe(card.kerb + 75);
    const f = fixture(Surface.Tarmac, undefined, undefined, 9000), v = f.vehicle(id), c = v.state; v.place(0); let top = 0; for (let t = 0; t < 75 && c.s < 8200; t += dt) { v.step(dt, gas(1), []); top = Math.max(top, c.speed * 3.6); }
    const written = Number(/(\d+) km\/h/.exec(card.short)![1]); expect(Math.abs(top / written - 1), `${id}: ${top} km/h, card ${written}`).toBeLessThan(.03);
    const back = d.engineBrake / Math.max(...d.torque); if (TWO.includes(id)) expect(back, id).toBeLessThanOrEqual(.03); else if (FOUR.includes(id)) expect(back, id).toBeGreaterThanOrEqual(.2);
  }
});
