/** One view, several settings, one sheet. bun tools/variants.ts --out shots/v --query stage=glen-1 --view "100,0,1.4,0,-0.05,60" "name=js code" ... [--port 5199] (code sees r = Renderer, a = its AirLook, b = the bench; may be async; `look('glen_break', {changes})` swaps the whole sky). Views may also be c:s,d,yaw (chase camera behind a car) or o:s,d,yaw,angle,up,distance,fov,height (round a car standing there) */
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, openPage } from './browser.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const out = opt('out', 'shots/v'), query = opt('query', 'stage=glen-1'), views = opt('view', '100,0,1.4,0,-0.05,60').split(';'), size = opt('size', '1280x720').split('x').map(Number), scale = opt('scale', '1'), cols = opt('cols', '3'), frames = Number(opt('frames', '30')), port = opt('port', '5199');
mkdirSync(out.includes('/') ? out.slice(0, out.lastIndexOf('/')) : '.', { recursive: true });
const browser = await launch(), files: string[] = [];
try {
  const page = await openPage(browser, `http://127.0.0.1:${port}/?bench=1&w=${size[0]}&h=${size[1]}&scale=${scale}&${query}`, size[0], size[1]);
  await page.evaluate(() => { (window as any).keep = JSON.stringify((window as any).bench.r.air); });
  for (const v of views) for (const [i, a] of args.entries()) {
    const at = a.indexOf('='), name = a.slice(0, at), code = a.slice(at + 1);
    const png = await page.evaluate(async ([n, code, frames, kind]) => {
      const b = (window as any).bench, r = b.r; r.air = JSON.parse((window as any).keep); const look = async (id: string, more: any = {}) => { const from = JSON.parse(JSON.stringify(b.AIRS[id])); for (const [k, v] of Object.entries(more)) from[k] = v && typeof v === 'object' && !Array.isArray(v) ? { ...from[k], ...(v as object) } : v; r.air = from; await r.sky.load(from, b.roadAhead(b.stage)); r.shadows.fresh = true; };
      const AsyncFunction = (async () => {}).constructor as any; if ((window as any).skyChanged) { await look(b.stage.spec.look); (window as any).skyChanged = false; } if ((code as string).includes('look(')) (window as any).skyChanged = true;
      await new AsyncFunction('r', 'a', 'b', 'look', code as string)(r, r.air, b, look); const v = n as number[]; if (kind === 'c') { b.scene.car = b.pose(v[0], v[1] ?? 0.3, v[2] ?? 0); b.car.reset(); b.orbit(0, 13, 6.1, 50, 0.95); r.probe.restart(); } else if (kind === 'o') { b.scene.car = b.pose(v[0], v[1], v[2]); b.car.reset(); b.orbit(...v.slice(3)); r.probe.restart(); } else b.stand(...v); r.reset = true; await b.frames(frames);
      const bytes = new Uint8Array(await (await b.grab()).arrayBuffer()); let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s);
    }, [v.replace(/^.:/, '').split(',').map(Number), code, frames, v[1] === ':' ? v[0] : ''] as const);
    const f = `${out}-${views.indexOf(v)}-${i}.png`; writeFileSync(f, Buffer.from(png, 'base64')); files.push('-label', name, f);
  }
} finally { await browser.close(); }
Bun.spawnSync(['magick', 'montage', ...files, '-pointsize', '22', '-tile', `${cols}x`, '-geometry', '+4+4', '-quality', '90', `${out}.jpg`]); console.log(`${out}.jpg`);
