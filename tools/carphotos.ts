/**
 * Photographs the cars for the page with the cups, in the garage, from the front at an angle: writes assets/ui/cars/<id>.webp, 640 pixels wide.
 *   bun tools/carphotos.ts [--cars fubuki,oni] [--port 5199] [--sheet shots/cars.jpg]        needs tools/dev.ts running and ImageMagick; without --cars it takes the prizes whose models exist
 */
import { mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { CAR_SPEC, CARS, ALL_CARS, type CarId } from '../src/contracts.ts';
import { frameOf } from '../src/shared/bikes.ts';
import { CUPS, PRIZE } from '../src/shared/prizes.ts';
import { firstView, whole } from '../src/game/showroom.ts';
import { launch, openPage } from './browser.ts';

const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]!; };
const cars = opt('cars', CUPS.flatMap(c => PRIZE[c] ?? []).filter(id => !CAR_SPEC[id].soon).join()).split(',').filter(Boolean) as CarId[], strange = cars.filter(id => !ALL_CARS.includes(id)); if (strange.length || !cars.length) throw new Error(strange.length ? `no such car: ${strange}` : 'no car to photograph');
const W = 1280, H = 908, FOV = 0.42, HEIGHT = 1.22, out = `${import.meta.dir}/../assets/ui/cars/`;

/** So far away that the car just fits, from side to side and up to whatever sits on its roof, and tilted so that it stands above the strip where the page writes its name. The car is at the origin, nose towards -Z. */
function stand(id: CarId) {
  const all = whole(id), side = firstView(id), mid = [(all.x[0] + all.x[1]) / 2, (all.z[0] + all.z[1]) / 2], aspect = W / H, wall = Math.min(11.1 / Math.abs(Math.sin(side)), 12.1 / Math.abs(Math.cos(side))); let far = 7, turn = side, tilt = 0.1;
  // The nearest corner of the sidecar outfit is empty. Put the three wheels over the name.
  const height = id === 'piggyback' ? .76 : HEIGHT, bars = id === 'longweekend' ? .28 : id === 'carousel' ? .16 : CAR_SPEC[id].wheelbase < 1.75 && CAR_SPEC[id].track < .5 ? .07 : 0; // on the stand one end of the handlebars points up
  const centre = id === 'sidekick' ? .46 : .5, floor = id === 'sidekick' ? .90 : .80;
  for (let round = 0; ; round++) {
    const sh = Math.sin(turn), ch = Math.cos(turn), sp = Math.sin(tilt), cp = Math.cos(tilt), there = Math.min(far, wall) /* a truck needs more room than there is: then a wider lens */, zoom = there / far / Math.tan(FOV / 2), pos = [mid[0]! + Math.sin(side) * there, height, mid[1]! + Math.cos(side) * there], back = [sh * cp, sp, ch * cp], right = [ch, 0, -sh], up = [-sh * sp, cp, -ch * sp];
    if (round === 60) return { pos, back, right, up, fov: 2 * Math.atan(1 / zoom), near: 0.075, mode: 'menu', cut: false };
    let left = 1, most = 0, low = 0, high = 1;
    for (let i = 0; i < 8; i++) {
      const v = [all.x[i & 1]! - pos[0]!, (i & 2 ? all.top + bars : 0) - height, all.z[i >> 2]! - pos[2]!], on = (a: number[]) => v[0]! * a[0]! + v[1]! * a[1]! + v[2]! * a[2]!, w = -on(back), x = 0.5 + 0.5 * on(right) * zoom / aspect / w, y = 0.5 - 0.5 * on(up) * zoom / w;
      left = Math.min(left, x); most = Math.max(most, x); low = Math.max(low, y); high = Math.min(high, y);
    }
    far *= 1 + 0.7 * (Math.max((most - left) / 0.97, (low - high) / 0.77) - 1); turn -= ((left + most) / 2 - centre) * aspect / zoom; tilt += (low - floor) / zoom;
  }
}

