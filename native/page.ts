/** Runs beside the game's page before the page does, and puts `card` (src/shared/card.ts) and `atHome` (src/net/home.ts) there. The page itself gets nothing else of the system. */
import type { Card } from '../src/shared/card.ts';
import { remote, type FromHouse } from '../src/net/home.ts';
import { useBridge } from './card/calls.ts';
import { driver, webgl } from './card/gl.ts';
import * as linux from './card/linux.ts';
import { Menus, type Painted } from './card/menus.ts';
import { install } from './card/pictures.ts';
import * as windows from './card/windows.ts';
import type { Plan } from './main.ts';

declare function require(name: string): any;
const { ipcRenderer } = require('electron'), koffi = require('koffi'), page = globalThis as unknown as Record<string, any>, plan = JSON.parse(ipcRenderer.sendSync('plan')) as Plan; useBridge(koffi); if (plan.system !== 'win32') page.koffi = koffi;

// ---- whose turn the keys are is known to the window, not to a page that nobody sees
let front = plan.front; Document.prototype.hasFocus = () => front;
ipcRenderer.on('front', (_: unknown, now: boolean) => { if (now === front) return; front = now; dispatchEvent(new Event(now ? 'focus' : 'blur')); });
install(page);
// the picture lies under the page, so the page must not have a ground of its own; its canvas stays empty
addEventListener('DOMContentLoaded', () => { const style = document.createElement('style'); style.textContent = 'html, body { background: transparent !important } #view { visibility: hidden }'; document.head.append(style); });

/** what was just asked for; the window takes a moment */ let asked = ''; ipcRenderer.on('size', (_: unknown, w: number, h: number, full: boolean) => { plan.size = [w, h]; plan.full = full; });
const early: Painted[] = []; let menus: Menus | null = null; ipcRenderer.on('painted', (_: unknown, p: Painted) => { if (menus) menus.paint(p); else early.push(p); });
let line: ReturnType<typeof webgl> | null = null, turn = (): void => {};
/** for looking for mistakes: every call is followed by the question whether the driver took it */
const told = new Set<string>(), asking = <T extends object>(calls: T, wrong: () => number): T => {
  const short = (x: unknown) => (ArrayBuffer.isView(x) ? `[${x.byteLength} bytes]` : typeof x === 'string' ? x.slice(0, 40) : typeof x === 'object' ? JSON.stringify(x)?.slice(0, 40) : String(x));
  if (plan.check) for (const [name, call] of Object.entries(calls)) if (typeof call === 'function' && name !== 'GetError') (calls as Record<string, unknown>)[name] = (...a: unknown[]) => { const back = call(...a), code = wrong(); if (code && !told.has(name)) { told.add(name); ipcRenderer.send('about', `refused, 0x${code.toString(16)}: ${name}(${a.map(short).join(', ')})`); } return back; };
  return calls;
};
const card: Card = {
  context(canvas) {
    if (line) return line.gl; const K: Record<string, number> = {}; for (const k in WebGL2RenderingContext) { const v = (WebGL2RenderingContext as unknown as Record<string, unknown>)[k]; if (typeof v === 'number') K[k] = v; }
    const wide = () => plan.size[0], high = () => plan.size[1], here = plan.system === 'win32' ? windows.surface(plan.pane) : linux.surface(plan.pane, wide(), high());
    ipcRenderer.on('size', (_: unknown, w: number, h: number) => { if ('fit' in here) (here as ReturnType<typeof linux.surface>).fit(w, h); });
    const g = driver(here.address), wrong = g.GetError as () => number; while (wrong()) { /* what was before does not count */ } asking(g, wrong); const own = line = webgl(g, canvas, K); here.wait(plan.free ? 0 : 1);
    const taker = !plan.share ? null : plan.system === 'win32' ? windows.taker(here.address) : (here as ReturnType<typeof linux.surface>).taker(plan.program, own.extensions), mine = menus = new Menus(g, here.address, own.unit, own.back, taker, id => ipcRenderer.send('returned', id), () => ipcRenderer.send('ready', false)); if (mine.share) asking(mine.share, wrong); if (taker) asking(taker.calls, wrong); ipcRenderer.send('ready', mine.shares); for (const p of early.splice(0)) mine.paint(p);
    const under: unknown[] = [], stats = { pictures: 0, since: performance.now(), last: 0, gaps: [] as number[] };
    /** one picture is drawn while the one before is on its way, never more: every further one would show the wheel later than it was turned */
    turn = () => {
      if (!own.screen.drawn && !mine.fresh && mine.texture) { mine.tidy(); return; }
      mine.take(); own.show(mine.texture, wide(), high()); here.swap(); under.push(g.FenceSync(0x9117, 0)); if (under.length > 1) { const first = under.shift(); g.ClientWaitSync(first, 1, 200e6); g.DeleteSync(first); }
      if (plan.count) { const t = performance.now(); stats.pictures++; if (stats.last) stats.gaps.push(t - stats.last); stats.last = t; if (t - stats.since > 2000) { const s = stats.gaps.sort((a, b) => a - b), q = (x: number) => s[Math.floor(s.length * x)]?.toFixed(1); ipcRenderer.send('count', `${Math.round(stats.pictures / (t - stats.since) * 1000)} pictures a second, middle gap ${q(0.5)} ms, slowest 1 % from ${q(0.99)} ms, longest ${s.at(-1)?.toFixed(0)} ms`); stats.pictures = 0; stats.since = t; stats.gaps.length = 0; } }
    };
    ipcRenderer.send('about', `${own.gl.getParameter(own.gl.RENDERER)}, OpenGL ${own.gl.getParameter(own.gl.VERSION)}; menus ${mine.shares && plan.share ? 'stay on the card' : 'come through memory'}`); return own.gl;
  },
  room: { choices: plan.rooms, now: () => asked || (plan.full ? 'full' : plan.size.join('x')), set: to => { asked = to; setTimeout(() => { if (asked !== to) return; asked = ''; dispatchEvent(new Event('resize')); }, 900); ipcRenderer.send('room', to); } },
  next(draw) { job = draw; if (!busy) ring(); },
  still() { const c = document.createElement('canvas'); if (line) { const s = line.still(); c.width = s.width; c.height = s.height; c.getContext('2d')!.putImageData(new ImageData(s.data, s.width, s.height), 0, 0); } return c; },
};
// the page's other work gets its turn between two pictures
let job: ((stamp: number) => void) | null = null, busy = false; const bell = new MessageChannel(), ring = () => bell.port2.postMessage(0);
bell.port1.onmessage = () => { const draw = job; job = null; if (!draw) return; busy = true; let seen = false; try { draw(performance.now()); seen = !!line && (line.screen.drawn || !!menus?.fresh); turn(); } finally { busy = false; if (job) { if (seen) ring(); else setTimeout(ring, 4); } } };
page.card = card;
const house = remote(m => ipcRenderer.send('house', m)); ipcRenderer.on('house', (_: unknown, m: FromHouse) => house.hear(m)); page.atHome = house.home;
