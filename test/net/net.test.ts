import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { vehicleState } from '../../src/game/pose.ts';
import { Clock } from '../../src/net/clock.ts';
import { Rival } from '../../src/net/rival.ts';
import { readPose, Signal, writePose } from '../../src/net/wire.ts';
import { near } from '../../tools/home.ts';
import { serve } from '../../tools/lan.ts';
import { keep } from '../../tools/window.ts';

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

describe('the server for the house', () => {
  const dir = mkdtempSync(join(tmpdir(), 'foc-lan-')); writeFileSync(join(dir, 'index.html'), '<!doctype html><html><head><title>x</title></head></html>'); writeFileSync(join(dir, 'a.json'), '{}');
  const { server, stop } = serve({ port: 0, dir, hostname: '127.0.0.1' }), base = `127.0.0.1:${server.port}`; afterAll(() => { stop(); rmSync(dir, { recursive: true }); });

  test('serves the game and nothing else, and tells the page that somebody listens', async () => {
    const page = await fetch(`http://${base}/`); const text = await page.text(); expect(text).toContain('name="foc-home"');
    const first = await fetch(`http://${base}/a.json`); expect(first.headers.get('content-type')).toContain('json'); expect((await fetch(`http://${base}/a.json`, { headers: { 'if-none-match': first.headers.get('etag')! } })).status).toBe(304);
    for (const bad of ['/../package.json', '/%2e%2e/package.json', '/..%2fpackage.json', '/nothing.js']) expect((await fetch(`http://${base}${bad}`)).status).toBe(404);
    // a strange address is turned away without a word about this computer
    for (const origin of ['null', 'xx', 'http://', 'http://elsewhere.example']) { const r = await fetch(`http://${base}/home`, { headers: { origin } }), text = await r.text(); expect([origin, r.status]).toEqual([origin, 403]); expect(text.length).toBeLessThan(60); }
  });
  test('a window of its own does not listen, and its page can quit', async () => {
    const alone = serve({ port: 0, dir, hostname: '127.0.0.1', own: true }), at = `http://127.0.0.1:${alone.server.port}`, page = await (await fetch(at)).text(); expect(page).toContain('name="foc-window"'); expect(page).not.toContain('foc-home'); expect((await fetch(at + '/home')).status).toBe(404); alone.stop();
    const home = mkdtempSync(join(tmpdir(), 'foc-home-')); expect(keep(home, true)).toBe(join(home, 'Saved Games', 'Flat Over Crest')); expect(keep(home, false)).not.toContain('snap'); mkdirSync(join(home, 'snap/firefox/common'), { recursive: true }); expect(keep(home, false)).toBe(join(home, 'snap/firefox/common/flat-over-crest')); rmSync(home, { recursive: true });
  });
  test('a Firefox that does not come up is told, and is no success', async () => {
    const profile = mkdtempSync(join(tmpdir(), 'foc-fox-')), p = Bun.spawn([process.execPath, 'tools/window.ts', '--dir', dir, '--profile', profile, '--port', '0'], { cwd: `${import.meta.dir}/../..`, env: { ...process.env, FIREFOX: process.execPath }, stdout: 'pipe', stderr: 'pipe' }); // bun knows nothing of Firefox's options
    expect(await new Response(p.stdout).text()).toContain('Firefox ended with an error'); expect(await p.exited).toBe(1); rmSync(profile, { recursive: true });
  });
  test('only computers at home are let in', () => {
    for (const ip of ['127.0.0.1', '::1', '::ffff:127.0.0.1', '192.168.0.12', '::ffff:192.168.178.3', '10.0.0.7', '172.16.4.1', '172.31.255.9']) expect([ip, near(ip)]).toEqual([ip, true]);
    for (const ip of ['', '100.64.0.1', '100.101.102.103', '::ffff:100.127.1.1', '8.8.8.8', '172.15.0.1', '172.32.0.1', '192.169.0.1', '1.192.168.4', '110.0.0.1', 'fd7a:115c:a1e0::1', '2001:db8::1']) expect([ip, near(ip)]).toEqual([ip, false]);
    expect(near(undefined)).toBe(false);
  });

});