mkdirSync(out, { recursive: true }); const browser = await launch(); let failed = false;
try {
  const page = await openPage(browser, 'about:blank', W, H, false), port = opt('port', '5199');
  await page.route(/assets\/(ground|flora|plants|rocks|sky|props|animals|cover)\//, () => { /* never answered: the garage needs none of it */ });
  await page.addInitScript(() => { if (!location.host) return; localStorage.clear(); localStorage.setItem('foc.v1.settings', JSON.stringify({ renderScale: 1, asked: true, volumes: { master: 0, engine: 0, effects: 0, voice: 0, music: 0 } })); Document.prototype.hasFocus = () => true; });
  await page.addInitScript(() => { const Now = Date; window.Date = class extends Now { constructor(...when: []) { super(...(when.length ? when : ['2026-07-01T12:00'] as unknown as [])); } } as DateConstructor; }); // an ordinary day: these pictures stay all year, the fairy lights don't
  await page.goto(`http://127.0.0.1:${port}/`); await page.waitForFunction(() => window.game?.state.screen === 'title', null, { timeout: 60000 }); await page.waitForTimeout(400);
  for (let i = 0; i < 3 && await page.evaluate(() => window.game!.state.screen !== 'menu'); i++) { await page.keyboard.press('Enter', { delay: 40 }); await page.waitForTimeout(700); }
  await page.waitForFunction(() => !!window.game?.world?.standing || !!window.game?.state.error, null, { timeout: 60000 });
  for (const id of cars) {
    const shot = await page.evaluate(async ({ id, camera, paint, road }) => {
      const game = window.game!, world = game.world! as NonNullable<typeof game.world> & { garage(s: object): boolean }; if (game.state.error) throw new Error(game.state.error);
      delete (world as { garage?: unknown }).garage; const real = world.garage.bind(world); let drawn = 0, there = false;
      world.garage = scene => { const cut = there && !drawn; if (there) drawn++; return real({ ...scene, ...road && { tyres: 'road' }, camera: { ...camera, cut } }); }; // the page keeps drawing, but from where we stand
      if (paint) { // a dealer's car has no settings in the normal garage
        const { cars } = game.settings({});
        game.settings({ car: id, cars: { ...cars, [id]: { ...cars.vesper, paint, plain: paint.primary } } });
      } else game.settings({ car: id });
      const end = performance.now() + 60000; while (world.standing !== id) { if (performance.now() > end) throw new Error(`${id} never came`); await new Promise(r => setTimeout(r, 50)); }
      await world.carReady(true); there = true; while (drawn < 90) await new Promise(r => setTimeout(r, 30)); // time enough for the picture to settle and for doors to come down
      const blob = await world.snapshot(); if (!blob) throw new Error('no picture'); const bytes = new Uint8Array(await blob.arrayBuffer()); let raw = ''; for (let i = 0; i < bytes.length; i += 8192) raw += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(raw);
    }, { id, camera: stand(id), paint: CARS.includes(id) ? null : CAR_SPEC[id].works, road: !!frameOf(id)?.road /* a motorbike wears what it was drawn with */ });
    const png = `${out}${id}.png`; writeFileSync(png, Buffer.from(shot, 'base64')); const made = Bun.spawnSync(['magick', png, '-resize', '640x', '-unsharp', '0x0.6+0.5+0', '-quality', '82', '-define', 'webp:method=6', `${out}${id}.webp`], { stderr: 'inherit' }); unlinkSync(png); if (made.exitCode) throw new Error('magick');
    console.log(id, Bun.file(`${out}${id}.webp`).size, 'bytes');
  }
} catch (e) { failed = true; console.error(String((e as Error).stack ?? e).slice(0, 2500)); } finally { await browser.close(); }
const sheet = opt('sheet', ''); if (sheet && !failed) Bun.spawnSync(['magick', 'montage', '-label', '%t', ...cars.map(id => `${out}${id}.webp`), '-tile', '3x', '-geometry', '640x+6+6', '-background', '#222', '-fill', 'white', sheet]);
process.exit(failed ? 1 : 0);
