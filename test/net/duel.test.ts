/** Two whole races between two players over a real line: everything the game does in a race of two but the picture. Runs in real time. */
import { afterAll, afterEach, beforeAll, expect, test } from 'bun:test';
import type { CarId, SimEvent, StageSpec, VehicleState } from '../../src/contracts.ts';
import { Duel } from '../../src/game/duel.ts';
import { copyCar, interpolateCar, vehicleState } from '../../src/game/pose.ts';
import { STEP } from '../../src/game/rules.ts';
import { createBot } from '../../src/sim/index.ts';
import { serve } from '../../tools/lan.ts';
import { slowLine } from '../../tools/slow.ts';
import { fixture, gas } from '../sim/fixture.ts';

const LENGTH = 330, LEAD = 1200;
Object.assign(globalThis, { window: globalThis });

/** one computer: its own clock, its own world, a bot at the wheel, and the few lines of the game that belong to a race of two */
class Player {
  readonly duel: Duel; readonly events: SimEvent[] = []; readonly heard: SimEvent[] = []; readonly log = { starts: 0, offs: 0, far: 0, sum: 0, seen: 0, unseen: 0, back: 0 };
  readonly world = fixture(0, undefined, s => 0.006 * Math.sin(s / 45), LENGTH);
  car; bot; before = vehicleState(); shown = vehicleState(); ticks = 0; running = false; late = 0; startedAt = 0; time: number | null = null; other!: Player;
  constructor(port: number, readonly id: CarId, readonly skill: number, readonly ahead: number) {
    this.car = this.world.vehicle(id); this.bot = createBot(this.world.stage, skill, id);
    this.duel = new Duel([], `ws://127.0.0.1:${port}/table`, { start: spec => this.load(spec), off: () => { this.log.offs++; }, changed: () => {} }, () => this.now());
  }
  /** no two computers agree about the time */
  now() { return performance.now() + this.ahead; }
  join(number: number) { this.duel.join({ car: this.id, livery: { primary: '#ffffff', secondary: '#101010', accent: '#ff0000', number, wrap: 'none' }, metal: 0, tyres: 'gravel', horn: 'own' }); }
  load(_: StageSpec) {
    this.log.starts++; this.running = false; this.ticks = 0; this.time = null; this.startedAt = 0; this.events.length = this.heard.length = 0;
    this.car = this.world.vehicle(this.id); this.car.place(0, this.duel.lane); this.duel.jump(); this.bot = createBot(this.world.stage, this.skill, this.id);
    setTimeout(() => this.duel.loaded(LENGTH), 60 + 200 * this.skill);
  }
  frame(stamp: number) {
    const { duel, car } = this; if (!duel.racing || !duel.called) return;
    const until = duel.until(stamp); if (!this.running && until <= 0) { this.running = true; this.startedAt = stamp - this.ahead + until * 1000; }
    if (this.running) { const late = -until - this.ticks * STEP; if (late > 0.1) this.ticks += Math.floor((late - 0.1) / STEP) + 1; this.late = Math.max(0, -until - this.ticks * STEP); }
    duel.update(stamp - STEP * 1000, () => 0); car.meet(duel.body(this.late - STEP), duel.theirCar, duel.lag);
    const fresh: SimEvent[] = [];
    for (; this.running && this.late >= STEP; this.late -= STEP) {
      copyCar(this.before, car.state); car.step(STEP, this.time === null ? this.bot.control(car.state, STEP) : gas(0, 0, car.state.speed > 0.8 ? 1 : 0), fresh); this.ticks++;
      if (this.time === null && car.state.s >= LENGTH) { this.time = this.ticks * STEP; duel.done(this.time); }
    }
    for (const e of fresh) duel.event(e); this.events.push(...fresh); this.heard.push(...duel.rival.events);
    if (this.running) duel.pass(car.state.s, this.ticks * STEP);
    duel.send(car.state, stamp - this.late * 1000, 0);
    interpolateCar(this.shown, this.before, car.state, this.late / STEP);
  }
  /** how far from the truth we see the other car */
  compare() {
    if (!this.running || !this.other.running || this.ticks < 30) return;
    if (!this.duel.shown) { this.log.unseen++; return; } if (this.log.unseen && !this.log.back) this.log.back = this.ticks;
    if (this.duel.rival.age > 100 || this.duel.rival.jumped) return;
    const a = this.duel.rival.car.pos, b = (this.other.shown as VehicleState).pos, off = Math.hypot(a[0] - b[0], a[2] - b[2]); this.log.seen++; this.log.sum += off; this.log.far = Math.max(this.log.far, off);
  }
}

