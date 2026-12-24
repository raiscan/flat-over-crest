// Needs the dev server. Use "bun art/cover/check.ts glen jarvi ...".
import { mkdirSync } from 'node:fs';
import { launch, openPage } from '../../tools/browser.ts';

const places = process.argv.slice(2);
mkdirSync('shots/cover', { recursive: true });
const browser = await launch();
try {
  for (const place of places.length ? places : ['glen', 'jarvi', 'terra', 'col', 'fjell']) {
    const page = await openPage(browser, 'http://127.0.0.1:5199/?bench=1&w=1600&h=900&scale=0.88&stage=' + place + '-1&with=cover', 1600, 900);
    try {
      const result = await page.evaluate(async () => {
        const b = (window as any).bench;
        const c = b.parts.cover, g = b.r.g;
        const draw = c.draw.bind(c), collect = c.collect.bind(c);
        let triangles = 0, numbers = 0, maxTriangles = 0, maxNumbers = 0;
        c.draw = (pass: string, i: number, ids: any) => {
          const old = g.stats.triangles;
          draw(pass, i, ids);
          triangles += g.stats.triangles - old;
          maxTriangles = Math.max(maxTriangles, triangles);
        };
        c.collect = (pass: string, i: number, v: any, ids: any) => {
          if (pass === 'main') { triangles = 0; numbers = 0; }
          const old = ids.mark;
          collect(pass, i, v, ids);
          numbers += ids.mark - old;
          maxNumbers = Math.max(numbers, maxNumbers);
        };
        const sheet = document.createElement('canvas');
        sheet.width = 1920; sheet.height = 1620;
        const ctx = sheet.getContext('2d')!;
        const put = async (i: number, w = 960) => {
          const bitmap = await createImageBitmap(await b.grab());
          const h = w * 9 / 16;
          ctx.drawImage(bitmap, (i * w) % 1920, Math.floor(i * w / 1920) * h, w, h);
          bitmap.close();
        };
        const edge = (s: number) => b.stage.road.halfR[s - b.stage.road.s0];
        const views = [[420, edge(420) + 0.24, 0.4, -0.32, -0.24, 58],
          [420, 0, 1.2, 0, -0.11, 60], [169, -4.5, 0.4, 0.8, -0.38, 54],
          [720, edge(720) + 0.5, 3, -1.1, -0.58, 60], [70, 0.2, 0.4, -0.9, -0.45, 56],
          [314, edge(314) + 3.5, 0.5, -0.8, -0.55, 58]];
        for (let j = 0; j < views.length; j++) {
          b.stand(...views[j]); b.r.reset = true; await b.frames(20); await put(j);
        }
        const stills = sheet.toDataURL().split(',')[1];
        sheet.height = 1440;
        b.r.motionBlur = 0;
        b.stand(420, edge(420) + 0.36, 0.5, -0.13, -0.16, 56);
        b.r.reset = true; await b.frames(20);
        const v = b.r.view;
        for (let j = 0; j < 12; j++) {
          for (let a = 0; a < 3; a++) v.pos[a] -= v.back[a] * 0.105;
          await put(j, 640);
        }
        const motion = sheet.toDataURL().split(',')[1];
        const err = g.gl.getError();
        return { stills, motion, maxTriangles, maxNumbers, err };
      });
      console.log(place, result.maxTriangles, 'triangles,', result.maxNumbers, 'IDs, GL error', result.err);
      if (result.err || result.maxTriangles > 2500000) throw Error('Cover budget or GL error');
      for (const key of ['stills', 'motion'] as const) {
        await Bun.write('shots/cover/' + place + '-' + key + '.png', Buffer.from(result[key], 'base64'));
      }
    } finally { await page.close(); }
  }
} finally { await browser.close(); }

