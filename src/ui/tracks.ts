/** The rallycross circuits: a picture of each, the medal for the best place, and from here into the heat. */

import { CAR_SPEC, type StageSpec } from '../contracts.ts';
import { forFun, inShed } from '../shared/shed.ts';
import { factsOf } from '../shared/places.ts';
import { Prompts, pageHead, type Ctx, type Plan, type Screen } from './core.ts';
import { PurseTag } from './cups.ts';
import { css } from './css.ts';
import { h, setText, toggle } from './dom.ts';
import { stageTime } from './format.ts';
import { medalDisc } from './glyphs.ts';
import { Shots, Way, ghostOn } from './stages.ts';
import type { NavInput } from './types.ts';

export const TRACKS_CSS = css`
.foc-tracks .tiles { position: absolute; left: 0; right: 0; top: 112u; display: grid; grid-template-columns: repeat(3, 1fr); gap: 24u; }
.foc-track { position: relative; height: 330u; pointer-events: auto; border-radius: 10u; background: #15191c center / cover no-repeat; opacity: .74; transition: transform .22s var(--ease), opacity .2s; text-align: left; }
.foc-track::before { content: ''; position: absolute; inset: 0; border-radius: 10u; background: linear-gradient(180deg, rgba(8,10,11,0) 45%, rgba(8,10,11,.88) 100%); }
.foc-track::after { content: ''; position: absolute; inset: 0; border-radius: 10u; border: max(1.5px, 2u) solid rgba(243,240,232,.2); }
.foc-track.is-focus { opacity: 1; transform: scale(1.025); z-index: 1; } .foc-track.is-focus::after { border: max(3px, 6u) solid var(--sig); }
.foc-track b { position: absolute; left: 24u; bottom: 18u; font: 600 56u/1 'FOC Cond', sans-serif; letter-spacing: .02em; text-transform: uppercase; }
.foc-track .foc-medal { position: absolute; right: 20u; top: 18u; width: 76u; height: 76u; filter: drop-shadow(0 3u 8u rgba(0,0,0,.6)); }
.foc-track .foc-medal.home { right: 102u; }
.foc.compact .foc-track .foc-medal.home { right: 62u; }
.foc-tracks .foc-direction { bottom: 62u; right: 0; }
.foc.compact .foc-tracks .foc-direction { bottom: 48u; }
.foc-tracks .foc-note { position: absolute; left: 0; bottom: 64u; font-size: 32u; color: var(--ink); min-height: 0; max-width: calc(100% - 560u); }
.foc.compact .foc-tracks .tiles { top: 60u; gap: 12u; } .foc.compact .foc-track { height: 182u; } .foc.compact .foc-track b { font-size: 34u; left: 14u; bottom: 10u; } .foc.compact .foc-track .foc-medal { width: 48u; height: 48u; right: 10u; top: 10u; } .foc.compact .foc-tracks .foc-note { font-size: 23u; bottom: 50u; max-width: calc(100% - 400u); }
`;

/** The circuit and hill pickers both show two rows of three. */
export function trackTile(id: string, name: string, i: number): HTMLButtonElement {
  const el = h('button', 'foc-track rise', h('b', 'foc-shadow', name)); el.type = 'button'; el.style.setProperty('--i', String(i + 1));
  Shots.url(id).then(url => { el.style.backgroundImage = 'url(' + url + ')'; }, () => { /* dark, then */ });
  return el;
}

export function trackStep(at: number, input: NavInput, tiles: readonly { el: HTMLButtonElement }[]): number {
  if (input === 'up' || input === 'down') {
    const to = at + (input === 'up' ? -3 : 3);
    return tiles[to] && !tiles[to].el.disabled ? to : at;
  }
  const n = tiles.length, step = input === 'left' ? -1 : 1;
  let to = at;
  do { to = (to + step + n) % n; } while (to !== at && tiles[to]!.el.disabled);
  return to;
}

/** a heat on this circuit; the final follows from its results */
export const heatPlan = (ctx: Ctx, spec: StageSpec): Plan => ({ spec, over: 'Rallycross  \u00b7  One lap, then the final', from: 'tracks', go: () => { ctx.consider(spec); ctx.suit(spec); ctx.host.startStage(spec, { ghost: !!spec.back && ghostOn(), cross: { heat: true, grid: 5 } }); } });

