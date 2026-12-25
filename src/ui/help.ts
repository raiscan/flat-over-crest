/** Every kind of driving help by itself: what the chosen level does, as eight bars. Whoever moves one has a level of their own. */

import { AIDS, type AidId, type AidStep } from '../contracts.ts';
import { aidsOf } from '../shared/help.ts';
import type { NavInput } from './types.ts';
import { Form, Prompts, pageHead, type Ctx, type FormRow, type Screen } from './core.ts';
import { css } from './css.ts';
import { h } from './dom.ts';
import { AID, HELP_LINE, HELP_NAME, STEP_NAME, helpStep } from './format.ts';

export const HELP_CSS = css`
.foc:not(.compact) .foc-help > .foc-shade { background: linear-gradient(90deg, rgba(5,7,8,.88) 0%, rgba(5,7,8,.76) 44%, rgba(5,7,8,.56) 74%, rgba(5,7,8,.36) 100%); }
.foc-help .foc-row .pct { min-width: 124u; } .foc-help .foc-meter { width: 220u; }
.foc-help .foc-meter::after { content: ''; position: absolute; inset: 0; background: repeating-linear-gradient(90deg, transparent 0 calc(25% - 5u), rgba(13,15,16,1) calc(25% - 5u) 25%); }
.foc-help .foc-meter i { top: 4u; height: 14u; transition-duration: .3s; }
.foc-help .foc-row:first-child .txt { min-width: 250u; } .foc-help .foc-row:nth-child(2) { margin-top: 22u; }
.foc-help .foc-note { position: absolute; left: 990u; top: 96u; width: 690u; max-width: none; margin: 0; font-size: 34u; line-height: 1.36; color: var(--ink); text-shadow: 0 1u 14u rgba(0,0,0,.9); }
.foc-help .foc-note.aside { top: auto; bottom: 90u; font-size: 28u; color: var(--sig); } .foc.compact .foc-help .foc-note.aside { top: auto; bottom: 50u; font-size: 23u; }
.foc.compact .foc-help .foc-row { height: 43u; } .foc.compact .foc-help .foc-row:nth-child(2) { margin-top: 8u; } .foc.compact .foc-help .col { width: 640u; } .foc.compact .foc-help .foc-note { position: absolute; left: 690u; top: 0; width: 520u; margin: 0; font-size: 26u; }
`;

export class HelpScreen implements Screen {
  readonly el: HTMLElement;
  private form: Form;
  private prompts: Prompts;
  /** the levels are for the normal game only */ private aside = h('p', 'foc-note aside');
  constructor(private ctx: Ctx) {
    const S = () => ctx.settings();
    const kind = (id: AidId): FormRow => ({
      label: AID[id].name, help: `${AID[id].real}. ${AID[id].line}`, value: () => STEP_NAME[aidsOf(S())[id]], meter: () => aidsOf(S())[id] / 4,
      // the bar goes no further than its ends, and a level that is changed becomes the player's own
      step: dir => { const now = aidsOf(S()), to = Math.min(4, Math.max(0, now[id] + dir)) as AidStep; if (to !== now[id]) ctx.change(x => { x.aids = { ...now, [id]: to }; x.help = 'custom'; }); },
    });
    this.form = new Form(ctx, [
      { label: 'Driving help', value: () => HELP_NAME[S().help], get help() { return HELP_LINE[S().help]; }, step: dir => { ctx.change(x => { x.help = helpStep(x.help, dir); }); this.form.focus(0, false); } },
      ...AIDS.map(kind),
    ]);
    this.prompts = new Prompts(ctx);
    this.el = h('div', 'foc-screen foc-page foc-help', h('div', 'foc-shade left'),
      h('div', 'foc-safe', pageHead('Options / Driving help'), h('div', 'col', h('div', 'foc-h2 title rise', 'Driving help'), this.form.el, this.form.note), this.aside, this.prompts.el));
    this.refresh();
  }
  refresh(): void { this.prompts.set([{ nav: 'left', label: 'Change' }, { nav: 'back', label: 'Back' }]); }
  enter(): void { this.form.update(); this.aside.textContent = this.ctx.host.privateer.on ? 'None of this counts in the grown-up career. There a car helps with what it really has; see Career, Set-up.' : ''; }
  nav(input: NavInput): void {
    if (this.form.nav(input)) return;
    if (input === 'back') { this.ctx.host.sound('back'); this.ctx.back(); }
  }
}
