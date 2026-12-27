/** The dealers: who builds cars down the left, what they build along the foot, and the car itself in the middle. */
import { CAR_SPEC, type CarId } from '../../contracts.ts';
import { known, lineOf } from '../../shared/privateer/cars.ts';
import { MAKERS, carsOf } from '../../shared/privateer/makers.ts';
import type { PromptDef } from '../core.ts';
import { Crossbar, type Shelf } from '../crossbar.ts';
import { css } from '../css.ts';
import { add, clear, h } from '../dom.ts';
import type { NavInput } from '../types.ts';
import { pounds, say, title, type Page, type Shell } from './kit.ts';

export class DealerPage implements Page {
  readonly el: HTMLElement; private bar: Crossbar; private body = h('div', 'pv-body');
  constructor(sh: Shell) { this.bar = new Crossbar(sh.ctx, { focus: (_, t) => this.fill(t?.id as CarId | undefined), ok: () => {} }); this.el = h('div', 'pv-page pv-dealerpage', this.bar.el, h('div', 'pv-card', this.body)); }
  private shelves(): Shelf[] { return MAKERS.map(m => ({ id: m.name, name: m.name, tiles: carsOf(m).map(id => ({ id, name: CAR_SPEC[id].name, note: known(id) ? lineOf(id).years.join(' to ') : 'Not in this career yet', mark: known(id) ? pounds(lineOf(id).price) : null })) })); }
  private fill(id: CarId | undefined): void { clear(this.body); if (id) add(this.body, [title(`${CAR_SPEC[id].maker} ${CAR_SPEC[id].name}`, MAKERS.find(m => m.name === CAR_SPEC[id].maker)?.line), say(CAR_SPEC[id].line)]); }
  /** `row`: the maker somebody has come for */ enter(row?: string): void { this.bar.set(this.shelves()); if (row) this.bar.go(row); }
  nav(input: NavInput): boolean { return this.bar.nav(input); }
  prompts(): PromptDef[] { return [{ nav: 'up', label: 'Choose' }, { nav: 'left', label: 'Change' }]; }
}
export const DEALER_CSS = css`
.pv-dealerpage .foc-cross { position: absolute; inset: 0; }
`;
