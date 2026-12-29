import { expect, spyOn, test } from 'bun:test';
import { BodyKit } from '../../src/gfx/monsters/body.ts';
import type { Name } from '../../src/gfx/monsters/names.ts';
import { paper, Sign, Signs } from '../../src/gfx/monsters/sign.ts';
import { readBody } from '../../tools/monster-check.ts';

const names = {
  triple: 'Truck & Son & Son', wobbly: 'Wobbler', fullfat: 'Full Fat', unhitched: 'Jeepers Sleepers',
  graham: 'Spooky Graham', hometime: 'Home Time', nobumping: 'Slight Bump',
  overbite: 'Twice a Day', snooze: 'Big Snooze', lamb: 'Little Lamb', paws: 'Brushweiler',
  hedge: 'Rallysaurus', movinghouse: 'Forward Chain', slipper: 'Slipper', ducks: 'Quackers',
} satisfies Partial<Record<Name, string>>;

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

for (const id of Object.keys(names) as (keyof typeof names)[]) test(names[id] + ' reads from the left on both sides, with no other words', async () => {
  const body = await readBody(id);
  expect(body.name.toUpperCase()).toBe(names[id].toUpperCase());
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
      const areas = [0, 0], nodes = k.finish();
      for (const { x, y, w, h, art } of sheet.names) {
        expect(art.mark![0]).toBe(id);
        // Count only the front of each printed triangle. The back of a fold has the opposite winding.
        for (const node of nodes) for (const p of node.parts) if (p.material === 'paint') {
          const uv = p.uv!, pos = p.position, indices = p.index;
          for (let i = 0; i < indices.length; i += 3) {
            const a = indices[i], b = indices[i + 1], c = indices[i + 2];
            const u = uv[2 * a] * paper, v = uv[2 * a + 1] * paper;
            if (u < x || u > x + w || v < y || v > y + h || Math.abs(p.normal[3 * a]) < .01) continue;
            const l = uv[2 * b] * paper - u, m = uv[2 * b + 1] * paper - v;
            const r = uv[2 * c] * paper - u, t = uv[2 * c + 1] * paper - v, area = l * t - r * m;
            if (area >= 0) continue;
            // Moving right along a row takes us towards the nose on the right and the tail on the left.
            const side = Math.sign(pos[3 * a] + node.translation[0]);
            const z = ((pos[3 * b + 2] - pos[3 * a + 2]) * t - (pos[3 * c + 2] - pos[3 * a + 2]) * m) / area;
            const height = ((pos[3 * c + 1] - pos[3 * a + 1]) * l - (pos[3 * b + 1] - pos[3 * a + 1]) * r) / area;
            if (z * side >= 0 || height >= 0 || side * p.normal[3 * a] <= 0) throw Error('Turned lettering on ' + node.name);
            areas[side > 0 ? 1 : 0] -= area / (2 * w * h);
          }
        }
      }
      for (const total of areas) expect(total).toBeCloseTo(1, 3);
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
