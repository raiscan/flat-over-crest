import { expect, spyOn, test } from 'bun:test';
import * as files from '../../src/shared/files.ts';
import { patterns } from '../../src/gfx/people/index.ts';
import { crowdClothes, crowdFiles } from '../../src/gfx/props/index.ts';
import { cotton, shirts, skin, thread, waterproof } from '../../src/gfx/props/dyes.ts';
import { racks, tailor } from '../../src/gfx/props/tailor.ts';

test('two players and the next road share the same clothes, even if the worker fails', async () => {
  let count = 0, stopped = 0, replies = 0;
  const spawn = spyOn(files, 'spawnWorker').mockImplementation(name => {
    if (name !== 'crowd') return null;
    count++;
    if (count === 1) {
      const w = new Worker(new URL('../../src/crowd/worker.ts', import.meta.url).href);
      w.addEventListener('message', () => replies++);
      return w;
    }
    if (count === 2) return { postMessage() { throw Error('no message'); }, terminate() { stopped++; } } as unknown as Worker;
    if (count === 3) {
      const w = { postMessage() { queueMicrotask(() => w.onerror!.call(w, {} as ErrorEvent)); },
        terminate() { stopped++; } } as unknown as Worker;
      return w;
    }
    return null;
  });
  try {
    const first = crowdClothes('glen'), second = crowdClothes('coast');
    expect(first === second).toBe(true);
    const { levels } = await patterns();
    const wet = await first;
    expect(wet).toEqual(tailor(levels.slice(1),'wet'));
    expect(levels.every(level => level.vertices.byteLength > 0 && level.index.byteLength > 0)).toBe(true);
    const snow = await crowdClothes('fjell'), warm = await crowdClothes('medina'), market = await crowdClothes('turnip');
    expect(await crowdClothes('savanna') === warm).toBe(true);
    expect(await crowdClothes('noel') === snow).toBe(true);
    expect(await crowdClothes('sakura') === market).toBe(true);
    expect([count, stopped, replies]).toEqual([4,2,1]);
    for (const [i, suits] of [wet, snow, warm, market].entries()) {
      for (const [id, sizes] of suits.entries()) {
        const shirt = sizes[0][0];
        const top = [racks.wet,racks.snow,racks.warm,racks.market][i][id];
        expect(shirt.color!.some((tile,k) => k%4 === 3 && tile === top)).toBe(true);
      }
    }
    expect(crowdFiles('coast')).toEqual(['props/crowd-wet.glb']);
    expect(crowdFiles('medina')).toEqual(['props/crowd-wet.glb','props/crowd-warm.glb']);
    expect(crowdFiles('noel')).toEqual(['props/crowd-wet.glb','props/crowd-snow.glb']);
  } finally { spawn.mockRestore(); }
});

// Oklab from linear RGB. Compare in the same daylight and two later, warmer lights.
function lab(pigment: number[], sun: number[], shade: number) {
  const [r,g,b] = pigment.map((c,i) => c * sun[i] * shade);
  const l = Math.cbrt(.412221*r+.536333*g+.051446*b), m = Math.cbrt(.211903*r+.680700*g+.107397*b), s = Math.cbrt(.088302*r+.281719*g+.629979*b);
  return [.210454*l+.793618*m-.004072*s, 1.977998*l-2.428592*m+.450594*s, .025904*l+.782772*m-.808676*s];
}

test('plain summer shirts stay distinct from the skin of either arm in evening light', () => {
  const mix = (a: number[], b: number[], t: number) => a.map((c,i) => c+(b[i]-c)*t);
  let nearest = Infinity;
  for (const sun of [[1,1,1], [1,.70,.43], [1,.58,.29]]) {
    const arms = skin.flatMap(s => [.90,.94,.98,1.02,1.06].map(k => lab(s,sun,k)));
    for (const [i,dye] of cotton.entries()) for (let j = 0; j < shirts.length; j++) {
      const linen = mix(thread(i,j),dye,.31);
      const plain = [linen,mix(linen,dye,.58),mix(linen,dye,.53),mix(linen,[.94,.884,.717],.64),dye,dye.map(v => .75*v)];
      for (const swatch of plain) for (const shade of [.9,.95,1]) {
        const [l,a,b] = lab(swatch,sun,shade);
        for (const c of arms) nearest = Math.min(nearest, Math.hypot(c[0]-l,c[1]-a,c[2]-b));
      }
    }
  }
  expect(nearest).toBeGreaterThan(.05);
  expect(cotton.filter((d,i) => d === waterproof[i] && thread(i) === shirts[Math.floor((i+.5)*10/12)]).length).toBeGreaterThanOrEqual(6);
});
