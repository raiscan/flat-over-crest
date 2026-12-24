/**
 * Pictures of the effects with a pretend car driving along the real road.
 *   bun test/fx/shoot.ts --stage jarvi-1 --out shots/fx/jarvi --cam chase --s 300 --speed 25 --slide 0.2 --shots 4 --every 20 --warm 150
 * --cam: chase (behind, low), side (stands beside the road, car passes), front (car comes at the camera), heli, still (no car; plain road view)
 * --car tarn: the real car instead of the box. --lamps: headlamps on.
 * --js "code": runs in the page first (bench in scope). --event "splash|land|impact:K|scrape|backfire": fired just before the first picture.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { launch, openPage } from '../../tools/browser.ts';

const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; }, flag = (n: string) => args.includes('--' + n);
const stage = opt('stage', 'glen-1'), out = opt('out', 'shots/fx/shot'), size = opt('size', '1920x1080').split('x').map(Number), scale = opt('scale', '0.8');
const o = { cam: opt('cam', 'chase'), s: Number(opt('s', '300')), d: Number(opt('d', '0')), speed: Number(opt('speed', '25')), slide: Number(opt('slide', '0.15')), spin: Number(opt('spin', '3')), shots: Number(opt('shots', '1')), every: Number(opt('every', '20')), warm: Number(opt('warm', '150')),
  js: opt('js', ''), event: opt('event', ''), perf: flag('perf'), car: !flag('nocar'), fov: Number(opt('fov', '55')), h: Number(opt('h', '0.9')), dist: Number(opt('dist', '7')), surface: Number(opt('surface', '-1')), wet: Number(opt('wet', '-1')), dt: 1 / Number(opt('fps', '60')), still: flag('still'), real: opt('car', ''), lamps: flag('lamps') };
mkdirSync(out.slice(0, out.lastIndexOf('/')), { recursive: true });
const browser = await launch(); let failed = false;
try {
  const page = await openPage(browser, `http://127.0.0.1:5199/?bench=1&w=${size[0]}&h=${size[1]}&scale=${scale}&stage=${stage}&with=fx${o.real ? '&car=' + o.real : ''}${opt('query', '') ? '&' + opt('query', '') : ''}`, size[0], size[1]);
  await page.evaluate(async o => {
    const b = (window as any).bench, r = b.r, road = b.stage.road, hit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 };
    if (o.js) await (0, eval)(`(async () => { ${o.js} })()`);
    if (o.still) r.motionBlur = 0;
    b.scene.lights.head = o.lamps; b.scene.lights.brake = false;
    if (o.car && !o.real && o.cam !== 'still') { const m = await import(`${location.origin}/part/test/fx/standin.ts`); b.standin = m.createStandin(r); r.things.push(b.standin); }
    const st = b.drive = { s: o.s - o.speed * o.warm * o.dt, t: 0, slide: o.slide, speed: o.speed, cam0: null as number[] | null };
    const at = (s: number) => Math.max(0, Math.min(road.count - 1, Math.round(s - road.s0)));
    b.before.unshift((dt: number) => {
      if (o.cam === 'still') { b.stand(o.s, o.d, o.h, 0, -0.05, o.fov); return; }
      st.s += st.speed * dt; st.t += dt; const i = at(st.s), psi = road.psi[i], yaw = st.slide * (0.75 + 0.25 * Math.sin(st.t * 1.3));
      const car = b.pose(st.s, o.d, yaw); car.vel = [-Math.sin(psi) * st.speed, road.grade[i] * st.speed, -Math.cos(psi) * st.speed]; car.speed = st.speed * Math.cos(yaw); car.s = st.s; car.d = o.d;
      { const fr = (st.s - road.s0) - Math.round(st.s - road.s0), ox = -Math.sin(psi) * fr, oz = -Math.cos(psi) * fr; car.pos[0] += ox; car.pos[2] += oz; car.pos[1] += road.grade[i] * fr; for (const w of car.wheels) { w.px += ox; w.pz += oz; } } // the pose snaps to whole metres of road: carry the rest
      car.wheels.forEach((w: any, k: number) => { b.ground.sample(w.px, w.pz, hit); w.surface = o.surface >= 0 ? o.surface : hit.surface; w.wet = o.wet >= 0 ? o.wet : hit.wet; w.py = hit.y; w.slipLat = st.speed * Math.sin(yaw) * (k >= 2 ? 1.25 : 0.6); w.slipLong = k >= 2 ? o.spin : o.spin * 0.5; w.spinRate = st.speed / 0.32; w.spin = st.s / 0.32; });
      b.scene.car = car; b.standin?.place(car);
      // camera
      const p = car.pos, f = [-Math.sin(psi), 0, -Math.cos(psi)], rt = [Math.cos(psi), 0, -Math.sin(psi)]; let pos: number[], look: number[] = [p[0], p[1] + 0.6, p[2]];
      if (o.cam === 'chase') pos = [p[0] - f[0] * o.dist + rt[0] * 1.2, p[1] + o.h, p[2] - f[2] * o.dist + rt[2] * 1.2];
      else if (o.cam === 'heli') { pos = [p[0] - f[0] * 16 + rt[0] * 9, p[1] + 9, p[2] - f[2] * 16 + rt[2] * 9]; }
      else if (o.cam === 'top') { pos = [p[0] - f[0] * (o.dist + 4), p[1] + o.h + 3, p[2] - f[2] * (o.dist + 4)]; look = [p[0] - f[0] * o.dist * 0.4, p[1], p[2] - f[2] * o.dist * 0.4]; }
      else { // fixed beside the road; chosen once
        if (!st.cam0) { const j = at(o.s + (o.cam === 'front' ? 26 : o.cam === 'rear' ? -22 : o.cam === 'side' ? 6 : 2)), q = road.psi[j], side = o.cam === 'side' ? o.dist + 3 : 3.4, x = road.x[j] + Math.cos(q) * side, z = road.z[j] - Math.sin(q) * side; st.cam0 = [x, b.ground.height(x, z) + o.h, z]; }
        pos = st.cam0;
      }
      pos[1] = Math.max(pos[1], b.ground.height(pos[0], pos[2]) + 0.25);
      r.view.fov = o.fov * Math.PI / 180; r.view.near = 0.1; r.view.look(pos, look); const c = b.scene.camera; c.pos = [...r.view.pos]; c.right = [...r.view.right]; c.up = [...r.view.up]; c.back = [...r.view.back]; c.fov = r.view.fov;
    });
    r.reset = true; r.g.timing = o.perf; await b.frames(o.warm, o.dt);
  }, o);
  const files: string[] = [];
  for (let i = 0; i < o.shots; i++) {
    const info = await page.evaluate(async ([o, i]) => {
      const b = (window as any).bench, car = b.scene.car;
      if (i === 0 && o.event && car) { const [type, k] = o.event.split(':'), w = car.wheels[1], pos = [w.px, w.py + 0.3, w.pz];
        b.scene.events = type === 'splash' ? [{ type, size: Number(k ?? 1), pos }] : type === 'land' ? [{ type, speed: Number(k ?? 5) }] : type === 'impact' ? [{ type, kind: Number(k ?? 0), speed: 12, pos: [w.px, w.py + 0.6, w.pz], normal: [0, 0, 1] }] : type === 'scrape' ? [{ type, speed: 20, pos, surface: 12 }] : [{ type: 'backfire' }]; }
      if (i > 0 || o.event) await b.frames(i === 0 ? 4 : o.every, o.dt);
      const blob: Blob = await b.grab(); const bytes = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let k = 0; k < bytes.length; k += 32768) s += String.fromCharCode(...bytes.subarray(k, k + 32768));
      return { png: btoa(s), times: Object.fromEntries(b.r.g.times), err: b.r.g.gl.getError(), draws: b.r.g.stats.draws, wheels: car ? car.wheels.map((w: any) => `${w.surface}/${w.wet.toFixed(2)}`).join(' ') : '' };
    }, [o, i] as const);
    const file = `${out}${o.shots > 1 ? '-' + String(i + 1).padStart(2, '0') : ''}.png`; writeFileSync(file, Buffer.from(info.png, 'base64')); files.push(file);
    if (i === o.shots - 1) console.log(file, info.err ? 'GL error ' + info.err : '', 'surface/wet', info.wheels, o.perf ? Object.entries(info.times).map(([k, v]) => `${k} ${(v as number).toFixed(2)}`).join(', ') : '');
  }
  if (o.shots > 1) { const cols = o.shots >= 9 ? 4 : o.shots >= 4 ? 2 : o.shots; execFileSync('montage', [...files, '-tile', `${cols}x`, '-geometry', `${o.shots >= 9 ? 640 : 960}x+4+4`, '-background', '#111', '-quality', '88', `${out}-sheet.jpg`]); console.log(`${out}-sheet.jpg`); }
} catch (e) { failed = true; console.error(String((e as Error).message).slice(0, 5000)); } finally { await browser.close(); }
process.exit(failed ? 1 : 0);
