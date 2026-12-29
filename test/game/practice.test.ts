import { expect, test } from 'bun:test';
import { Hit, type FlickReading, type HitKind, type SimEvent } from '../../src/contracts.ts';
import { Practice } from '../../src/game/practice.ts';
import { STEP } from '../../src/game/rules.ts';
import { LEVELS, testOf } from '../../src/shared/career.ts';
import { classOf, passMark } from '../../src/shared/privateer/events.ts';
import { printPaper } from '../../src/shared/privateer/paper.ts';
import { ARCH, LINE, LOOPS } from '../../src/shared/privateer/track.ts';
import { fixture } from '../sim/fixture.ts';

function visit(id?: string) {
  const p = new Practice(printPaper(3, 1, 5000)[2].motor, id ? testOf(id) : undefined), car = fixture().vehicle().state;
  let now = 0;
  const pass = (s: number, speed = 18, events: SimEvent[] = [], jump = 0, crossing = false, d = 0, pencil?: FlickReading) => {
    car.s = p.loop.base + s; car.d = d; car.pos[0] = p.loop.x + d; car.pos[2] = crossing ? LINE - .1 : LINE - s;
    p.step(now += STEP, crossing ? LINE + .1 : car.pos[2], car, speed, jump, events, 0, pencil);
  };
  const cross = () => pass(.1, 24, [], 0, true);
  const lap = (seconds: number) => {
    for (let i = 1; i < 8; i++) pass(p.loop.length * i / 8);
    now += seconds - 8 * STEP; cross();
  };
  return { p, pass, cross, lap };
}

test('all twenty have the examiner’s two marks on the right ground, timed tests at the same pace', () => {
  for (const t of LEVELS.flatMap(l => l.tests)) {
    const { p, cross, lap } = visit(t.id);
    expect(p.loop.name).toBe(t.road.place === 'fjell' ? 'Snow' : t.road.place === 'col' ? 'Tarmac' : 'Gravel');
    expect(p.mark).toBe(passMark(classOf(t.id), t)); expect(p.fine).toBe(passMark(classOf(t.id), t, true));
    if (t.goal === 'time') {
      expect(p.loop.length / p.target).toBeCloseTo(t.road.length / p.mark);
      cross(); lap(p.target + .1); expect(p.result).toBe('again');
      lap(p.target - .1); expect(p.result).toBe('pass');
      lap(p.target / 2); expect(p.result).toBe('fine');
    }
  }
});

test('a line needs a whole lap, the three clocks are separate and old set-ups stay as they were', () => {
  const { p, pass, cross, lap } = visit();
  pass(0); cross(); cross(); expect(p.laps).toHaveLength(0);
  pass(10, 14, [], 0, false, 23); lap(10); expect(p.laps).toHaveLength(0);
  p.motor.fit.springs = -1; p.motor.knobs = { bias: 1 };
  lap(81); const first = p.clock.last!;
  expect(first.time).toBeCloseTo(81, 4); expect(p.best(first)).toBe(true);
  p.motor.fit.springs = 1; p.motor.knobs.bias = -1; lap(82);
  expect(p.clock.last!.time).toBeCloseTo(82, 4); expect(first.setup.fit.springs).toBe(-1); expect(first.setup.knobs?.bias).toBe(1);
  for (const l of [LOOPS[1], LOOPS[2]]) {
    p.reset(l); expect(p.lap).toBe(0); expect(p.clock.last).toBeUndefined();
    cross(); lap(78); lap(71); lap(74); expect(p.clock.best?.time).toBeCloseTo(71, 4);
  }
  p.use(first.setup); expect(p.motor).toMatchObject({ fit: { springs: -1 }, knobs: { bias: 1 } });
  p.motor.fit.springs = 0; expect(first.setup.fit.springs).toBe(-1);
  p.reset(LOOPS[0]); expect(p.clock.best).toBe(first); expect(p.laps).toContain(first); expect(p.laps.filter(l => p.best(l))).toHaveLength(3);
  cross(); for (let i = 0; i < 20; i++) lap(83);
  expect(p.laps.length).toBe(9); lap(61); expect(p.laps).not.toContain(first); expect(p.laps.length).toBe(8);
});

test('only a real flick adds to the chalk marks, and the count is free to start again', () => {
  const { p, pass } = visit('i3');
  for (const result of ['', 'pass', 'fine'] as const) { pass(20, 17, [{ type: 'flick' }]); expect(p.result).toBe(result); expect(p.reason).toBe('count'); }
  p.reset(p.home); expect(p.value).toBe(0);
  p.reset(LOOPS[0]); pass(80, 17, [{ type: 'flick' }]); expect(p.value).toBe(0);
});