let running = true, close = () => {}; const players: Player[] = [];
beforeAll(() => { void (async () => { while (running) { const at = performance.now(); for (const p of players) p.frame(at + p.ahead); for (const p of players) p.compare(); await Bun.sleep(14); } })(); });
afterEach(() => { for (const p of players) p.duel.leave(); players.length = 0; close(); });
afterAll(() => { running = false; });
const until = async (what: () => unknown, seconds = 5) => { const end = performance.now() + seconds * 1000; while (!what() && performance.now() < end) await Bun.sleep(5); expect(!!what()).toBe(true); };
const knocks = (events: SimEvent[]) => events.filter(e => e.type === 'impact').length;

// a knock changes a car's speed at once, and the other one hears of it a moment later: that is where the worst places come from
for (const [name, delay, jitter, mean, worst] of [['a good line', 0, 0, 0.06, 0.8], ['30 ms and a jitter between the two', 11, 8, 0.15, 1.3]] as const) test(`two players race over ${name}`, async () => {
  const table = serve({ port: 0, dir: 'test', hostname: '127.0.0.1', lead: LEAD }); close = () => { table.stop(); for (const line of lines) line.stop(); };
  const lines = [await slowLine({ to: table.server.port!, delay, jitter }), await slowLine({ to: table.server.port!, delay, jitter })];
  const a = new Player(lines[0].port, 'vesper', 0.9, 0), b = new Player(lines[1].port, 'tarn', 0.7, 7_654_321); a.other = b; b.other = a; players.push(a, b);
  a.join(1); await until(() => a.duel.view().line === 'on'); b.join(2); await until(() => a.duel.view().other && b.duel.view().other); await Bun.sleep(400); // the clocks
  // the first race: from the lights to the finish, with a knock and a broken line
  a.duel.ready(true); await until(() => b.duel.view().other!.ready); b.duel.ready(true); await until(() => a.running && b.running);
  expect(a.duel.lane).toBe(-b.duel.lane); expect(Math.abs(a.startedAt - b.startedAt)).toBeLessThan(delay ? 9 : 4); expect(a.log.starts + b.log.starts).toBe(2);
  await until(() => knocks(a.events) && knocks(b.events), 8); await until(() => knocks(a.heard) && knocks(b.heard)); // two bots want the same line
  await until(() => a.ticks > 480); expect(a.log.unseen + b.log.unseen).toBe(0); for (const p of [a, b]) { expect(p.log.sum / p.log.seen).toBeLessThan(mean); expect(p.log.far).toBeLessThan(worst); }
  console.log(`${name}: green lights ${Math.abs(a.startedAt - b.startedAt).toFixed(2)} ms apart, the other car ${[a, b].map(p => `${(p.log.sum / p.log.seen * 100).toFixed(1)} cm (worst ${(p.log.far * 100).toFixed(0)})`).join(' and ')} out of place, ${knocks(a.events)} and ${knocks(b.events)} knocks`);
  lines[1].cut(); await until(() => a.duel.view().other!.here === false && b.duel.view().line === 'calling'); await until(() => a.log.unseen && b.log.unseen); const was = b.ticks; await Bun.sleep(300); expect(b.ticks).toBeGreaterThan(was); // each drives on alone
  lines[1].mend(); await until(() => a.log.back && b.log.back); expect(a.duel.view().other!.here).toBe(true); expect(a.duel.racing).toBe(b.duel.racing);
  await until(() => a.time !== null && b.time !== null, 30); await until(() => a.duel.view().won && b.duel.view().won);
  const [va, vb] = [a.duel.view(), b.duel.view()]; expect(va.won).toBe(a.time! < b.time! ? 'me' : 'other'); expect(vb.won).toBe(va.won === 'me' ? 'other' : 'me'); expect(vb.other!.time).toBe(a.time); expect(va.me!.wins + va.other!.wins).toBe(1);
  // again, and this time the second one gives up: the first is not left waiting
  a.duel.ready(true); b.duel.ready(true); await until(() => a.log.starts === 2 && b.log.starts === 2); expect(a.duel.rival.seen).toBe(false); await until(() => a.running && b.running && a.ticks > 60);
  expect(a.car.state.s).toBeLessThan(20); expect(a.duel.shown).toBe(true); b.duel.out(); b.running = false; await until(() => !a.duel.shown); expect(a.duel.racing).toBeGreaterThan(0); expect(b.duel.view().phase).toBe('race');
  a.duel.done(99); a.time = 99; await until(() => a.duel.view().won === 'me' && b.duel.view().won === 'other'); expect(a.log.offs + b.log.offs).toBe(0);
  for (const p of [a, b]) p.duel.leave(); await until(() => !table.host.table.seats[0] && !table.host.table.seats[1]);
}, 60_000);