export class TracksScreen implements Screen {
  readonly el: HTMLElement;
  private prompts: Prompts; private purse: PurseTag; private note = h('p', 'foc-note'); private index = 0;
  private way: Way; private back: StageSpec | null = null;
  private tiles: { spec: StageSpec; el: HTMLButtonElement }[];
  constructor(private ctx: Ctx) {
    this.way = new Way(ctx, s => { this.back = s; this.focus(this.index, false); });
    this.prompts = new Prompts(ctx); this.purse = new PurseTag(ctx);
    this.tiles = ctx.host.tracks.map((spec, i) => {
      const el = trackTile(spec.id, spec.name, i);
      // A finger has no hover. Leave the choice in place when the pointer crosses another tile on the way to the button.
      el.addEventListener('click', () => {
        const choose = i !== this.index && this.ctx.host.otherWay?.(spec);
        this.focus(i, !!choose); if (!choose) this.act();
      });
      return { spec, el };
    });
    this.el = h('div', 'foc-screen foc-page foc-tracks', h('div', 'foc-shade full'), h('div', 'foc-safe', pageHead('Race / Rallycross', this.purse.el), h('div', 'tiles', ...this.tiles.map(t => t.el)), this.note, this.way.el, this.prompts.el)); this.refresh();
  }
  place() { return this.tiles[this.index]!.spec.place; }
  enter(): void {
    this.purse.update();
    for (const { spec, el } of this.tiles) {
      for (const medal of el.querySelectorAll('.foc-medal')) medal.remove();
      if (forFun(this.ctx.settings().car)) continue;
      const home = this.ctx.host.record(spec.id + '-back')?.medal;
      el.appendChild(medalDisc(this.ctx.host.record(spec.id)?.medal ?? null, home ? 'foc-medal home' : 'foc-medal'));
      if (home) el.appendChild(medalDisc(home));
    }
    const goal = this.ctx.mind(), i = this.tiles.findIndex(t => t.spec.place === goal.place);
    if (i >= 0) this.index = i;
    this.back = i >= 0 && goal.back ? this.ctx.host.otherWay?.(this.tiles[i]!.spec) ?? null : null; this.focus(this.index, false);
  }
  refresh(): void { this.way.show(this.back ?? this.tiles[this.index]!.spec); this.prompts.set([{ nav: 'ok', label: 'Race!' }, ...(this.tiles.length > 1 ? [{ nav: 'left' as const, label: 'Move' }] : []), { nav: 'back', label: 'Back' }]); }
  private focus(i: number, sound = true): void {
    const n = this.tiles.length; i = (i + n) % n; if (i !== this.index) this.back = null; if (sound && i !== this.index) this.ctx.host.sound('move'); this.index = i; this.tiles.forEach((t, k) => toggle(t.el, 'is-focus', k === i));
    const spec = this.back ?? this.tiles[i]!.spec, { car } = this.ctx.settings(); this.way.show(spec);
    if (inShed(car) && forFun(car)) {
      const best = this.ctx.host.shed?.best(car, spec.id);
      setText(this.note, `${factsOf(spec.place)!.line}  ·  ${CAR_SPEC[car].name}  ·  ${best ? stageTime(best) : 'Just for fun'}`); return;
    }
    const record = this.ctx.host.record(spec.id); setText(this.note, `${factsOf(spec.place)!.line}${record && Number.isFinite(record.best) ? `  Your best time: ${stageTime(record.best)}` : ''}`);
  }
  private act(): void { this.ctx.host.sound('select'); this.ctx.ready(heatPlan(this.ctx, this.back ?? this.tiles[this.index]!.spec)); }
  says(): string[] { const { spec } = this.tiles[this.index]!; return [spec.name, factsOf(spec.place)!.line]; }
  nav(input: NavInput): void {
    if (input === 'way') this.way.turn();
    else if (input === 'left' || input === 'right' || input === 'up' || input === 'down') this.focus(trackStep(this.index, input, this.tiles));
    else if (input === 'ok' || input === 'start') this.act(); else if (input === 'back') { this.ctx.host.sound('back'); this.ctx.open('race'); }
  }
}
