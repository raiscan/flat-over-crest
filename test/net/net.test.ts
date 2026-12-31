import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { vehicleState } from '../../src/game/pose.ts';
import { Clock, Link } from '../../src/net/link.ts';
import { Rival } from '../../src/net/rival.ts';
import { LEAD, PATIENCE, realAt, TableHost, winner, type Entry, type Side, type Table, type ToGuest } from '../../src/net/table.ts';
import { proper } from '../../src/net/proper.ts';
import { readPose, Signal, writePose } from '../../src/net/wire.ts';
import { STAGES, otherWay } from '../../src/stage/stages.ts';
import { near } from '../../tools/home.ts';
import { serve } from '../../tools/lan.ts';
import { keep } from '../../tools/window.ts';

const entry: Entry = { car: 'vesper', livery: { primary: '#fff', secondary: '#000', accent: '#f00', number: 7, wrap: 'none' }, metal: 0, tyres: 'gravel', horn: 'own' };
function table() {
  let time = 1000; const heard: [Side, ToGuest][] = [], host = new TableHost(() => time, (side, m) => heard.push([side, m]));
  return { host, heard, pass(ms: number) { time += ms; host.tick(); }, get time() { return time; } };
}

describe('the table', () => {
  test('both computers must know the other way before they set off', () => {
    const { host } = table(), fresh = { ...entry, ways: true as const }, road = otherWay(STAGES[0]!);
    host.enter('a', fresh); host.enter('b', entry);
    host.hear(0, { t: 'stage', spec: road });
    const both = () => { host.hear(0, { t: 'ready', on: true }); host.hear(1, { t: 'ready', on: true }); };
    both(); expect(host.table.phase).toBe('lobby'); expect(host.table.race).toBe(0);
    host.hear(1, { t: 'entry', entry: fresh }); both();
    expect(host.table.phase).toBe('loading'); expect(host.table.stage).toEqual(road);
  });
  test('two sit down, a third does not, and both see each other', () => {
    const { host, heard } = table();
    expect(host.enter('a', entry)).toBe(0); expect(host.enter('b', { ...entry, car: 'dorata' })).toBe(1); expect(host.enter('c', entry)).toBe(-1);
    const last = heard.filter(([side, m]) => side === 0 && m.t === 'table').at(-1)![1] as { table: Table }; expect(last.table.seats[1]!.entry.car).toBe('dorata');
  });
  test('a race: both ready, both loaded, one clock, one winner', () => {
    const t = table(), { host } = t; host.enter('a', entry); host.enter('b', entry);
    host.hear(0, { t: 'ready', on: true }); host.hear(1, { t: 'ready', on: true }); expect(host.table.phase).toBe('lobby'); // no stage yet
    host.hear(0, { t: 'stage', spec: STAGES[0] }); expect(host.table.seats[1]!.ready).toBe(false); // a new stage asks the other one again
    host.hear(1, { t: 'ready', on: true }); expect(host.table.phase).toBe('loading'); expect(host.table.race).toBe(1);
    host.hear(0, { t: 'loaded', race: 1 }); host.hear(1, { t: 'loaded', race: 0 }); expect(host.table.phase).toBe('loading'); // an answer to an older race
    host.hear(1, { t: 'loaded', race: 1 }); expect(host.table.phase).toBe('race'); expect(host.table.go).toBe(t.time + LEAD);
    host.hear(1, { t: 'done', race: 1, time: 101.5 }); expect(winner(host.table)).toBeNull(); expect(host.table.phase).toBe('race');
    host.hear(0, { t: 'done', race: 1, time: 100.25 }); expect(host.table.phase).toBe('lobby'); expect(winner(host.table)).toBe(0); expect(host.table.wins).toEqual([1, 0]);
    host.hear(0, { t: 'ready', on: true }); host.hear(1, { t: 'ready', on: true }); expect(host.table.race).toBe(2); expect(host.table.seats[0]!.time).toBeNull(); // the same stage again
  });
  test('real cars for both or for nobody: whoever picks the stage decides, unless the other page is older than that', () => {
    const { host } = table(), like = (real?: boolean): Entry => ({ ...entry, real }), pick = (side: Side) => { host.hear(side, { t: 'stage', spec: STAGES[side]! }); return realAt(host.table); };
    host.enter('a', like(true)); expect(pick(0)).toBe(true); host.enter('b', like(false)); expect(realAt(host.table)).toBe(true); expect(pick(1)).toBe(false); expect(pick(0)).toBe(true);
    host.hear(0, { t: 'entry', entry: like(false) }); expect(realAt(host.table)).toBe(false); host.hear(0, { t: 'entry', entry: like(true) }); // changed their mind before the start
    host.hear(1, { t: 'entry', entry }); expect(realAt(host.table)).toBe(false); host.hear(1, { t: 'entry', entry: like(false) }); // a page that has never heard of it
    host.leave(0); expect(realAt(host.table)).toBe(false); host.hear(1, { t: 'entry', entry: like(true) }); expect(realAt(host.table)).toBe(true); // they have gone, and the stage is the other one's
    expect(realAt({ ...host.table, by: undefined } as unknown as Table)).toBe(false); // a table that was started before
    for (const [real, fine] of [[undefined, true], [true, true], [false, true], ['yes', false], [1, false]] as const) expect(proper({ t: 'entry', entry: { ...entry, real } })).toBe(fine);
    for (const [mate, fine] of [[undefined, true], ['gran', true], ['off', false], ['granny', false], [3, false]] as const) expect(proper({ t: 'entry', entry: { ...entry, mate } })).toBe(fine); // and who rides along
  });
  test('the two cars of a race are settled when it starts, whatever is picked or comes back later', () => {
    const { host } = table(), like = (car: Entry['car'], real: boolean): Entry => ({ ...entry, car, real }), cars = () => host.table.cars!.map(c => [c.car, c.real]);
    host.enter('a', like('vesper', false)); host.enter('b', like('tarn', false)); expect(host.table.cars).toBeNull(); host.hear(0, { t: 'stage', spec: STAGES[1] });
    const both = () => { host.hear(0, { t: 'ready', on: true }); host.hear(1, { t: 'ready', on: true }); }; both(); expect(host.table.phase).toBe('loading');
    host.lost(0); host.enter('a', like('piggyback', true)); host.hear(1, { t: 'entry', entry: like('royal', true) }); expect(host.table.seats[0]!.entry.car).toBe('piggyback');
    expect(cars()).toEqual([['vesper', false], ['tarn', false]]); expect(realAt(host.table, host.table.cars!)).toBe(false); expect(realAt(host.table)).toBe(true);
    host.hear(0, { t: 'out', race: 1 }); both(); expect(cars()).toEqual([['piggyback', true], ['royal', true]]);
  });
  test('giving up and lost lines never leave anybody waiting', () => {
    const t = table(), { host } = t, both = () => { host.enter('a', entry); host.enter('b', entry); host.hear(0, { t: 'stage', spec: STAGES[1] }); host.hear(0, { t: 'ready', on: true }); host.hear(1, { t: 'ready', on: true }); };
    both(); host.hear(1, { t: 'out', race: 1 }); expect(host.table.phase).toBe('lobby'); // while loading: back for both
    both(); for (const side of [0, 1] as const) host.hear(side, { t: 'loaded', race: 2 });
    host.lost(1); expect(host.table.phase).toBe('race'); expect(host.enter('b', entry)).toBe(1); expect(host.table.seats[1]!.here).toBe(true); // a short break: the old seat
    host.lost(1); t.pass(PATIENCE + 1); expect(host.table.seats[1]).toBeNull(); expect(host.table.phase).toBe('race');
    host.hear(0, { t: 'done', race: 2, time: 90 }); expect(host.table.phase).toBe('lobby'); expect(winner(host.table)).toBe(0);
    expect(host.enter('c', entry)).toBe(1); expect(host.table.wins).toEqual([0, 0]); // somebody new starts at nil
    host.leave(0); host.leave(1); expect(host.table.stage).toBeNull();
  });
});

