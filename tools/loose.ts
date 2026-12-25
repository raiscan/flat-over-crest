/**
 * What happens to the things beside the road, moment by moment: the car runs into one of them, and the same crash is seen again from other places in the replay.
 *   bun tools/loose.ts --stage glen-1 --list                     what stands there, by its number
 *   bun tools/loose.ts --stage glen-1 --what bale0 [--nth 0] --kmh 100 [--off 0.3] [--run 8] [--cams chase,side,cockpit,replay] [--from -0.1] [--every 0.12] [--n 10] [--slow 0.25] [--port 5216] [--size 960x540] [--set '{"quality":"high"}'] --out shots/loose/bale
 * --what: a model (bale0, bale1, arrow_L, sign, split, snowpole, flags, fence, tape, start …). --off: metres to the right of its middle that the car aims at. --along 30: along a fence, so far. --run: metres the car has before it gets there (a snow bank may be in the way).
 * The first camera sees it live, the others see the replay; `side` stands beside it, `near` close to it, `behind` where the car came from. Writes <out>-<camera>.jpg.
 */
import { dirname } from 'node:path';
import { mkdirSync } from 'node:fs';
import { launch, MONTAGE, openPage, until } from './browser.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; }, has = (n: string) => args.includes('--' + n), num = (n: string, d: number) => Number(opt(n, String(d)));
const out = opt('out', 'shots/loose/crash'), [w, h] = opt('size', '960x540').split('x').map(Number), cams = opt('cams', 'chase,side').split(','), n = num('n', 10), from = num('from', -0.1), every = num('every', 0.12); mkdirSync(dirname(out), { recursive: true });
const settings = { car: opt('car', 'vesper'), rayTracing: true, renderScale: num('scale', 1), volumes: { master: 0, engine: 0, effects: 0, voice: 0, music: 0 }, ...JSON.parse(opt('set', '{}')) };
const browser = await launch(['--disable-background-timer-throttling']); let failed = false;
try {
  const page = await openPage(browser, 'about:blank', w, h, false);
  await page.addInitScript(settings => { // the clock of the pictures is in our hands, as in tour.ts
    if (!location.host) return; navigator.getGamepads = () => []; const real = window.requestAnimationFrame.bind(window), queue: FrameRequestCallback[] = [], hold = { on: false, now: 0 };
    window.requestAnimationFrame = cb => hold.on ? queue.push(cb) : real(t => { hold.now = Math.max(hold.now, t); if (hold.on) queue.push(cb); else cb(hold.now); });
    (window as any).film = { hold(on: boolean) { hold.on = on; if (!on) for (const cb of queue.splice(0)) window.requestAnimationFrame(cb); }, waiting: () => queue.length, step(ms: number) { hold.now += ms; for (const cb of queue.splice(0)) cb(hold.now); } };
    localStorage.setItem('foc.v1.settings', JSON.stringify(settings)); Document.prototype.hasFocus = () => true;
  }, settings);
  await page.goto(`http://127.0.0.1:${opt('port', '5199')}/`); await until(page, () => (window as any).game?.state.ready);
  await page.evaluate(id => { void (window as any).game.start(id); }, opt('stage', 'glen-1')); await until(page, () => { const s = (window as any).game.state; return s.ready && s.screen === 'drive'; });
  await page.evaluate(() => (window as any).film.hold(true)); await page.waitForFunction(() => (window as any).film.waiting() > 0, null, { polling: 10 });
  await page.evaluate(() => {
    const g = (window as any).game, f = (window as any).film, road = g.state.data.road, breathe = () => new Promise<void>(r => { const m = new MessageChannel(); m.port1.onmessage = () => r(); m.port2.postMessage(0); });
    const things = g.world.loose.loose.things.map((t: any) => { let best = Infinity, i = 0; for (let j = 0; j < road.count; j++) { const d = (road.x[j] - t.x) ** 2 + (road.z[j] - t.z) ** 2; if (d < best) { best = d; i = j; } } const c = Math.cos(road.psi[i]), s = Math.sin(road.psi[i]), d = (t.x - road.x[i]) * c - (t.z - road.z[i]) * s; return { t, s: road.s0 + i, d, off: Math.abs(d) - (d < 0 ? road.halfL[i] : road.halfR[i]) }; }).filter((x: any) => x.s > 60 && x.s < g.state.length - 40);
    const tool = (window as any).tool = {
      things, view: null as null | string, eye: null as any, first: false,
      async step(n: number, ms = 1000 / 60) { for (let i = 0; i < n; i++) { f.step(ms); if (i % 8 === 7) await breathe(); } },
      async shot() { const c = document.querySelector<HTMLCanvasElement>('#view')!, blob = await new Promise<Blob>(r => c.toBlob(b => r(b!), 'image/jpeg', 0.93)), bytes = new Uint8Array(await blob.arrayBuffer()); let t = ''; for (let i = 0; i < bytes.length; i += 32768) t += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(t); },
    };
    const real = g.world.frame.bind(g.world); g.world.frame = (scene: any) => { // a camera of our own that stands still
      if (!tool.view) return real(scene); const { x, y, z, dx, dz } = tool.eye, side = -(Math.sign(tool.eye.d) || 1), v = tool.view, px = -dz * side, pz = dx * side, at = v === 'near' ? [x + px * 3.6 + dx * 1.5, y + 1.3, z + pz * 3.6 + dz * 1.5] : v === 'behind' ? [x - dx * 11 + px * 1.5, y + 2.4, z - dz * 11 + pz * 1.5] : [x + px * 9 + dx * 5, y + 2, z + pz * 9 + dz * 5], look = v === 'near' ? [x + dx * 1.5, y + 0.8, z + dz * 1.5] : [x + dx * 7, y + 1.2, z + dz * 7];
      const ground = g.world.r.terrain; void ground; let bx = at[0] - look[0], by = at[1] - look[1], bz = at[2] - look[2]; const l = Math.hypot(bx, by, bz); bx /= l; by /= l; bz /= l; const k = Math.hypot(bx, bz), right = [bz / k, 0, -bx / k], up = [by * right[2], bz * right[0] - bx * right[2], -by * right[0]];
      const cut = tool.first; tool.first = false; return real({ ...scene, camera: { ...scene.camera, pos: at, right, up, back: [bx, by, bz], fov: 0.95, near: 0.1, mode: 'replay', cut: cut || scene.camera.cut } });
    };
  });
  if (has('list')) for (const line of await page.evaluate(() => { const all = (window as any).tool.things, seen: Record<string, number> = {}; return all.map((x: any) => { const n = seen[x.t.model] = (seen[x.t.model] ?? -1) + 1; return `${x.t.model} ${n}: ${x.s} m, ${x.off.toFixed(1)} m off the road ${x.d < 0 ? 'left' : 'right'}`; }) as string[]; })) console.log(line);
  else {
    // the crash itself
    const save = async (cam: string, shots: string[], label: (i: number) => string) => { const files: string[] = []; for (let i = 0; i < shots.length; i++) { const name = `${out}-${cam}-${i}.jpg`; await Bun.write(name, Buffer.from(shots[i], 'base64')); files.push('-label', label(i), name); } Bun.spawnSync([...MONTAGE, ...files, '-tile', '4x', '-geometry', `${Math.min(w, 800)}x+3+3`, '-background', '#222', '-fill', '#ddd', '-pointsize', '18', `${out}-${cam}.jpg`]); if (!has('keep')) for (const f of files.filter(f => f.endsWith('.jpg'))) await Bun.file(f).unlink(); console.log(`${out}-${cam}.jpg`); };
    const live = await page.evaluate(async ([what, nth, kmh, off, along, cam, from, every, n, start]) => {
      const g = (window as any).game, tool = (window as any).tool, x = tool.things.filter((x: any) => x.t.model === what)[nth as number]; if (!x) throw new Error(`no ${what} ${nth} here`); const t = x.t, v = kmh as number / 3.6, car = g.state.car, road = g.state.data.road; g.drive({ throttle: 0, brake: 0, steer: 0, handbrake: 0, shiftUp: false, shiftDown: false }); g.skipCountdown(); g.skipCountdown(); g.setCamera(cam);
      const psi = road.psi[Math.round(x.s - road.s0)]; let ax = t.x + Math.cos(psi) * (off as number), az = t.z - Math.sin(psi) * (off as number), ex = -Math.sin(psi), ez = -Math.cos(psi);
      if (along) { const s = t.cos * ex - t.sin * ez > 0 ? 1 : -1, side = -Math.sign(x.d); ex = t.cos * s; ez = -t.sin * s; ax = t.x - ex * t.half + Math.cos(psi) * side * 0.75; az = t.z - ez * t.half - Math.sin(psi) * side * 0.75; }
      const run = (start as number) || Math.max(12, v * 0.55), s0 = Math.max(8, x.s - run); g.teleport(s0); { const a = along ? Math.atan2(-ex, -ez) : road.psi[Math.round(s0 - road.s0)], sx = ax + Math.sin(a) * run, sz = az + Math.cos(a) * run; car.pos[0] = sx; car.pos[2] = sz; car.pos[1] = g.world.loose.loose.ground.height(sx, sz) + 0.15; } /* in line with it, or the push from the side would tip the car over */ await tool.step(12); const shots: string[] = [], times: number[] = []; let hit = NaN, gone = 0, slid = false; tool.eye = { x: ax, y: t.y, z: az, d: x.d, dx: ex, dz: ez };
      for (let i = 0; i < (isNaN(hit) ? 240 : 1500) && shots.length < (n as number); i++) {
        const dx = ax - car.pos[0], dz = az - car.pos[2], far = Math.hypot(dx, dz), ahead = dx * ex + dz * ez; if (far < 3.2) slid = true;
        if (!slid) { car.vel[0] = dx / far * v; car.vel[2] = dz / far * v; } else if (along && -ahead < (along as number)) { car.vel[0] = ex * v + (ax + ex * -ahead - car.pos[0]) * 2; car.vel[2] = ez * v + (az + ez * -ahead - car.pos[2]) * 2; } else if (isNaN(hit) && ahead > -2) { car.vel[0] = ex * v; car.vel[2] = ez * v; }
        const due = isNaN(hit) ? -(far - 2.4) / v : g.now() - hit; if (due >= (from as number) + shots.length * (every as number) - 1e-3) { await tool.step(1); shots.push(await tool.shot()); times.push(due); } else await tool.step(1);
        const now = g.world.loose.loose.things.reduce((n: number, t: any) => n + (t.gone ? 1 : 0), 0); if (now && !gone) hit = g.now(); gone = now;
      }
      if (g.state.error) throw new Error(g.state.error); return { shots, times, hit, gone, awake: g.world.loose.loose.awake, bodies: g.world.loose.loose.bodies.length, s: x.s, off: x.off, speed: car.speed * 3.6 };
    }, [opt('what', 'bale0'), num('nth', 0), num('kmh', 100), num('off', 0), num('along', 0), cams[0], from, every, n, num('run', 0)] as const); if (isNaN(live.hit)) throw new Error('it was not struck: try another --off or a shorter --run');
    console.log(`${opt('what', 'bale0')} at ${live.s} m, ${live.off.toFixed(1)} m off the road: struck at ${live.hit.toFixed(2)} s, ${live.gone} things gone, ${live.bodies} pieces, ${live.awake} still moving, car at ${live.speed.toFixed(0)} km/h`); await save(cams[0], live.shots, i => `at ${live.times[i].toFixed(2)} s`);
    if (cams.length > 1) {
      await page.evaluate(async () => { const g = (window as any).game, tool = (window as any).tool; await tool.step(200); g.finish(); await tool.step(120); g.replay(); await tool.step(2); g.state.replay.playing = false; });
      for (const cam of cams.slice(1)) {
        const shots = await page.evaluate(async ([cam, hit, from, every, n, slow]) => {
          const g = (window as any).game, tool = (window as any).tool, p = g.state.replay, own = ['side', 'near', 'behind'].includes(cam as string), shots: string[] = []; tool.view = own ? cam : null; tool.first = true; if (!own) g.setCamera(cam);
          p.time = Math.max(0, (hit as number) + (from as number) - 0.6); p.speed = 1; p.playing = true; await tool.step(1); for (let i = 0; i < 4000 && shots.length < (n as number); i++) { const due = p.time - (hit as number); if (due > (from as number) - 0.2) p.speed = slow; if (due >= (from as number) + shots.length * (every as number) - 1e-3) { shots.push(await tool.shot()); } await tool.step(1); }
          p.playing = false; if (g.state.error) throw new Error(g.state.error); return shots;
        }, [cam, live.hit, from, every, n, num('slow', 1)] as const); await save(cam, shots, i => `at ${(from + i * every).toFixed(2)} s`);
      }
    }
  }
} catch (e) { failed = true; console.error(String((e as Error).stack ?? e).slice(0, 2500)); } finally { await browser.close(); }
process.exit(failed ? 1 : 0);