test('a flick or a knock on an abandoned lap stays behind at the line', () => {
  const f = visit('i3'), flick: SimEvent = { type: 'flick' };
  f.cross(); f.pass(40, 18, [flick]); expect(f.p.score).toBe(1);
  f.pass(65, 16, [], 0, false, 23); f.cross(); f.pass(40, 18, [flick]);
  expect(f.p.score).toBe(1); expect(f.p.result).toBe(''); expect(f.p.laps).toHaveLength(0);
  const b = visit('w2'); b.cross();
  b.pass(40, 18, [{ type: 'impact', speed: 4, kind: Hit.Tree, pos: [0,0,0], normal: [0,1,0] }]);
  expect(b.p.score).toBe(1); b.pass(70, 12, [], 0, false, 24); b.cross(); b.lap(78);
  expect(b.p.score).toBe(0); expect(b.p.result).toBe('fine');
});

test('after a flick counts the instructor still reports the latest miss', () => {
  const { p, pass, cross } = visit('i3'); cross(); pass(30, 15, [{ type: 'flick' }]);
  pass(36, 8, [], 0, false, 0, { serial: 1, reason: 'weak', speed: 12, angle: 0 });
  pass(42, 8, [], 0, false, 0, { serial: 2, reason: 'slow', speed: 8, angle: 0 });
  for (let i = 0; i < 120; i++) pass(47);
  expect(p.reason).toBe('count');
  for (let i = 0; i < 70; i++) pass(55);
  expect(p.reason).toBe('slow'); expect(p.speed).toBe(8); expect(p.score).toBe(1);
  pass(82, 16, [{ type: 'flick' }]);
  pass(94, 8, [], 0, false, 0, { serial: 3, reason: 'slow', speed: 8, angle: 0 });
  p.reset(p.home); for (let i = 0; i < 190; i++) pass(10);
  expect(p.reason).toBeNull(); expect(p.score).toBe(0);
});

test('a tap, a pole and one long scrape, a landing, a run through the trap and a stop between the flags', () => {
  const b = visit('w2'); b.cross();
  const knock = (speed: number, kind: HitKind = Hit.Tree) => b.pass(20, 18, [{ type: 'impact', speed, kind, pos: [0,0,0], normal: [0,1,0] }]);
  knock(2); knock(6, Hit.Pole); expect(b.p.value).toBe(0);
  knock(3); knock(4); expect(b.p.value).toBe(1);
  b.lap(80); expect(b.p.result).toBe('pass');
  const j = visit('i2'); j.pass(267, 31, [], j.p.mark); expect(j.p.result).toBe('pass');
  j.pass(271, 15, [], 3); expect(j.p.value).toBe(j.p.mark);
  const v = visit('w3'); v.pass(311, v.p.fine); expect(v.p.result).toBe('fine');
  const stop = visit('l2'); stop.cross();
  for (let i = 0; i < 80; i++) stop.pass(ARCH + 4, 0);
  expect(stop.p.hint).toContain('Too far'); expect(stop.p.result).toBe('');
  stop.pass(ARCH, 1);
  for (let i = 0; i < 49; i++) stop.pass(ARCH - 6, 0);
  expect(stop.p.result).toBe('fine');
});

test('the number on the verdict belongs to the run just finished, even as the next begins', () => {
  const bad = visit('w2'); bad.cross();
  const hit: SimEvent = { type: 'impact', speed: 4, kind: Hit.Tree, pos: [0,0,0], normal: [0,1,0] };
  for (let i = 0; i < 3; i++) { bad.pass(30, 12, [hit]); for (let j = 0; j < 100; j++) bad.pass(34); }
  bad.lap(73); expect(bad.p.result).toBe('again'); expect(bad.p.value).toBe(0); expect(bad.p.score).toBe(3);
  for (let i = 0; i < 621; i++) bad.pass(25);
  expect(bad.p.result).toBe(''); expect(bad.p.score).toBe(0);
  const run = visit('i1'); run.cross(); run.pass(177, run.p.fine); run.lap(68);
  expect(run.p.result).toBe('fine'); expect(run.p.score).toBe(run.p.fine);
});

test('a stop keeps its verdict until the driver comes round again or goes back to the pits', () => {
  const stop = visit('l2'); stop.cross();
  for (let i = 0; i < 700; i++) stop.pass(ARCH - 4, 0);
  expect(stop.p.result).toBe('fine'); expect(stop.p.value).toBeLessThan(1);
  stop.cross(); expect(stop.p.result).toBe('');
  for (let i = 0; i < 240; i++) stop.pass(80);
  stop.pass(ARCH + 55); expect(stop.p.result).toBe('');
  const before = stop.p.value; expect(before).toBeGreaterThan(2);
  for (let i = 0; i < 120; i++) stop.pass(ARCH - 70, 6);
  for (let i = 0; i < 50; i++) stop.pass(ARCH - 4, 0);
  expect(stop.p.result).toBe('fine'); expect(stop.p.value).toBeCloseTo(before + 1.4, 1);
  stop.p.reset(stop.p.home); expect(stop.p.result).toBe(''); expect(stop.p.value).toBe(0);
});