test('nobody waits for ever for a computer that does not get its stage ready', () => {
  const t = table(), { host } = t; host.enter('a', entry); host.enter('b', entry); host.hear(0, { t: 'stage', spec: STAGES[1] }); host.hear(0, { t: 'ready', on: true }); host.hear(1, { t: 'ready', on: true });
  t.pass(200_000); expect(host.table.phase).toBe('loading'); // both are still at it: a slow line, an old computer
  host.hear(0, { t: 'loaded', race: 1 }); t.pass(60_000); expect(host.table.phase).toBe('loading'); t.pass(31_000); expect(host.table.phase).toBe('lobby'); expect((t.heard.at(-1)![1] as { table: Table }).table.phase).toBe('lobby');
  host.hear(0, { t: 'ready', on: true }); host.hear(1, { t: 'ready', on: true }); expect(host.table.phase).toBe('loading'); t.pass(50_000); expect(host.table.phase).toBe('loading'); // and the next one has its own time
});

describe('the other car', () => {
  let no = 0; const head = (at: number, jump = 0, race = 1, number = no++) => ({ at, race, signals: Signal.Horn, jump, no: number });
  /** a car on a wide bend: 30 m/s, radius 60 m */
  function bend(ms: number) { const car = vehicleState(), v = 30, r = 60, a = v / r * ms / 1000; car.pos = [r * (1 - Math.cos(a)), 2, -r * Math.sin(a)]; car.vel = [v * Math.sin(a), 0, -v * Math.cos(a)]; car.angVel = [0, -v / r, 0]; car.quat = [0, Math.sin(-a / 2), 0, Math.cos(a / 2)]; car.s = v * ms / 1000; car.speed = v; for (const w of car.wheels) { w.contact = true; w.spinRate = v / 0.33; w.spin = car.s / 0.33; } return car; }

  test('goes over the line and comes back the same', () => {
    const car = bend(700), out = vehicleState(), h = head(0); car.gear = 4; car.limiter = true; car.wheels[2].surface = 7;
    expect(readPose(writePose(head(123456.75, 9, 65537, 65539), car), h, out)).toBe(true); expect(h).toEqual({ at: 123456.75, race: 1, signals: Signal.Horn, jump: 9, no: 3 });
    expect(out.gear).toBe(4); expect(out.limiter).toBe(true); expect(out.wheels[2].surface).toBe(7); expect(out.pos[2]).toBeCloseTo(car.pos[2], 3);
    expect(readPose(new ArrayBuffer(12), h, out)).toBe(false); const bad = writePose(head(1), car); new Float32Array(bad, 16)[3] = NaN; expect(readPose(bad, h, out)).toBe(false);
  });
  test('stays within a hand of the truth, and moves evenly, on an uneven line', () => {
    const rival = new Rival(); rival.clear(1000); let worst = 0, uneven = 0, sent = 0, before: number[] = []; const line: { at: number; bytes: ArrayBuffer }[] = []; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let now = 0; now < 6000; now += 1000 / 60) {
      while (sent <= now) { line.push({ at: sent + 1 + 12 * rnd(), bytes: writePose(head(sent), bend(sent)) }); sent += 1000 / 60 * (0.8 + 0.4 * rnd()); }
      while (line.length && line[0].at <= now) rival.take(line.shift()!.bytes, 1, 0);
      rival.update(now); const here = [...rival.car.pos], truth = bend(now).pos;
      if (now > 300) { worst = Math.max(worst, Math.hypot(here[0] - truth[0], here[2] - truth[2])); uneven = Math.max(uneven, Math.abs(Math.hypot(here[0] - before[0], here[2] - before[2]) - 0.5)); }
      before = here;
    }
    expect(worst).toBeLessThan(0.08); expect(uneven).toBeLessThan(0.02);
  });
  test('knows when the other was here first', () => {
    const rival = new Rival(); rival.clear(300); for (let at = 0; at <= 4000; at += 16) rival.take(writePose(head(10000 + at), bend(at)), 1, 10000);
    expect(rival.at(60)).toBeCloseTo(2, 1); expect(rival.at(250)).toBeNaN();
  });
  test('a jump is not a drive through the landscape, an old race is not this one, and silence stops the car', () => {
    const rival = new Rival(); rival.clear(500); rival.take(writePose(head(0), bend(0)), 1, 0); rival.take(writePose(head(16), bend(16)), 1, 0); const far = bend(16); far.pos[0] += 80; rival.take(writePose(head(33, 1), far), 1, 0);
    rival.update(70); expect(rival.car.pos[0]).toBeLessThan(5); rival.update(90); expect(rival.car.pos[0]).toBeGreaterThan(75); expect(rival.jumped).toBe(true); rival.update(95); expect(rival.jumped).toBe(false);
    expect(rival.take(writePose(head(50, 1, 2), far), 1, 0)).toBe(false); expect(rival.take(writePose(head(20, 1), far), 1, 0)).toBe(false);
    rival.update(900); expect(rival.car.speed).toBe(0); const was = [...rival.car.pos]; rival.update(1200); expect(rival.car.pos).toEqual(was as [number, number, number]);
  });
  test('a pose that was overtaken on the way finds its place', () => {
    const order = [0, 16, 48, 32, 80, 64, 96, 112], one = new Rival(), two = new Rival(); one.clear(100); two.clear(100);
    order.forEach(at => expect(one.take(writePose(head(at, 0, 1, at / 16), bend(at)), 1, 0)).toBe(true)); [...order].sort((a, b) => a - b).forEach(at => two.take(writePose(head(at, 0, 1, at / 16), bend(at)), 1, 0));
    for (let now = 60; now < 160; now += 7) { one.update(now); two.update(now); expect(one.car).toEqual(two.car); expect(one.age).toBe(two.age); }
  });
  test('late, twice or from before: it is not taken, and nothing is forgotten', () => {
    const rival = new Rival(); rival.clear(100); const at = (n: number) => rival.take(writePose(head(1000 + n * 16, 0, 1, n), bend(n * 16)), 1, 0); for (let n = 2; n < 62; n++) if (n !== 30 && n !== 31) expect(at(n)).toBe(true);
    expect(at(61)).toBe(false); expect(at(40)).toBe(false); expect(at(3)).toBe(false); /* forty-eight newer ones are here */ expect(at(30)).toBe(true); expect(at(30)).toBe(false); rival.update(1000 + 61 * 16 + 10); expect(rival.age).toBeCloseTo(10, 6);
    expect(rival.take(writePose(head(5000, 0, 1, 31), bend(0)), 1, 0)).toBe(false); // an old number that says it is the newest: from before a clock was set right
  });
  test('the running numbers begin again after 65535', () => {
    const rival = new Rival(); rival.clear(100); for (let n = 0; n < 9; n++) expect(rival.take(writePose(head(n * 16, 0, 1, 65531 + n), bend(n * 16)), 1, 0)).toBe(true); expect(rival.take(writePose(head(40, 0, 1, 65533), bend(40)), 1, 0)).toBe(true);
  });
  test('what no car can be is refused', () => {
    const h = head(0), out = vehicleState(), says = (bend: (car: ReturnType<typeof vehicleState>) => void) => { const car = vehicleState(); bend(car); return readPose(writePose(head(0), car), h, out); };
    expect(says(() => {})).toBe(true); expect(says(c => { c.pos[0] = 26_000; c.vel[2] = -140; })).toBe(true);
    for (const wrong of [(c: ReturnType<typeof vehicleState>) => { c.pos[1] = 1.1e5; }, (c: ReturnType<typeof vehicleState>) => { c.vel[0] = -301; }, (c: ReturnType<typeof vehicleState>) => { c.angVel[1] = 101; }, (c: ReturnType<typeof vehicleState>) => { c.quat = [0, 0, 0, 0]; }, (c: ReturnType<typeof vehicleState>) => { c.quat = [0, 0, 0, 1.2]; }]) expect(says(wrong)).toBe(false);
  });
  test('the ground carries it over a crest', () => { const rival = new Rival(); rival.clear(100); rival.take(writePose(head(0), bend(0)), 1, 0); rival.update(100, (_x, z) => -z * 0.2); expect(rival.car.pos[1]).toBeCloseTo(2.6, 2); });
});

