import { expect, spyOn, test } from 'bun:test';
import { BodyKit } from '../../src/gfx/monsters/body.ts';
import { marks, type Name } from '../../src/gfx/monsters/names.ts';
import { paper, Sign, Signs } from '../../src/gfx/monsters/sign.ts';
import { width as tw, height as th, tattoo } from '../../src/gfx/monsters/skin.ts';
import { tile } from '../../src/gfx/monsters/surface.ts';
import { Press } from '../../src/gfx/monsters/press.ts';
import { bodies } from '../../src/gfx/monsters/rack.ts';

const names = {
  triple: 'Truck & Son & Son', wobbly: 'Wobbler', fullfat: 'Full Fat', unhitched: 'Jeepers Sleepers',
  graham: 'Spooky Graham', hometime: 'Home Time', nobumping: 'Slight Bump', matador: 'Matador',
  overbite: 'Twice a Day', snooze: 'Big Snooze', numbernine: 'Hissy Fit', lamb: 'Little Lamb', paws: 'Brushweiler', helpinghand: 'Helping Hand',
  hedge: 'Rallysaurus', movinghouse: 'Forward Chain', slipper: 'Slipper', ducks: 'Quackers', crocula: 'Count Crocula',
} satisfies Record<Name, string>;

class Proof extends Signs {
  raceNumber = false;
  names = new Set<ReturnType<Signs['reserve']>>();
  override reserve(...args: Parameters<Signs['reserve']>) {
    const job = super.reserve(...args);
    if (job.art.mark) this.names.add(job);
    if (job.art.numbered) this.raceNumber = true;
    return job;
  }
}

function coverage(nodes: ReturnType<BodyKit['finish']>, sheet: Proof, id: Name, cols: number, rows: number) {
  const seen = new Uint8Array(cols * rows);
  // The tattoo is part of the skin itself. Check its actual UVs against the same stencil.
  const targets = [...sheet.names].map(job => ({ ...job, material: 'paint' }));
  if (id === tattoo.name) {
    const art = new Sign();
    art.name(tattoo.name, 0, 0, 100, 100);
    targets.push({ x: tattoo.x * paper / tw, y: tattoo.y * paper / th, w: tattoo.w * paper / tw, h: tattoo.h * paper / th, material: 'skin', art, back: 'skin' });
  }
  for (const { x, y, w, h, art, material } of targets) {
    const [name, left, top, width, height] = art.mark!;
    expect(name).toBe(id);
    const x0 = x + left * w / 100, y0 = y + top * h / 100, sx = w * width / (100 * cols), sy = h * height / (100 * rows);
    // Count only the front of each printed triangle. The back of a fold has the opposite winding.
    for (const node of nodes) for (const p of node.parts) if (p.material === material) {
      const uv = p.uv!, pos = p.position, indices = p.index;
      for (let i = 0; i < indices.length; i += 3) {
        const a = indices[i], b = indices[i + 1], c = indices[i + 2];
        const u = uv[2 * a] * paper, v = uv[2 * a + 1] * paper;
        if (material === 'paint' ? u < x || u > x + w || v < y || v > y + h : v >= paper / 2) continue;
        if (Math.abs(p.normal[3 * a]) < .01) continue;
        const l = uv[2 * b] * paper - u, m = uv[2 * b + 1] * paper - v;
        const r = uv[2 * c] * paper - u, t = uv[2 * c + 1] * paper - v, area = l * t - r * m;
        if (area >= 0) continue;
        if (material === 'skin' && (Math.max(u, u+l, u+r) < x || Math.min(u, u+l, u+r) > x+w || Math.max(v, v+m, v+t) < y || Math.min(v, v+m, v+t) > y+h)) continue;
        // Moving right along a row takes us towards the nose on the right and the tail on the left.
        const side = Math.sign(pos[3 * a] + node.translation[0]);
        const z = ((pos[3 * b + 2] - pos[3 * a + 2]) * t - (pos[3 * c + 2] - pos[3 * a + 2]) * m) / area;
        const rise = ((pos[3 * c + 1] - pos[3 * a + 1]) * l - (pos[3 * b + 1] - pos[3 * a + 1]) * r) / area;
        if (z * side >= 0 || rise >= 0 || side * p.normal[3 * a] <= 0) throw Error('Turned lettering on ' + node.name);
        // A feather can overlap the next one. Count the ink it covers once, however many feathers carry it.
        const x1 = Math.max(0, Math.floor((u + Math.min(0, l, r) - x0) / sx)), x2 = Math.min(cols, (u + Math.max(0, l, r) - x0) / sx);
        const y1 = Math.max(0, Math.floor((v + Math.min(0, m, t) - y0) / sy)), y2 = Math.min(rows, (v + Math.max(0, m, t) - y0) / sy);
        for (let j = y1; j < y2; j++) for (let col = x1; col < x2; col++) {
          const dx = x0 + (col + .5) * sx - u, dy = y0 + (j + .5) * sy - v;
          const f = dx * t - dy * r, g = l * dy - m * dx;
          if (f <= 0 && g <= 0 && f + g >= area) seen[j * cols + col] |= side < 0 ? 1 : 2;
        }
      }
    }
  }
  return seen;
}

test('recolouring the tattoo leaves bare skin between the letters', () => {
  const skin = tile('skin')!, dark = skin.stain!([0, 0, 0]), fair = skin.stain!([1, 1, 1]);
  const { x, y, w, h } = tattoo;
  let changed = 0, outside = 0;
  for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
    const k = 4 * (tw * j + i);
    if (fair[k] === dark[k]) continue;
    if (i < x || i >= x + w || j < y || j >= y + h) outside++;
    changed++;
  }
  expect(outside).toBe(0);
  expect(changed).toBeGreaterThan(w * h * .25);
  expect(changed).toBeLessThan(w * h * .75);
  expect(tile('crepe')!.stain).toBeUndefined();
});

for (const body of bodies) if (body.id !== 'pickup') test(body.name + ' reads from the left on both sides and carries no slogan', () => {
  const id = body.id as Name;
  expect(names).toHaveProperty(id);
  expect(body.name.toUpperCase()).toBe(names[id].toUpperCase());
  const [ratio, draw] = marks[id], stencil = new Press(), cols = 120, rows = Math.round(cols / ratio);
  draw(stencil);
  const ink = stencil.run(cols, rows).filter((_, i) => i % 4 === 3);
  expect(ink.some(a => a > 127)).toBeTrue();
  for (const frame of body.frames) {
    const sheet = new Proof();
    for (const lod of [1, 2, 0]) {
      const k = new BodyKit(frame, lod, sheet), text = spyOn(Sign.prototype, 'text');
      sheet.names.clear(); sheet.raceNumber = false;
      try {
        body.draw(k);
        for (const [, word] of text.mock.calls) expect(word).toMatch(/^£?\d+$/);
      } finally { text.mockRestore(); }
      expect(sheet.raceNumber).toBeTrue();
      const seen = coverage(k.finish(), sheet, id, cols, rows);
      expect(ink.filter((a, i) => a > 127 && seen[i] !== 3)).toHaveLength(0);
    }
    const run = () => {
      const start = process.threadCpuUsage();
      sheet.print();
      const used = process.threadCpuUsage(start);
      return (used.user + used.system) / 1000;
    };
    // Use CPU time so another test on the same machine does not come out of the printer's allowance.
    expect(Array.from({ length: 5 }, run).sort((a, b) => a - b)[2]).toBeLessThan(25);
  }
}, 15000);