test('the computer with the table starts it again in the middle of a race: both still get home, and can race again', async () => {
  let table = serve({ port: 0, dir: 'test', hostname: '127.0.0.1', lead: 300 }); close = () => table.stop(); const port = table.server.port!;
  const a = new Player(port, 'dorata', 0.9, 0), b = new Player(port, 'dorata', 0.8, -5000); a.other = b; b.other = a; players.push(a, b);
  a.join(1); await until(() => a.duel.view().line === 'on'); b.join(1); await until(() => a.duel.view().other && b.duel.view().other);
  expect(a.duel.theirs!.livery.primary).toBe('#101010'); // two cars alike: the other one is painted the other way round
  a.duel.ready(true); b.duel.ready(true); await until(() => a.running && b.running && a.ticks > 60);
  table.stop(); await Bun.sleep(200); table = serve({ port, dir: 'test', hostname: '127.0.0.1', lead: 300 });
  await until(() => a.duel.view().line === 'on' && b.duel.view().line === 'on' && a.duel.view().other && b.duel.view().other); expect(a.duel.shown).toBe(false); const was = a.ticks; await Bun.sleep(200); expect(a.ticks).toBeGreaterThan(was); expect(a.log.offs + b.log.offs).toBe(0);
  a.time = 20; a.duel.done(20); b.time = 21; b.duel.done(21); expect(a.duel.view().me!.time).toBe(20); expect(a.duel.view().won).toBeNull();
  a.duel.ready(true); b.duel.ready(true); await until(() => a.log.starts === 2 && b.log.starts === 2); await until(() => a.running && b.running && a.duel.shown && b.duel.shown); expect(a.duel.racing).toBe(1);
}, 30_000);

test('a line that breaks while loading: the start is the same moment for both, however long the page has been open', async () => {
  const table = serve({ port: 0, dir: 'test', hostname: '127.0.0.1', lead: LEAD }), line = await slowLine({ to: table.server.port!, delay: 4, jitter: 4 }); close = () => { table.stop(); line.stop(); };
  const a = new Player(table.server.port!, 'vesper', 0.9, 0), b = new Player(line.port, 'tarn', 0.2, 300_000), apart: number[] = []; a.other = b; b.other = a; players.push(a, b);
  a.join(1); await until(() => a.duel.view().line === 'on'); b.join(2); await until(() => a.duel.view().other && b.duel.view().other); await Bun.sleep(300);
  // the second one has the stage and loses the line; the first one has it a moment later; then the second one is back
  let first = () => {}; a.load = () => { a.log.starts++; a.ticks = 0; first = () => a.duel.loaded(LENGTH); };
  a.duel.ready(true); b.duel.ready(true); await until(() => table.host.table.seats[1]!.loaded); line.cut(); await until(() => b.duel.view().line === 'calling'); first(); line.mend();
  await until(() => a.duel.called && b.duel.called, 3); for (let i = 0; i < 300 && a.duel.until() > -0.5; i++) { apart.push(Math.abs(a.duel.until() - b.duel.until())); await Bun.sleep(8); }
  expect(apart.length).toBeGreaterThan(20); expect(Math.max(...apart)).toBeLessThan(0.02); expect(b.log.offs).toBe(0);
}, 20_000);

test('giving up is final, also when the table says something before it has heard of it', async () => {
  const table = serve({ port: 0, dir: 'test', hostname: '127.0.0.1', lead: LEAD }), line = await slowLine({ to: table.server.port!, delay: 40 }); close = () => { table.stop(); line.stop(); };
  const a = new Player(table.server.port!, 'vesper', 0.9, 0), b = new Player(line.port, 'tarn', 0.2, 0); players.push(a, b); b.load = a.load = () => {}; let starts = 0; b.load = () => { starts++; };
  a.join(1); await until(() => a.duel.view().line === 'on'); b.join(2); await until(() => a.duel.view().other && b.duel.view().other); a.duel.ready(true); b.duel.ready(true); await until(() => starts === 1);
  a.duel.loaded(LENGTH); b.duel.out(); await Bun.sleep(250); expect(starts).toBe(1); expect(b.log.offs).toBe(0); expect(a.log.offs).toBe(1);
  a.duel.ready(true); b.duel.ready(true); await until(() => starts === 2); // the next race is a new one
}, 10_000);
