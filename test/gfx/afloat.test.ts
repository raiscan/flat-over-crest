import { expect, test } from 'bun:test';
import { AGAIN, BURSTS, FIRST, SECOND, SHOW, SPINE, STEP, boatAt, whaleAt } from '../../src/gfx/sea/show.ts';

const out = new Float32Array(SPINE * 4);
test('the whale never tears: the pieces of its back keep their length, and nothing jumps', () => {
  const old = new Float32Array(SPINE * 4); let seen = false;
  for (let t = 0; t < SHOW; t += 1 / 60) {
    const shown = whaleAt(t, out); if (!shown) { seen = false; continue; }
    for (let i = 1; i < SPINE; i++) { const l = Math.hypot(out[i * 4] - out[i * 4 - 4], out[i * 4 + 1] - out[i * 4 - 3]); expect(Math.abs(l / STEP - 1)).toBeLessThan(0.01); }
    if (seen) for (let i = 0; i < SPINE; i++) { expect(Math.hypot(out[i * 4] - old[i * 4], out[i * 4 + 1] - old[i * 4 + 1])).toBeLessThan(0.36); expect(Math.abs(out[i * 4 + 2] - old[i * 4 + 2])).toBeLessThan(0.12); }
    old.set(out); seen = true;
  }
});
test('it comes from below and goes back there: no piece of it is over the water when it appears or vanishes', () => {
  let was = false; for (let t = 0; t < SHOW; t += 1 / 120) { const shown = whaleAt(t, out); if (shown !== was) { whaleAt(shown ? t : t - 1 / 120, out); for (let i = 0; i < SPINE; i++) expect(out[i * 4 + 1]).toBeLessThan(-1.2); } was = shown; } expect(was).toBe(false);
});
test('it leaps clear of the water, breathes twice, and shows its tail at the end', () => {
  const top = (t: number) => { whaleAt(t, out); let y = -99; for (let i = 0; i < SPINE; i++) y = Math.max(y, out[i * 4 + 1]); return y; };
  let leap = 0, back = -9, tail = 0; for (let t = AGAIN; t < AGAIN + 3; t += 0.05) leap = Math.max(leap, top(t)); for (let t = FIRST + 1.6; t < FIRST + 7.6; t += 0.05) back = Math.max(back, top(t)); for (let t = SECOND + 1; t < SHOW; t += 0.05) { whaleAt(t, out); tail = Math.max(tail, out[1]); }
  expect(leap).toBeGreaterThan(5); expect(back).toBeGreaterThan(-0.2); expect(back).toBeLessThan(1); expect(tail).toBeGreaterThan(2);
  for (const [at, ahead, kind] of BURSTS) if (kind === 1) { whaleAt(at, out); const i = SPINE - 2; expect(out[i * 4 + 1]).toBeGreaterThan(-0.9); expect(Math.abs(out[i * 4] - ahead)).toBeLessThan(2.5); } // the breath comes out where its head is
});
test('a boat goes where it looks', () => {
  const p = { x: 100, z: -40, yaw: 0.7, type: 'trawler' }, a = [0, 0], b = [0, 0];
  for (let t = 0; t < 120; t += 7) { const yaw = boatAt(p, t, a); boatAt(p, t + 0.1, b); const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); expect(l * 10).toBeGreaterThan(1.5); expect(l * 10).toBeLessThan(4.6); expect((-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / l).toBeGreaterThan(0.99); }
});