test('a clock that has slept is found out by the first answers after it', () => {
  const c = new Clock(); for (let i = 0; i < 24; i++) c.answer(i * 1000, i * 1000 + 2, 5001 + i * 1000); expect(c.ahead).toBeCloseTo(5000, 6);
  c.answer(30_000, 30_012, 55_006 + 1); expect(c.ahead).toBeCloseTo(25_001, 6); c.answer(31_000, 31_002, 56_001); expect(c.ahead).toBeCloseTo(25_000, 6); // 20 s of sleep, with a slow answer and then a quick one
  c.answer(32_000, 32_040, 57_035); expect(c.ahead).toBeCloseTo(25_000, 6); // a slow answer is no proof of anything
});
test('stamps that were wrong for a moment do not shut out the right ones after them', () => {
  const rival = new Rival(), car = vehicleState(); let no = 0; const head = (at: number) => ({ at, race: 1, signals: 0, jump: 0, no: no++ }); rival.clear(100); rival.take(writePose(head(1000), car), 1, 0); rival.take(writePose(head(150_000), car), 1, 0);
  expect(rival.take(writePose(head(1033), car), 1, 0)).toBe(true); expect(rival.take(writePose(head(1020), car), 1, 0)).toBe(false); rival.update(1050); expect(rival.age).toBe(17); expect(rival.seen).toBe(true);
});
test('the common clock keeps the quickest answer', () => { const c = new Clock(); c.answer(0, 40, 1030); c.answer(100, 102, 1101); c.answer(200, 260, 1200); expect(c.ahead).toBe(1000); expect(c.round).toBe(2); });

