import { Surface } from '../../contracts.ts';
import { TROUBLE } from '../../shared/privateer/faults.ts';
import { css } from '../css.ts';
import { h, s, svg } from '../dom.ts';
import type { HudFrame } from '../types.ts';

export const SIGNAL_CSS = css`
.foc-signals { position: absolute; right: 0; bottom: 243u; width: 464u; height: 44u; display: flex; flex-direction: row-reverse; gap: 6u; contain: layout paint style; }
.foc-signals .tells, .foc-boost { background: #090d11ef; display: flex; align-items: center; gap: 5u; padding: 0 9u; border-radius: 6u; }
.foc-signals .tells svg { height: 34u; width: 34u; }
.foc-signals .tells [hidden], .foc-signals [hidden] { display: none; }
.foc-boost { width: 172u; gap: 9u; font: 600 19u/1 'FOC Cond', sans-serif; letter-spacing: .07em; }
.foc-boost .boost-band { width: 90u; height: 16u; background: #383b3d; mask-image: repeating-linear-gradient(90deg, black 0, black 7u, transparent 7u, transparent 9u); }
.foc-boost i { display: block; height: 100%; background: var(--sig); transform-origin: left; }
.foc-signals:is([data-face=chrome], [data-face=farm]) .foc-boost { background: #fff4d6; color: #241d15; border: 3u solid #887952; border-radius: 20u; }
.foc-signals:is([data-face=chrome], [data-face=farm]) .boost-band { background: #c3bba4; mask-image: none; }
.foc-signals:is([data-face=chrome], [data-face=farm]) i { background: #ad281a; }
.foc-signals[data-face=digital] .foc-boost { background: #03110e; color: #ffab36; }
.foc-signals[data-face=digital] i { background: #76ffbd; }
.foc-signals[data-face=square] i { background: #ff7e23; }
.foc-signals[data-face=sport] i { background: #ff5942; }
.foc-signals[data-face=screen] i { background: #67dcec; }
.foc-hud.cabin .foc-signals { bottom: 197u; }
.foc.touching .foc-hud .foc-signals { right: auto; bottom: auto; top: 318u; left: 0; transform-origin: top left; transform: scale(.8); flex-direction: row; }
.foc.compact .foc-signals { transform: scale(.9); transform-origin: right bottom; }
`;

const amber = '#ffb435', red = '#ff6250';
const signs = [
  ['Handbrake', red, 'M7 5a16 16 0 0 0 0 22M25 5a16 16 0 0 1 0 22M16 5a11 11 0 1 1-.01 0M13 22V10h4a4 4 0 0 1 0 8h-4'],
  ['Hot', red, 'M14 17V5a2 2 0 0 1 4 0v12a5 5 0 1 1-4 0M19 6h5M19 11h5M2 26q4-3 7 0t7 0t7 0t7 0M2 21q3-2 5 0M25 21q3-2 5 0'],
  ['Oil leak', red, 'M4 12h14l2 3 9-4-2 6-2-2-6 8H9L4 12 2 8h6l2 4M14 12V8M10 7h8M28 21v3'],
  ['Engine', amber, 'M5 12h5l2-4h8l3 5h3l3-3v13l-3-3h-2l-3 5H11l-3-4H5zM2 12v10M14 5h6M17 6v2'],
  ['Hot brakes', red, 'M7 5a16 16 0 0 0 0 22M25 5a16 16 0 0 1 0 22M16 5a11 11 0 1 1-.01 0M16 10v7M16 21v1'],
  ['Worn tyres', amber, 'M9 5Q1 14 7 25H25Q31 14 23 5M10 25v3M16 25v3M22 25v3M16 9v7M16 20v1'],
  ['ABS', amber, ''], ['TC', amber, ''], ['ESC', amber, ''],
  ['Ice or snow', '#9ddfff', 'M16 2v28M12 5l4 4 4-4M12 27l4-4 4 4M4 9l24 14M4 14l5-2-1-5M28 18l-5 2 1 5M4 23L28 9M4 18l5 2-1 5M28 14l-5-2 1-5'],
  ['Lamps', '#73f7ad', 'M15 7v17c20 0 20-17 0-17ZM11 8l-8 4M11 14l-8 4M11 20l-8 4'],
] as const;
const bars = Array.from({ length: 11 }, (_, i) => `scaleX(${i / 10})`);
export class Signals {
  private strip = h('div', 'tells');
  private lights = signs.map(([name, ink, drawing]) => {
    const face = drawing ? s('path', { d: drawing, fill: 'none', stroke: ink, 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }) :
      s('text', { x: 16, y: 22, 'text-anchor': 'middle', fill: ink, 'font-family': 'FOC Cond', 'font-size': 19, 'font-weight': 700 }, document.createTextNode(name));
    const lamp = h('span', '', svg('0 0 32 32', '', face));
    lamp.title = name; lamp.hidden = true; this.strip.append(lamp);
    return lamp;
  });
  private fill = h('i');
  private boost = h('div', 'foc-boost', 'BOOST', h('div', 'boost-band', this.fill));
  readonly el = h('div', 'foc-signals', this.boost, this.strip);
  private mask = -1;
  private last = -1;
  private abs = -1; private tc = -1; private esc = -1;
  begin(blown: boolean) {
    this.mask = this.last = this.abs = this.tc = this.esc = -1;
    this.boost.hidden = !blown;
    this.strip.hidden = true;
  }
  show(f: HudFrame) {
    const car = f.pose, g = f.aids, strain = f.strain, ills = strain?.ills, time = f.time;
    let cold = false;
    if (car) for (let i = 0; i < 4 && !cold; i++) {
      const wheel = car.wheels[i], ground = wheel.surface;
      cold = wheel.contact && (ground === Surface.Ice || ground === Surface.Snow || ground === Surface.DeepSnow);
    }
    // A valve can open for just one physics step. Let its lamp stay on long enough to be read.
    if (g?.abs) this.abs = time + .23;
    if (g?.tc) this.tc = time + .23;
    if (g?.stability) this.esc = time + .23;
    let mask = 0;
    if (car && car.handbrake > .15) mask |= 1;
    if (strain && strain.heat > 1) mask |= 2;
    if (f.power === undefined && (ills?.sump ?? 0) >= TROUBLE) mask |= 4;
    if (f.power === undefined && (ills?.engine ?? 0) >= TROUBLE) mask |= 8;
    if (strain && strain.discs > 1) mask |= 16;
    if ((ills?.tyres ?? 0) >= TROUBLE) mask |= 32;
    if (this.abs > time) mask |= 64;
    if (this.tc > time) mask |= 128;
    if (this.esc > time) mask |= 256;
    if (cold) mask |= 512;
    if (f.lamps) mask |= 1024;
    if (mask !== this.mask) {
      // Urgent warnings have the first six places. The innocuous ones make way.
      let left = this.boost.hidden ? 10 : 6;
      for (let i = 0; i < this.lights.length; i++) {
        const dark = !(mask & (1 << i)) || left-- <= 0;
        if (this.lights[i].hidden !== dark) this.lights[i].hidden = dark;
      }
      this.strip.hidden = !mask; this.mask = mask;
    }
    if (!this.boost.hidden) {
      const n = Math.max(0, Math.min(10, Math.round((car?.boost ?? 0) * 10)));
      if (n !== this.last) { this.last = n; this.fill.style.transform = bars[n]; }
    }
  }
}
