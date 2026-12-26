/** The route map and the height profile, drawn from a StagePreview. */

import type { StagePreview } from './types.ts';
import { css } from './css.ts';
import { clear, h, s, svg } from './dom.ts';

export const ROUTE_CSS = css`
.foc-map { position: relative; container-type: size; display: grid; place-items: center; }
.foc-map .fit { position: relative; }
.foc-map svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.foc-map .road { fill: none; stroke: var(--ink); stroke-width: 5u; stroke-linejoin: round; stroke-linecap: round; vector-effect: non-scaling-stroke; }
.foc-map .under { fill: none; stroke: rgba(5,7,8,.6); stroke-width: 12u; stroke-linejoin: round; stroke-linecap: round; vector-effect: non-scaling-stroke; }
.foc-map .tick { stroke: var(--sig); stroke-width: 5u; vector-effect: non-scaling-stroke; stroke-linecap: butt; }
.foc-map .start { fill: var(--night); stroke: var(--ink); stroke-width: 5u; vector-effect: non-scaling-stroke; }
.foc-map .end { fill: var(--sig); stroke: var(--night); stroke-width: 2u; vector-effect: non-scaling-stroke; }
.foc-map .tag { position: absolute; font: 500 19u/1 'FOC Cond', sans-serif; letter-spacing: .16em; text-transform: uppercase; color: var(--dim); translate: -50% -50%; /* not transform: the entrance animation sets that */ white-space: nowrap; }
.foc-map .tag.sig { color: var(--sig); }
.foc-map.draw .road { stroke-dasharray: 1; animation: foc-draw 1.5s cubic-bezier(.45,.05,.3,1) both; }
.foc-map.draw .tick, .foc-map.draw .start, .foc-map.draw .end, .foc-map.draw .tag { animation: foc-rise .4s ease 1.2s both; }
.foc-map.live .road { stroke-dasharray: 1; transition: stroke-dashoffset .5s ease; }
.foc-map.live .under { stroke: rgba(243,240,232,.16); stroke-width: 5u; }
.foc-map .north { position: absolute; right: 0; top: 0; width: 26u; height: 40u; color: var(--dim); }
.foc-profile { position: relative; }
.foc-profile svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.foc-profile .area { fill: rgba(243,240,232,.13); }
.foc-profile .top { fill: none; stroke: var(--ink); stroke-width: 2.5u; vector-effect: non-scaling-stroke; stroke-linejoin: round; }
.foc-profile .base { stroke: var(--hair); stroke-width: 1.5u; vector-effect: non-scaling-stroke; }
.foc-profile .split { stroke: var(--sig); stroke-width: 2.5u; vector-effect: non-scaling-stroke; }
`;

const VW = 1000;

