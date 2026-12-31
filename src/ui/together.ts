/** Play together: host a race at home, or join one of those that somebody hosts just now. No address to type, and no internet. */

import type { NavInput, PartyGame } from './types.ts';
import { BigList, Prompts, pageHead, type BigItem, type Ctx, type Screen } from './core.ts';
import { css } from './css.ts';
import { add, clear, h, setText } from './dom.ts';

export const TOGETHER_CSS = css`
.foc-together .body { position: absolute; left: 0; bottom: 96u; width: 1100u; }
.foc-together .head { position: absolute; left: 0; top: 104u; }
.foc-together .head .foc-h1 { font-size: 150u; }
.foc-together .head p { margin-top: 16u; max-width: 1100u; font: 500 44u/1.1 'FOC Cond', sans-serif; letter-spacing: .02em; }
.foc-together .foc-blurb { max-width: 1000u; min-height: 40u; } .foc-together .foc-list.many { --row: 62u; --mark: 40u; --name: 51u; }
.foc.compact .foc-together .body { bottom: 54u; } .foc.compact .foc-together .foc-list { --row: 59u; --mark: 38u; --name: 47u; } .foc.compact .foc-together .foc-list.many { --row: 38u; --mark: 25u; --name: 32u; }
.foc.compact .foc-together .head { top: 50u; } .foc.compact .foc-together .head .foc-h1 { font-size: 92u; } .foc.compact .foc-together .head p { font-size: 32u; margin-top: 6u; }
`;

/** more than a house will ever have at once, and what fits on the page */ const MOST = 5;
const NO_CODE = 'This copy has no build code, so it can\u2019t play together.';
export class TogetherScreen implements Screen {
  readonly el: HTMLElement;
  private readonly host;
  private list!: BigList;
  /** what the rows stand for: a game's own number, or our three */ private keys: string[] = [];
  private shown = '';
  private under = h('p', 'foc-shadow');
  private body = h('div', 'body');
  private prompts: Prompts;
  constructor(private ctx: Ctx) {
    this.host = ctx.host.party!; this.prompts = new Prompts(ctx);
    this.el = h('div', 'foc-screen foc-together', h('div', 'foc-shade left'), h('div', 'foc-safe', pageHead('Race / Play together'), h('div', 'head rise', h('h1', 'foc-h1 foc-shadow', 'Play together'), this.under), this.body, this.prompts.el));
    this.update(); this.refresh();
  }
  refresh(): void { this.prompts.set([{ nav: 'ok', label: 'Choose' }, { nav: 'back', label: 'Back' }]); }
  enter(): void { this.host.look(true); this.update(); this.list.focus(0, false); }
  leave(): void { this.host.look(false); }

  /** the games come and go; the finger stays on the one it points at */
  update(): void {
    const { games, name, build } = this.host.view(), some = games.slice(0, MOST), text = JSON.stringify([some, name, build]); setText(this.under, !build ? NO_CODE : games.length ? '' : 'Looking for games at home \u2026'); if (text === this.shown) return; this.shown = text;
    const said = (g: PartyGame) => !g.same ? 'They play another version of the game.' : [g.road, g.driving ? 'They\u2019re driving' : `${g.players} of ${g.seats} players`].filter(Boolean).join('  \u00b7  ');
    const items: [string, BigItem][] = [
      ['host', { name: 'Host a race', blurb: 'Friends at home can join.' + (/^Win/.test(navigator.platform) ? ' Windows may ask you once. Choose Allow.' : ''), act: () => this.open() }],
      ...some.map((g): [string, BigItem] => [g.id, { name: g.name, blurb: said(g), act: () => this.open(g.id) }]),
      ['name', { name: 'New name', blurb: `You are ${name}.`, act: () => this.host.newName() }], ['back', { name: 'Back', blurb: '', act: () => this.ctx.open('race') }],
    ];
    const before = this.keys, was = before[this.list?.index ?? 0] ?? 'host'; this.keys = items.map(([k]) => k);
    this.list = new BigList(this.ctx, items.map(([, i]) => i)); clear(this.body); add(this.body, [this.list.el, this.list.blurb]);
    // a game that is gone: the one that has moved up into its place, and never one of our own rows further down
    const now = this.keys.indexOf(was); this.list.focus(now >= 0 ? now : Math.min(before.indexOf(was), some.length), false); this.ctx.look();
  }
  private open(id?: string): void { if (!this.host.view().build) { this.ctx.toast(NO_CODE); return; } if (id) this.host.join(id); else this.host.host(); this.ctx.open('lobby'); }
  nav(input: NavInput): void { if (!this.list.nav(input) && input === 'back') { this.ctx.host.sound('back'); this.ctx.open('race'); } }
}
