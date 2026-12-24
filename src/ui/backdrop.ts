/**
 * Before the film behind the menus can start, its scenery has to come over the line: 50 MB, a quarter of a minute at home.
 * Until then a photograph of the same place stands there, drifting slowly, and a thin line at the foot shows how far it is.
 */
import { css } from './css.ts';
import { h, toggle } from './dom.ts';
import { Shots } from './stages.ts';

export const BACKDROP_CSS = css`
.foc-backdrop { position: absolute; inset: 0; overflow: hidden; pointer-events: none; opacity: 0; transition: opacity 1.3s ease; }
.foc-backdrop.on { opacity: 1; }
.foc-backdrop.on.away { opacity: 0; transition-duration: .5s; }
.foc-dip { position: absolute; inset: 0; background: #06080a; pointer-events: none; opacity: 0; transition: opacity .5s ease; }
.foc-dip.on { opacity: 1; transition: none; }
.foc-backdrop.on .foc-shot { transition-duration: 1.1s; animation: foc-drift 40s ease-out both; }
@keyframes foc-drift { from { transform: scale(1.01); } to { transform: scale(1.09); } }
.foc-wait { position: absolute; left: 0; right: 0; bottom: 0; height: 5u; background: rgba(243,240,232,.16); opacity: 0; transition: opacity .8s ease; pointer-events: none; }
.foc-wait.on { opacity: 1; transition-delay: .5s; }
.foc-wait i { position: absolute; inset: 0; background: var(--sig); transform: scaleX(0); transform-origin: 0 50%; transition: transform .6s ease-out; }
.foc-wait.busy i { animation: foc-busy 1.5s ease-in-out infinite alternate; }
@keyframes foc-busy { from { transform: translateX(0) scaleX(.22); } to { transform: translateX(78%) scaleX(.22); } }
.foc-wait .foc-label { position: absolute; right: var(--pad-x); bottom: 24u; text-shadow: 0 0 6u rgba(0,0,0,.8); }
@media (prefers-reduced-motion: reduce) { .foc-backdrop.on .foc-shot { animation: none; } }
`;

export class Backdrop {
  private shots = new Shots();
  /** lies under the menus */
  readonly el = h('div', 'foc-backdrop', ...this.shots.els);
  private fill = h('i');
  private text = h('div', 'foc-label');
  /** lies over them */
  readonly line = h('div', 'foc-wait', this.fill, this.text);
  /** black for a moment between the garage and the landscape */
  readonly dip = h('div', 'foc-dip');
  private stage: string | null = null;
  show(stage: string | null, done = 0): void {
    this.stage = stage; toggle(this.el, 'on', !!stage); toggle(this.line, 'on', !!stage); toggle(this.line, 'busy', false);
    if (!stage) return;
    this.shots.show(stage); this.text.textContent = 'Loading the scenery';
    this.fill.style.transform = `scaleX(${Math.min(1, Math.max(0.02, done)).toFixed(3)})`;
  }
  /** the garage is on the screen: no photograph in front of it */
  indoors(on: boolean): void {
    toggle(this.el, 'away', on); if (on && this.stage) return; // the photograph melts away by itself
    toggle(this.dip, 'on', true); void this.dip.offsetWidth; toggle(this.dip, 'on', false);
  }
  /** no telling how long: the line runs to and fro */
  wait(label: string | null): void {
    if (this.stage) return;
    toggle(this.line, 'on', !!label); if (!label) return;
    toggle(this.line, 'busy', true); this.text.textContent = label;
  }
}
