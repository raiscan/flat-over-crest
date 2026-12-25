/**
 * Photographs of the animals in the real renderer (workbench, server on port 5199). Usage:
 *   bun tools/animals.ts --stage terra-2 --out shots/animals/t2 [--size 1920x1080] [--sheet 3] view view ...
 * A view is  g<group>:<metres before>            the driver's eye on the road, looking along it (the metres nearest to one from which the group is seen)
 *            g<group>:look:<metres before>:<fov> from the road, but looking at the group
 *            a<animal>:<angle>,<up>,<metres>[,<fov>]  round one animal: 0 = from the front, 90 = its right side
 *            acroc2:<...>                     the same for the third crocodile
 *            b<flock>:<angle>,<up>,<metres>[,<fov>[,<bird>]]  a bird of a flock (the list of flocks is printed first)
 *            f<flock>:<metres before>            the driver's eye before a flock
 *            all                                 every group once, as the driver first sees it well
 * Options: --run S (let S seconds pass first), --horn (sounding meanwhile), --car s,d (a car standing there), --lamps, --perf, --query "look=fjell_night", --js code
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { launch, MONTAGE, openPage } from './browser.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; }, flag = (n: string) => { const i = args.indexOf('--' + n); if (i < 0) return false; args.splice(i, 1); return true; };
const stage = opt('stage', 'terra-2'), out = opt('out', 'shots/animals/' + stage), [w, h] = opt('size', '1920x1080').split('x').map(Number), sheet = Number(opt('sheet', '0')), run = Number(opt('run', '0.7')), car = opt('car', ''), query = opt('query', ''), scale = opt('scale', '1'), js = opt('js', ''), horn = flag('horn'), lamps = flag('lamps'), perf = flag('perf'), live = flag('live');
mkdirSync(dirname(out), { recursive: true }); const browser = await launch(), files: string[] = []; let failed = false;
try {
  const page = await openPage(browser, `http://127.0.0.1:${opt('port', '5199')}/?bench=1&w=${w}&h=${h}&scale=${scale}&stage=${stage}&with=cover,props&car=vesper${live ? '&live=1' : ''}&${query}`, w, h);
  const groups = await page.evaluate(async ([car, horn, lamps]) => {
    (window as any).species = (await import(/* @vite-ignore */ `${location.origin}/part/src/gfx/animals/species.ts`)).SPECIES; const b = (window as any).bench, m = await import(/* @vite-ignore */ `${location.origin}/part/src/gfx/animals/index.ts`), a = m.createAnimals(b.r); await a.load(b.stage, b.ground); await b.r.g.finishPrograms(); b.r.things.push(a); b.parts.animals = a; b.horn = horn; b.before.push((dt: number) => a.update(dt, b.r.time, b.scene.car, b.horn));
    if (car) { const [s, d] = (car as string).split(',').map(Number); b.scene.car = b.pose(s, d ?? 0); } if (lamps) b.scene.lights.head = true; (window as any).flocks = a.birds.flocks.map((f: any, i: number) => `f${i} s ${f.s.toFixed(0)} ${f.kind} x${f.count} ${f.way}`); return a.herds;
  }, [car, horn, lamps] as const);
  for (const [i, g] of groups.entries()) console.log(`g${i} s ${g.s.toFixed(0)} ${g.names} a${g.first}-${g.first + g.count - 1} seen ${g.seen.map((q: number[]) => q.map(v => v.toFixed(0)).join('/')).join(' ')}`);
  console.log((await page.evaluate(() => (window as any).flocks)).join('\n')); if (js) await page.evaluate(js); const views = args.flatMap(a => a === 'all' ? groups.map((_: unknown, i: number) => `g${i}:60`) : [a]);
  for (const v of views) {
    const info = await page.evaluate(async ([v, run, perf]) => {
      const b = (window as any).bench, r = b.r, A = b.parts.animals, [who, ...rest] = (v as string).split(':'), kind = (window as any).species[who.slice(1).replace(/\d+$/, '')], n = kind ? A.all.map((a: any, i: number) => a.kind === kind ? i : -1).filter((i: number) => i >= 0)[Number(who.match(/\d+$/)?.[0] ?? 0)] : Number(who.slice(1)); r.g.timing = perf; let aim: (() => void) | null = null;
      const look = (from: number[], to: number[], fov: number) => { r.view.fov = fov * Math.PI / 180; r.view.look(from, to); r.view.near = 0.1; const c = b.scene.camera; c.pos = [...r.view.pos]; c.right = [...r.view.right]; c.up = [...r.view.up]; c.back = [...r.view.back]; c.fov = r.view.fov; };
      if (who[0] === 'g') {
        const g = A.herds[n], first = rest[0] === 'look' ? 1 : 0, back = Number(rest[first] ?? 60), spot = g.seen.length ? g.seen.reduce((p: number[], q: number[]) => Math.abs(q[1] - back) < Math.abs(p[1] - back) ? q : p) : [g.s - back, back];
        aim = () => { if (first) { const R = b.stage.road, i = Math.max(0, Math.round(spot[0] - R.s0)), y = b.ground.height(g.x, g.z); look([R.x[i], R.y[i] + 1.3, R.z[i]], [g.x, y + (g.names === 'giraffe' ? 2.4 : 1), g.z], Number(rest[2] ?? 14)); } else b.stand(spot[0], 0.35, 1.25, 0, -0.03, 62); };
      } else if (who[0] === 'f') { const f = A.birds.flocks[n]; aim = () => b.stand(f.s - Number(rest[0] ?? 80), 0.35, 1.25, 0, 0.02, 62);
      } else if (who[0] === 'b') { const f = A.birds.flocks[n], q = (rest[0] ?? '60,8,8').split(',').map(Number), e = q[1] * Math.PI / 180; aim = () => { const a = A.birds.all[f.first + (q[4] ?? 0)], an = a.yaw + q[0] * -Math.PI / 180; look([a.x - Math.sin(an) * Math.cos(e) * q[2], a.y + Math.sin(e) * q[2], a.z - Math.cos(an) * Math.cos(e) * q[2]], [a.x, a.y, a.z], q[3] ?? 40); };
      } else { const a = A.all[n], q = (rest[0] ?? '60,8,8').split(',').map(Number), an = a.yaw + q[0] * -Math.PI / 180, e = q[1] * Math.PI / 180, high = A.herds.find((g: any) => n >= g.first && n < g.first + g.count)?.names === 'giraffe' ? 2.6 : a.kind.body * 0.75; aim = () => { const at = [a.x, a.y + (q[4] ?? high), a.z], p = [at[0] - Math.sin(an) * Math.cos(e) * q[2], at[1] + Math.sin(e) * q[2], at[2] - Math.cos(an) * Math.cos(e) * q[2]]; p[1] = Math.max(p[1], b.ground.height(p[0], p[2]) + 0.25); look(p, at, q[3] ?? 45); }; }
      aim(); r.reset = true; await b.frames(Math.max(24, Math.round((run as number) * 60)), 1 / 60, who[0] === 'a' || who[0] === 'b' ? aim : undefined); const t0 = performance.now(); if (perf) await b.frames(60); const ms = (performance.now() - t0) / 60;
      const bytes = new Uint8Array(await (await b.grab()).arrayBuffer()); let t = ''; for (let i = 0; i < bytes.length; i += 32768) t += String.fromCharCode(...bytes.subarray(i, i + 32768)); return { png: btoa(t), ms, err: r.g.gl.getError(), draws: r.g.stats.draws, tris: r.g.stats.triangles, times: Object.fromEntries(r.g.times) };
    }, [v, run, perf] as const);
    const file = `${out}-${v.replace(/[^a-z0-9]+/gi, '_')}.png`; writeFileSync(file, Buffer.from(info.png, 'base64')); files.push(file); console.log(file, info.err ? `GL error ${info.err}` : '', perf ? `${info.ms.toFixed(1)} ms, ${info.draws} draws, ${info.tris} triangles: ${Object.entries(info.times).map(([k, x]) => `${k} ${(x as number).toFixed(2)}`).join(', ')}` : '');
  }
} catch (e) { failed = true; console.error(String((e as Error).stack ?? e).slice(0, 3000)); } finally { await browser.close(); }
if (sheet && files.length) { Bun.spawnSync([...MONTAGE, ...files, '-tile', `${sheet}x`, '-geometry', `${Math.round(2700 / sheet)}x+4+4`, '-background', '#222', `${out}.jpg`]); console.log(`${out}.jpg`); }
process.exit(failed ? 1 : 0);
