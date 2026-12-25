/**
 * Pictures from the renderer without a window. Usage:
 *   bun tools/shot.ts --out shots/a --size 1920x1080 --scale 0.75 --query "stage=glen-1" "120,0,1.4,0,-0.05,60" "300,2,0.8,0.4"
 * Each view is s,d,height,yaw,pitch,fov on the road, or o:angle,up,distance,fov,height round the car (put there with --car "s,d,yaw"),
 * or c:s,d,yaw = the chase camera behind a car standing there. --sheet N puts all views on one page, N in a row. Options: --perf (timings), --frames N, --js "code run with bench in scope before the pictures"
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, openPage } from './browser.ts';

const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const flag = (n: string) => { const i = args.indexOf('--' + n); if (i < 0) return false; args.splice(i, 1); return true; };
const out = opt('out', 'shots/shot'), size = opt('size', '1920x1080').split('x').map(Number), scale = opt('scale', '1'), query = opt('query', ''), frames = Number(opt('frames', '40')), js = opt('js', ''), port = opt('port', '5199'), perf = flag('perf'), sheet = Number(opt('sheet', '0')), place = opt('car', ''), still = flag('still'), debug = Number(opt('debug', '0'));
mkdirSync(out.includes('/') ? out.slice(0, out.lastIndexOf('/')) : '.', { recursive: true });
const browser = await launch(); let failed = false;
try {
  const page = await openPage(browser, `http://127.0.0.1:${port}/?bench=1&w=${size[0]}&h=${size[1]}&scale=${scale}&${query}`, size[0], size[1]);
  const views = args.filter(a => /^([oc]:)?[-0-9.,]+$/.test(a)); if (place) await page.evaluate(([s, d, yaw]) => { const b = (window as any).bench; b.scene.car = b.pose(s, d ?? 0, yaw ?? 0); }, place.split(',').map(Number));
  if (js) await page.evaluate(js);
  for (const [i, v] of (views.length ? views : ['100']).entries()) {
    const round = v.startsWith('o:') ? 1 : v.startsWith('c:') ? 2 : 0, n = v.replace(/^.:/, '').split(',').map(Number);
    const info = await page.evaluate(async ([n, frames, perf, still, debug, round]) => {
      const b = (window as any).bench; if (round === 2) { b.scene.car = b.pose(n[0], n[1] ?? 0.3, n[2] ?? 0); b.car.reset(); b.orbit(0, 13, 6.1, 47, 0.95); b.r.probe.restart(); } else if (round) b.orbit(...n); else b.stand(...n); b.r.debug = debug; b.r.reset = true; b.r.g.timing = perf; if (still) b.r.motionBlur = 0; const t = performance.now(); await b.frames(frames); const ms = (performance.now() - t) / (frames as number);
      const blob: Blob = await b.grab(); const bytes = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return { png: btoa(s), ms, draws: b.r.g.stats.draws, tris: b.r.g.stats.triangles, mem: b.r.g.textureBytes, times: Object.fromEntries(b.r.g.times), err: b.r.g.gl.getError() };
    }, [n, frames, perf, still, debug, round] as const);
    const file = `${out}${views.length > 1 ? '-' + (i + 1) : ''}.png`; writeFileSync(file, Buffer.from(info.png, 'base64'));
    console.log(file, `${info.ms.toFixed(1)} ms/frame, ${info.draws} draws, ${(info.tris / 1e6).toFixed(2)} M triangles, ${(info.mem / 1048576).toFixed(0)} MB pictures${info.err ? ', GL error ' + info.err : ''}`, perf ? Object.entries(info.times).map(([k, v]) => `${k} ${(v as number).toFixed(2)}`).join(', ') : '');
  }
  if (sheet) { const files = views.map((_, i) => `${out}${views.length > 1 ? '-' + (i + 1) : ''}.png`); Bun.spawnSync(['magick', 'montage', ...files, '-tile', `${sheet}x`, '-geometry', `${Math.round(2400 / sheet)}x+4+4`, '-background', '#222', `${out}.jpg`]); console.log(`${out}.jpg`); }
} catch (e) { failed = true; console.error(String((e as Error).message).slice(0, 4000)); } finally { await browser.close(); }
process.exit(failed ? 1 : 0);
