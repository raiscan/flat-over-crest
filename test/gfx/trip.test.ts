// The small displays beside the steering wheel: what they say, and whether the shader draws it exactly where the picture of the dials has its painted figures.
import { expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { TRIPS, TRIP_GLSL, tripPlaces, tripRolls, tripSays } from '../../src/gfx/trip.ts';

test('kilometres driven, kilometres to go, the clock, and the day', () => {
  expect(tripSays('way', 5, 3456.7, 5000, 0)).toBe(345); expect(tripSays('left', 5, 3456.7, 5000, 0)).toBe(154); expect(tripSays('day', 5, 3456.7, 5000, 0)).toBe(1273);
  expect(tripSays('time', 4, 0, 0, 83.9)).toBe(123); expect(tripSays('time', 4, 0, 0, 59.99)).toBe(59); expect(tripSays('time', 4, 0, 0, 60)).toBe(100); expect(tripSays('time', 4, 0, 0, 0)).toBe(0);
});
test('behind the start line and behind the finish nothing runs backwards, and a car that stands on no road says nothing', () => {
  expect(tripSays('way', 4, -40, 5000, 0)).toBe(0); expect(tripSays('left', 5, -40, 5000, 0)).toBe(500); expect(tripSays('left', 5, 5120, 5000, 0)).toBe(0); expect(tripSays('way', 4, NaN, 0, 0)).toBe(0); expect(tripSays('way', 4, 1e7, 0, 0)).toBe(9999);
});
test('drums turn all the time, in tenths of a kilometre, and never backwards past the start', () => {
  expect(tripRolls('way', 5, 1935)).toBeCloseTo(19.35, 6); expect(tripRolls('life', 5, 1935)).toBeCloseTo(1267.35, 6); expect(tripRolls('way', 5, -20)).toBe(0); expect(tripRolls('way', 5, NaN)).toBe(0); expect(tripRolls('way', 5, 1e9)).toBeLessThan(1e5);
});
test('every figure fits into its place on the picture, and the two rows keep apart', () => {
  for (const [id, t] of Object.entries(TRIPS)) {
    for (const { at: [x, y, w, h] } of t.rows) { expect(x >= 0 && y >= 0 && x + w <= 1024 && y + h <= 1024, id).toBe(true); expect(w / t.figures / h, id).toBeGreaterThan(0.6); }
    expect(t.rows[1].at[1], id).toBeGreaterThan(t.rows[0].at[1] + t.rows[0].at[3]);
    const { at, ink } = tripPlaces(t, 5); expect(ink[11]).toBe(t.drums ? -t.figures : t.figures); expect(ink[15]).toBe(5); expect(at[0]).toBeCloseTo(t.rows[0].at[0] / 1024, 6); expect(at[6]).toBeCloseTo(t.rows[1].at[3] / 1024, 6);
  }
  expect([...tripPlaces(undefined, 3).ink].every(v => v === 0)).toBe(true); expect([...tripPlaces(TRIPS.vesper, -1).ink].every(v => v === 0)).toBe(true);
});
test('the shader knows all ten figures', () => { const bars = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111]; for (const n of bars) expect(TRIP_GLSL).toContain(String(n)); expect(new Set(bars).size).toBe(10); });
test.skipIf(!Bun.which('magick'))('the pictures of the dials have their figures where the table says', () => {
  for (const [id, t] of Object.entries(TRIPS)) {
    const file = ['png', 'jpg', 'webp'].map(e => `assets/car/${id}/tex/dash_col.${e}`).find(f => existsSync(f))!; expect(file, id).toBeDefined();
    /** how much of a piece of the picture has the colour of the lit bars, 0…1 */
    const share = (x: number, y: number, w: number, h: number, c: readonly number[]) => { const rgb = `rgb(${c.join(',')})`, r = Bun.spawnSync(['magick', file, '-crop', `${Math.round(w)}x${Math.round(h)}+${Math.round(x)}+${Math.round(y)}`, '+repage', '-alpha', 'off', '-fuzz', '14%', '-fill', 'black', '+opaque', rgb, '-fuzz', '0', '-fill', 'white', '+opaque', 'black', '-colorspace', 'gray', '-format', '%[fx:mean]', 'info:']); return Number(r.stdout.toString()); };
    for (const { at: [x, y, w, h], ink } of t.rows) { expect(share(x, y, w, h, ink), `${id}: figures at ${x}, ${y}`).toBeGreaterThan(0.08); expect(share(x, y - 7, w, 5, ink), `${id}: above ${x}, ${y}`).toBeLessThan(0.02); expect(share(x, y + h + 2, w, 5, ink), `${id}: below ${x}, ${y}`).toBeLessThan(0.02); }
  }
});
test.skipIf(!Bun.which('magick'))('the figures for the drums lie in their ten fields, white on black, and touch no edge', () => {
  for (const [id, t] of Object.entries(TRIPS)) if (t.drums) for (let i = 0; i < 10; i++) {
    const [x, y] = [t.drums[0] + 50 * (i % 5), t.drums[1] + 62 * Math.floor(i / 5)], mean = (crop: string, more: string[] = []) => Number(Bun.spawnSync(['magick', `assets/car/${id}/tex/dash_col.webp`, '-crop', crop, '+repage', ...more, '-colorspace', 'gray', '-format', '%[fx:mean]', 'info:']).stdout.toString());
    expect(mean(`50x62+${x}+${y}`), `${id}: ${i}`).toBeGreaterThan(0.12); expect(mean(`50x62+${x}+${y}`), `${id}: ${i}`).toBeLessThan(0.5); expect(mean(`50x8+${x}+${y}`), `${id}: above ${i}`).toBeLessThan(0.01); expect(mean(`50x8+${x}+${y + 54}`), `${id}: below ${i}`).toBeLessThan(0.01); expect(mean(`3x62+${x}+${y}`), `${id}: left of ${i}`).toBeLessThan(0.01);
  }
});
