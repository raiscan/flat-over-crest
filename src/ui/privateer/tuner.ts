/** The tuning shop: what can be done to a car down the left, how far one can go with it along the foot, and beside it what each step is and does. */
import { GROUPS, groupOf, partPrice, type GroupId } from '../../shared/privateer/parts.ts';
import type { PromptDef } from '../core.ts';
import { Crossbar, type Shelf } from '../crossbar.ts';
import { css } from '../css.ts';
import { add, clear, h } from '../dom.ts';
import type { NavInput } from '../types.ts';
import { pounds, say, title, tick, type Page, type Shell } from './kit.ts';

export class TunerPage implements Page {
  readonly el: HTMLElement; private bar: Crossbar; private body = h('div', 'pv-body');
  constructor(private sh: Shell) { this.bar = new Crossbar(sh.ctx, { focus: (s, t) => this.fill(s.id as GroupId, Number(t?.id ?? 0)), ok: () => {} }); this.el = h('div', 'pv-page pv-tunerpage', this.bar.el, h('div', 'pv-card', this.body)); }
  private shelves(): Shelf[] {
    const m = this.sh.book.motor; if (!m) return []; return GROUPS.map(g => { const own = groupOf(m.id, g), n = m.parts[g] ?? 0; return { id: g, name: own.name, from: String(Math.min(n + 1, own.steps.length)), tiles: own.steps.map((s, i) => ({ id: String(i + 1), name: s.name, note: `Stage ${i + 1}`, mark: i < n ? tick(true) : pounds(partPrice(m.id, g, i + 1)) })) }; });
  }
  private fill(g: GroupId, step: number): void { const m = this.sh.book.motor, own = m && groupOf(m.id, g), s = own?.steps[step - 1]; clear(this.body); if (own && s) add(this.body, [title(s.name, `${own.name}, stage ${step} of ${own.steps.length}`), say(s.line)]); }
  /** `row`: the group somebody has come for */ enter(row?: string): void { this.bar.set(this.shelves()); if (row) this.bar.go(row); if (!this.sh.book.motor) { clear(this.body); add(this.body, [title('No car'), say('He looks past you, for the car.')]); } }
  nav(input: NavInput): boolean { return this.bar.nav(input); }
  prompts(): PromptDef[] { return [{ nav: 'up', label: 'Choose' }, { nav: 'left', label: 'Change' }]; }
}
export const TUNER_CSS = css`
.pv-tunerpage .foc-cross { position: absolute; inset: 0; }
`;