export class RouteMap {
  readonly el: HTMLElement;
  private road: SVGPathElement | null = null;
  private fit = h('div', 'fit');
  constructor(private vh = 700, cls = '') {
    this.el = h('div', 'foc-map ' + cls, this.fit);
    // the drawing keeps its shape inside whatever box it is given, so the labels can be placed in per cent
    this.fit.style.aspectRatio = `${VW} / ${vh}`;
    this.fit.style.width = `min(100cqw, 100cqh * ${(VW / vh).toFixed(4)})`;
  }
  clear(): void { clear(this.fit); this.road = null; this.el.classList.remove('draw', 'live'); }
  /** `animate`: the line draws itself once. `live`: the line follows setProgress instead. */
  draw(p: StagePreview, animate = false, live = false): void {
    this.clear();
    const n = p.y.length;
    if (n < 2) return;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < n; i++) {
      const x = p.xz[i * 2], z = p.xz[i * 2 + 1];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    const pad = 70, w = VW - pad * 2, hgt = this.vh - pad * 2;
    const k = Math.min(w / Math.max(1, x1 - x0), hgt / Math.max(1, z1 - z0));
    const ox = pad + (w - (x1 - x0) * k) / 2 - x0 * k, oz = pad + (hgt - (z1 - z0) * k) / 2 - z0 * k;
    const px = (i: number) => p.xz[i * 2] * k + ox, pz = (i: number) => p.xz[i * 2 + 1] * k + oz;
    let d = '';
    for (let i = 0; i < n; i++) d += (i ? 'L' : 'M') + px(i).toFixed(1) + ' ' + pz(i).toFixed(1);
    const g = svg(`0 0 ${VW} ${this.vh}`, '');
    g.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    g.appendChild(s('path', { d, class: 'under' }));
    const road = s('path', { d, class: 'road', pathLength: 1 });
    g.appendChild(road);
    this.road = road;
    // split points: a short tick across the road
    for (const sp of p.splits) {
      const i = Math.min(n - 2, Math.max(1, Math.round(sp / p.length * (n - 1))));
      const tx = px(i + 1) - px(i - 1), tz = pz(i + 1) - pz(i - 1), len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len * 17, nz = tx / len * 17;
      g.appendChild(s('path', { d: `M${(px(i) - nx).toFixed(1)} ${(pz(i) - nz).toFixed(1)}L${(px(i) + nx).toFixed(1)} ${(pz(i) + nz).toFixed(1)}`, class: 'tick' }));
    }
    g.appendChild(s('circle', { cx: px(0).toFixed(1), cy: pz(0).toFixed(1), r: 13, class: 'start' }));
    g.appendChild(s('rect', { x: (px(n - 1) - 13).toFixed(1), y: (pz(n - 1) - 13).toFixed(1), width: 26, height: 26, class: 'end' }));
    this.fit.appendChild(g);
    // labels sit on the side of the point that faces away from the middle of the map
    const tag = (i: number, text: string, cls: string) => {
      const x = px(i), z = pz(i);
      // above the point in the upper half of the map, below it in the lower half: never on top of the road's own end
      const el = h('div', 'tag ' + cls, text);
      el.style.left = (x / VW * 100).toFixed(2) + '%';
      el.style.top = ((z + (z < this.vh / 2 ? -42 : 44)) / this.vh * 100).toFixed(2) + '%';
      this.fit.appendChild(el);
    };
    if (Math.hypot(px(0) - px(n - 1), pz(0) - pz(n - 1)) < 60) tag(n - 1, 'Start', 'sig'); // a lap ends where it began
    else { tag(0, 'Start', ''); tag(n - 1, 'Finish', 'sig'); }
    if (live) { this.el.classList.add('live'); road.style.strokeDashoffset = '1'; }
    else if (animate) {
      // restart the animation even when the class was there a moment ago
      void this.el.offsetWidth;
      this.el.classList.add('draw');
    }
  }
  /** 0..1 of the road drawn (only after draw(..., live)) */
  setProgress(done: number): void {
    if (this.road) this.road.style.strokeDashoffset = String(Math.max(0, 1 - done));
  }
}

/** Height along the stage as a strip. Returns nothing; read `heightAt` for the marker of the HUD. */
export class Profile {
  readonly el: HTMLElement;
  /** heights squeezed to 0..1 (0 = lowest), 101 samples; used by the HUD to place its marker without touching the page */
  readonly shape = new Float32Array(101);
  lo = 0; hi = 0;
  constructor(cls = '') { this.el = h('div', 'foc-profile ' + cls); }
  clear(): void { clear(this.el); }
  draw(p: StagePreview): void {
    this.clear();
    const n = p.y.length;
    if (n < 2) return;
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < n; i++) { const y = p.y[i]; if (y < lo) lo = y; if (y > hi) hi = y; }
    this.lo = lo; this.hi = hi;
    // a nearly flat stage should look nearly flat: never stretch less than 40 m to the full height
    const range = Math.max(40, hi - lo);
    const H = 100;
    let top = '';
    for (let i = 0; i <= 200; i++) {
      const y = p.y[Math.min(n - 1, Math.round(i / 200 * (n - 1)))];
      const v = (y - lo) / range;
      if (i % 2 === 0) this.shape[i / 2] = v;
      top += (i ? 'L' : 'M') + (i * 5) + ' ' + (H - 6 - v * (H - 12)).toFixed(1);
    }
    const g = svg(`0 0 1000 ${H}`, '');
    g.setAttribute('preserveAspectRatio', 'none');
    g.appendChild(s('path', { d: top + `L1000 ${H}L0 ${H}Z`, class: 'area' }));
    g.appendChild(s('path', { d: top, class: 'top' }));
    g.appendChild(s('path', { d: `M0 ${H}L1000 ${H}`, class: 'base' }));
    for (const sp of p.splits) {
      const x = (sp / p.length * 1000).toFixed(1);
      g.appendChild(s('path', { d: `M${x} ${H}L${x} ${H - 16}`, class: 'split' }));
    }
    this.el.appendChild(g);
  }
  /** 0..1 height of the profile line at a fraction of the stage */
  heightAt(fraction: number): number {
    const f = fraction <= 0 ? 0 : fraction >= 1 ? 100 : fraction * 100;
    const i = Math.floor(f), t = f - i;
    return i >= 100 ? this.shape[100] : this.shape[i] * (1 - t) + this.shape[i + 1] * t;
  }
}
