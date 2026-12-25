/**
 * Does the driver hold the wheel? Every car with the wheel straight ahead, a quarter turn, half a turn and at full lock, seen from the seat, by somebody
 * who looks back at the car, from the side and from above. For whoever builds a new car, and after every change to src/gfx/arms.ts.
 *   bun tools/arms.ts --cars bull,vesper [--out shots/arms/sheet] [--turns 0,90,180,370,-90,-180,-370] [--views seat,front,side,top,back,near,left,behind] [--size 960x600] [--port 5199] [--level 0]
 * One sheet per car: <out>-<car>.jpg, the turns from left to right, the views below each other. Degrees, positive = to the left.
 */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { CAR_SPEC, GARAGE, type CarId } from '../src/contracts.ts';
import { launch, MONTAGE, openPage } from './browser.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const cars = opt('cars', GARAGE.join(',')).split(',') as CarId[], out = opt('out', 'shots/arms/sheet'), turns = opt('turns', '0,90,180,370').split(',').map(Number), views = opt('views', 'seat,front,side').split(','), [w, h] = opt('size', '960x600').split('x').map(Number), stage = opt('stage', 'glen-1'), level = Number(opt('level', '0')); mkdirSync(dirname(out), { recursive: true });
const browser = await launch(); let failed = false;
try {
  const page = await openPage(browser, `http://127.0.0.1:${opt('port', '5199')}/?bench=1&stage=${stage}&w=${w}&h=${h}&scale=1&car=${cars[0]}`, w, h); await page.evaluate(() => { (window as any).bench.scene.car = (window as any).bench.pose(120, 0.2, 0); });
  for (const id of cars) {
    const spec = CAR_SPEC[id]; await page.evaluate(async id => { const { car } = (window as any).bench; await car.choose(id); await car.ready(true); }, id); const shots: string[] = [];
    for (const view of views) for (const turn of turns) {
      const png = await page.evaluate(async ([spec, view, turn, level]) => {
        const b = (window as any).bench, car = b.scene.car, c = b.scene.camera, q = car.quat, spin = (v: number[]) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
        const put = (v: number[]) => { const a = spin(v); return [car.pos[0] + a[0], car.pos[1] + a[1], car.pos[2] + a[2]]; }, [x, y, z] = spec.eye, chest = [x, y - 0.3, z - 0.25];
        const [from, to, fov, near] = view === 'seat' ? [[x, y + 0.05, z], [x, y + 0.05 - (spec.gaze ?? 1.15), z - 20], 60, 0.07] : view === 'back' ? [[x, y + 0.05, z], [x, y + 0.05 - (spec.gaze ?? 1.15), z + 20], 60, 0.07] : view === 'front' ? [[x * 0.4, y + 0.35, z - 3.6], chest, 24, 0.1] : view === 'side' ? [[x + (x < 0 ? -2.9 : 2.9), y + 0.15, z - 0.5], chest, 26, 0.1] : view === 'near' ? [[x + 0.75, y + 0.2, z - 0.75], chest, 60, 0.05] : view === 'left' ? [[x - 0.75, y + 0.2, z - 0.75], chest, 60, 0.05] : view === 'behind' ? [[x + 0.8, y + 0.2, z + 0.9], [x, y - 0.3, z], 60, 0.05] : [[x, y + 1.9, z + 0.1], chest, 34, 0.1];
        car.handwheel = turn * Math.PI / 180; car.wheels[0].steer = car.wheels[1].steer = car.handwheel / 11.5; c.mode = view === 'seat' || view === 'back' ? 'cockpit' : 'chase'; b.car.model.lods[0] = b.car.model.lods[level] ?? b.car.model.lods[0];
        const v = b.r.view; v.fov = fov * Math.PI / 180; v.look(put(from), put(to)); v.near = near; c.pos = [...v.pos]; c.right = [...v.right]; c.up = [...v.up]; c.back = [...v.back]; c.fov = v.fov; c.near = near; b.r.reset = true; b.r.motionBlur = 0; await b.frames(24);
        const blob: Blob = await b.grab(), bytes = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s);
      }, [spec, view, turn, level] as const);
      const file = `${out}-${id}-${view}-${turn}.png`; await Bun.write(file, Buffer.from(png, 'base64')); shots.push(file);
    }
    Bun.spawnSync([...MONTAGE, ...shots, '-tile', `${turns.length}x`, '-geometry', `${Math.min(w, Math.round(3200 / turns.length))}x+3+3`, '-background', '#222', '-quality', '92', `${out}-${id}.jpg`]); console.log(`${out}-${id}.jpg`);
  }
} catch (e) { failed = true; console.error(String((e as Error).stack ?? e).slice(0, 3000)); } finally { await browser.close(); }
process.exit(failed ? 1 : 0);
