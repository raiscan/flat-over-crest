// The small displays beside the steering wheel: what they say, and whether the shader draws it exactly where the picture of the dials has its painted figures.
import { expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { ALL_CARS, CAR_SPEC, limitOf, type CarId } from '../../src/contracts.ts';
import { ROAD, type Road } from '../../src/sim/road.ts';
import { redPlaces, TRIPS, TRIP_GLSL, tripPlaces, tripRolls, tripSays } from '../../src/gfx/trip.ts';

test('kilometres driven, kilometres to go, the clock, and the day', () => {
  expect(tripSays('way', 5, 3456.7, 5000, 0)).toBe(345); expect(tripSays('left', 5, 3456.7, 5000, 0)).toBe(154); expect(tripSays('day', 5, 3456.7, 5000, 0)).toBe(1273);
  expect(tripSays('time', 4, 0, 0, 83.9)).toBe(123); expect(tripSays('time', 4, 0, 0, 59.99)).toBe(59); expect(tripSays('time', 4, 0, 0, 60)).toBe(100); expect(tripSays('time', 4, 0, 0, 0)).toBe(0);
});
test('behind the start line and behind the finish nothing runs backwards, and a car that stands on no road says nothing', () => {
  expect(tripSays('way', 4, -40, 5000, 0)).toBe(0); expect(tripSays('left', 5, -40, 5000, 0)).toBe(500); expect(tripSays('left', 5, 5120, 5000, 0)).toBe(0); expect(tripSays('way', 4, NaN, 0, 0)).toBe(0); expect(tripSays('way', 4, 1e7, 0, 0)).toBe(9999);
});
test('drums turn all the time, in tenths of a kilometre, and never backwards past the start', () => {
  expect(tripRolls('life', 5, 1935, 10_001_234)).toBeCloseTo(12.34, 6);
  expect(tripRolls('way', 5, 1935, 10_001_234)).toBeCloseTo(19.35, 6);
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
// Open each picture once. Starting a separate process for each border of each drum
// makes the time taken depend more on the size of the garage than on the pictures.
function means(file: string, crops: string[][]) {
  const args = crops.flatMap(c => ['(', '+clone', ...c, '-colorspace', 'gray', '-format', '%[fx:mean] ', '-write', 'info:', '+delete', ')']);
  const r = Bun.spawnSync(['magick', file, ...args, 'null:']);
  expect(r.exitCode, file + ' ' + r.stderr.toString()).toBe(0);
  const values = r.stdout.toString().trim().split(/\s+/).map(Number);
  expect(values, file).toHaveLength(crops.length);
  return values;
}

test.skipIf(!Bun.which('magick'))('the pictures of the dials have their figures where the table says', () => {
  for (const [id, t] of Object.entries(TRIPS)) {
    const file = ['png', 'jpg', 'webp'].map(e => `assets/car/${id}/tex/dash_col.${e}`).find(f => existsSync(f))!; expect(file, id).toBeDefined();
    // How much of each row and its two margins has the colour of the lit bars?
    const values = means(file, t.rows.flatMap(({ at: [x, y, w, h], ink }) =>
      [[y, h], [y - 7, 5], [y + h + 2, 5]].map(([top, height]) => [
        '-crop', `${Math.round(w)}x${Math.round(height)}+${Math.round(x)}+${Math.round(top)}`, '+repage',
        '-alpha', 'off', '-fuzz', '14%', '-fill', 'black', '+opaque', `rgb(${ink.join(',')})`, '-fuzz', '0', '-fill', 'white', '+opaque', 'black',
      ])));
    for (const [i, { at: [x, y] }] of t.rows.entries()) {
      expect(values[3 * i], `${id}: figures at ${x}, ${y}`).toBeGreaterThan(0.08);
      expect(values[3 * i + 1], `${id}: above ${x}, ${y}`).toBeLessThan(0.02);
      expect(values[3 * i + 2], `${id}: below ${x}, ${y}`).toBeLessThan(0.02);
    }
  }
}, 30_000);
test.skipIf(!Bun.which('magick'))('the figures for the drums lie in their ten fields, white on black, and touch no edge', () => {
  for (const [id, t] of Object.entries(TRIPS)) if (t.drums) {
    const [left, top] = t.drums, crops: string[][] = [];
    for (let i = 0; i < 10; i++) {
      const x = left + 50 * (i % 5), y = top + 62 * Math.floor(i / 5);
      for (const field of [`50x62+${x}+${y}`, `50x8+${x}+${y}`, `50x8+${x}+${y + 54}`, `3x62+${x}+${y}`])
        crops.push(['-crop', field, '+repage']);
    }
    const values = means(`assets/car/${id}/tex/dash_col.webp`, crops);
    for (let i = 0; i < 10; i++) {
      expect(values[4 * i], `${id}: ${i}`).toBeGreaterThan(0.12);
      expect(values[4 * i], `${id}: ${i}`).toBeLessThan(0.5);
      expect(values[4 * i + 1], `${id}: above ${i}`).toBeLessThan(0.01);
      expect(values[4 * i + 2], `${id}: below ${i}`).toBeLessThan(0.01);
      expect(values[4 * i + 3], `${id}: left of ${i}`).toBeLessThan(0.01);
    }
  }
}, 30_000);
test('the red of the rev counter: as it is painted, or from where a real engine stops', () => {
  for (const id of ALL_CARS) { for (const n of [limitOf(id), Infinity]) expect(redPlaces(id, n, 9000, 5).some(Boolean), id).toBe(false); }
  [6.6, 7.8, 9, 5].forEach((x, i) => expect(redPlaces('teatime', 6600, 9000, 5)[i]).toBeCloseTo(x, 5)); expect(redPlaces('teatime', 6600, 9000, -1)[0]).toBe(0); expect(redPlaces('twostep', 100, 9000, 5)[0]).toBe(0);
  expect(ALL_CARS.filter(id => redPlaces(id, limitOf(id, true), 9000, 5)[0])).toEqual(['vesper', 'tarn', 'trophee', 'lama', 'dado', 'fubuki', 'bogey', 'errand', 'dripper', 'teatime']);
});
test.skipIf(!Bun.which('magick'))('there is red paint on the picture wherever the shader takes it from, and marks a thousand further on are the same marks', () => {
  for (const id of ALL_CARS.filter(c => existsSync(`assets/car/${c}/tex/materials.json`))) /* the others have no dials of their own yet */ for (const limit of [limitOf(id, true), (ROAD as Partial<Record<CarId, Road>>)[id]?.limit ?? Infinity]) {
    const { needles } = JSON.parse(readFileSync(`assets/car/${id}/tex/materials.json`, 'utf8')), scale = needles?.needle_rpm ?? needles?.rpm;
    if (!scale && CAR_SPEC[id].shed) { expect(redPlaces(id, limit, 0, 1)[0], id).toBe(0); continue; } // nothing to repaint on a machine without a rev counter
    const top = scale.full_value ?? scale.maximum, [from = 0, to = 0, end = 0, , cx = 0, cy = 0, R = 0, sweep = 0] = redPlaces(id, limit, top, 1); if (!from) continue;
    const file = ['png', 'jpg', 'webp'].map(e => `assets/car/${id}/tex/dash_col.${e}`).find(f => existsSync(f))!, on = to + 1 > end ? 0.25 : 1, spots: number[] = []; for (let v = from + 0.02; v < to - 0.02; v += 0.05) spots.push(v + Math.ceil((to - v) / on) * on);
    const px = (v: number, r: number) => { const a = (v / end - 0.5) * sweep, at = `${Math.round(cx + R * r * Math.sin(a))},${Math.round(cy - R * r * Math.cos(a))}`; return `%[fx:int(255*p{${at}}.r)],%[fx:int(255*p{${at}}.g)]`; };
    // rxpaint.dial draws a dark major tick up to .935 on top of the band, which runs to .95.
    const band = CAR_SPEC[id].cross ? 0.94 : 0.92;
    const got = Bun.spawnSync(['magick', file, '-format', spots.map(v => px(v, band)).join(' '), 'info:']).stdout.toString().trim().split(' ').map(s => s.split(',').map(Number));
    expect(got.length, id).toBe(spots.length); got.forEach(([r, g], i) => { expect(spots[i]!, id).toBeLessThan(end + 0.001); expect(r! > 140 && g! < 90, `${id} at ${spots[i]!.toFixed(2)}: ${r},${g}`).toBe(true); });
  }
}, 60000); // it reads the dials of every car, one after the other