describe('over a real line', () => {
  const dir = mkdtempSync(join(tmpdir(), 'foc-lan-')); writeFileSync(join(dir, 'index.html'), '<!doctype html><html><head><title>x</title></head></html>'); writeFileSync(join(dir, 'a.json'), '{}');
  const { server, stop } = serve({ port: 0, dir, hostname: '127.0.0.1' }), base = `127.0.0.1:${server.port}`; afterAll(() => { stop(); rmSync(dir, { recursive: true }); });
  Object.assign(globalThis, { window: globalThis });
  const wait = async (what: () => unknown) => { for (let i = 0; i < 200 && !what(); i++) await Bun.sleep(10); expect(!!what()).toBe(true); };

  test('serves the game and nothing else, and tells the page where the table is', async () => {
    const page = await fetch(`http://${base}/`); const text = await page.text(); expect(text).toContain('name="foc-table"'); expect(text).toContain('name="foc-home"');
    const first = await fetch(`http://${base}/a.json`); expect(first.headers.get('content-type')).toContain('json'); expect((await fetch(`http://${base}/a.json`, { headers: { 'if-none-match': first.headers.get('etag')! } })).status).toBe(304);
    for (const bad of ['/../package.json', '/%2e%2e/package.json', '/..%2fpackage.json', '/nothing.js']) expect((await fetch(`http://${base}${bad}`)).status).toBe(404);
    expect((await fetch(`http://${base}/table`, { headers: { origin: 'http://elsewhere.example' } })).status).toBe(403);
  });
  test('a window of its own has no table, and its page can quit', async () => {
    const alone = serve({ port: 0, dir, hostname: '127.0.0.1', own: true }), at = `http://127.0.0.1:${alone.server.port}`, page = await (await fetch(at)).text(); expect(page).toContain('name="foc-window"'); expect(page).not.toContain('foc-table'); expect(page).not.toContain('foc-home'); expect((await fetch(at + '/table')).status).toBe(404); alone.stop();
    const home = mkdtempSync(join(tmpdir(), 'foc-home-')); expect(keep(home, true)).toBe(join(home, 'Saved Games', 'Flat Over Crest')); expect(keep(home, false)).not.toContain('snap'); mkdirSync(join(home, 'snap/firefox/common'), { recursive: true }); expect(keep(home, false)).toBe(join(home, 'snap/firefox/common/flat-over-crest')); rmSync(home, { recursive: true });
  });
  test('a Firefox that does not come up is told, and is no success', async () => {
    const profile = mkdtempSync(join(tmpdir(), 'foc-fox-')), p = Bun.spawn([process.execPath, 'tools/window.ts', '--dir', dir, '--profile', profile, '--port', '0'], { cwd: `${import.meta.dir}/../..`, env: { ...process.env, FIREFOX: process.execPath }, stdout: 'pipe', stderr: 'pipe' }); // bun knows nothing of Firefox's options
    expect(await new Response(p.stdout).text()).toContain('Firefox ended with an error'); expect(await p.exited).toBe(1); rmSync(profile, { recursive: true });
  });
  test('what no player would say is not heard, and stops nothing', async () => {
    const call = async () => { const got: any[] = [], socket = new WebSocket(`ws://${base}/table`); let closed = false; socket.onmessage = e => { if (typeof e.data === 'string') got.push(JSON.parse(e.data)); }; socket.onclose = () => { closed = true; }; await new Promise(r => { socket.onopen = r; }); return { got, say: (m: unknown) => socket.send(typeof m === 'string' ? m : JSON.stringify(m)), end: () => socket.close(), get closed() { return closed; } }; };
    const a = await call(); for (const bad of ['null', '5', '[]', '"x"', 'true', '{', '{}', '{"t":null}', { t: 'ready', on: true }, { t: 'hello' }, { t: 'hello', key: 'k' }, { t: 'hello', key: 'k', entry: null }, { t: 'hello', key: 'k', entry: {} }, { t: 'hello', key: 'k', entry: { ...entry, car: 'tractor' } }, { t: 'hello', key: 'k', entry: { ...entry, livery: { primary: 'red' } } }, { t: 'hello', key: 'k'.repeat(999), entry }, { t: 'hello', key: 'k', entry: { ...entry, horn: 7 } }, { t: 'hello', key: 'k', entry: { ...entry, tyres: 'square' } }, ...['cheese', 7, null, undefined, '__proto__', ['poo']].map(wrap => ({ t: 'hello', key: 'k', entry: { ...entry, livery: { ...entry.livery, wrap } } }))]) a.say(bad);
    await Bun.sleep(60); expect(a.got).toEqual([]); expect((await fetch(`http://${base}/a.json`)).status).toBe(200);
    a.say({ t: 'hello', key: 'good', entry }); await wait(() => a.got.length); const b = await call(); b.say({ t: 'hello', key: 'other', entry: { ...entry, car: 'baram', tyres: 'team', horn: 'duck', livery: { ...entry.livery, wrap: 'poo' } } }); await wait(() => b.got.length); expect(JSON.stringify(b.got[0])).toContain('"wrap":"poo"');
    a.say({ t: 'stage', spec: STAGES[3] }); await wait(() => b.got.at(-1).table.stage?.id === STAGES[3].id); const n = b.got.length;
    for (const bad of [{ t: 'entry' }, { t: 'entry', entry: { ...entry, car: 1 } }, { t: 'stage' }, { t: 'stage', spec: { ...STAGES[0], length: 1e9 } }, { t: 'stage', spec: { ...STAGES[0], look: '__proto__' } }, { t: 'event', race: 0, event: null }, { t: 'event', race: 0, event: { type: 'splash', size: 1 } }, { t: 'event', race: 0, event: { type: 'impact', kind: 3, speed: 'fast', pos: [1, 2, 3], normal: [0, 0, 1] } }, 'null', { t: 'ping', at: 'now' }]) a.say(bad);
    await Bun.sleep(60); expect(b.got.length).toBe(n); a.say({ t: 'event', race: 0, event: { type: 'splash', size: 1, pos: [1, 2, 3] } }); await wait(() => b.got.at(-1).t === 'event'); a.say({ t: 'bye' }); b.say({ t: 'bye' }); await Bun.sleep(20); a.end(); b.end();
  });
  test('a strange address is turned away without a word about this computer', async () => {
    for (const origin of ['null', 'xx', 'http://', 'http://elsewhere.example']) { const r = await fetch(`http://${base}/table`, { headers: { origin } }), text = await r.text(); expect([origin, r.status]).toEqual([origin, 403]); expect(text.length).toBeLessThan(60); }
  });
  test('only computers at home are let in', () => {
    for (const ip of ['127.0.0.1', '::1', '::ffff:127.0.0.1', '192.168.0.12', '::ffff:192.168.178.3', '10.0.0.7', '172.16.4.1', '172.31.255.9']) expect([ip, near(ip)]).toEqual([ip, true]);
    for (const ip of ['', '100.64.0.1', '100.101.102.103', '::ffff:100.127.1.1', '8.8.8.8', '172.15.0.1', '172.32.0.1', '192.169.0.1', '1.192.168.4', '110.0.0.1', 'fd7a:115c:a1e0::1', '2001:db8::1']) expect([ip, near(ip)]).toEqual([ip, false]);
    expect(near(undefined)).toBe(false);
  });
  test('the same page again gets its old seat back, a copy of it beside it gets the other one', async () => {
    const kept = new Map<string, string>(), before = (globalThis as any).sessionStorage; (globalThis as any).sessionStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) };
    const make = () => { const got = { you: -1, both: false, state: '' }; const link = new Link(`ws://${base}/table`, { state: s => { got.state = s; }, table: (t, you) => { got.you = you; got.both = !!t.seats[0]?.here && !!t.seats[1]?.here; }, pose() {}, event() {} }); return { got, link }; };
    const a = make(); a.link.open(() => entry); await wait(() => a.got.you === 0); const copy = make(); copy.link.open(() => entry); await wait(() => a.got.both && copy.got.both); expect(a.got.you + copy.got.you).toBe(1);
    a.link.close(); copy.link.close(); await Bun.sleep(30); (globalThis as any).sessionStorage = before;
  });
  test('two links meet, start together, send cars and say goodbye', async () => {
    const make = () => { const got = { table: null as Table | null, you: 0 as Side, poses: 0, events: 0, state: '' }; const link = new Link(`ws://${base}/table`, { state: s => { got.state = s; }, table: (t, you) => { got.table = t; got.you = you; }, pose: () => { got.poses++; }, event: () => { got.events++; } }); return { got, link }; };
    const a = make(), b = make(), c = make(); a.link.open(() => entry); await wait(() => a.got.table); b.link.open(() => entry); await wait(() => b.got.table && a.got.table!.seats[1]); expect(b.got.you).toBe(1); await wait(() => a.link.clock.known && b.link.clock.known);
    expect(Math.abs(a.link.now() - b.link.now())).toBeLessThan(5);
    c.link.open(() => entry); await wait(() => c.got.state === 'full'); c.link.close();
    a.link.send({ t: 'stage', spec: STAGES[2] }); a.link.send({ t: 'ready', on: true }); await wait(() => b.got.table!.stage); b.link.send({ t: 'ready', on: true }); await wait(() => a.got.table!.phase === 'loading' && b.got.table!.phase === 'loading');
    a.link.send({ t: 'loaded', race: 1 }); b.link.send({ t: 'loaded', race: 1 }); await wait(() => a.got.table!.go && b.got.table!.go); expect(a.got.table!.go).toBe(b.got.table!.go); expect(a.got.table!.go - a.link.now()).toBeGreaterThan(LEAD - 300);
    a.link.sendPose(writePose({ at: 1, race: 1, signals: 0, jump: 0, no: 0 }, vehicleState())); a.link.sendPose(new ArrayBuffer(9)); a.link.send({ t: 'event', race: 1, event: { type: 'backfire' } }); await wait(() => b.got.poses === 1 && b.got.events === 1); expect(a.got.poses).toBe(0);
    b.link.close(); await wait(() => !a.got.table!.seats[1]); expect(b.got.state).toBe('off'); a.link.close();
  });
});
