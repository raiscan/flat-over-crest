/** Once between Christmas Eve and Twelfth Night a box stands in the garage, and there are coins in it. */

import { GIFT } from '../shared/prizes.ts';
import { pointed } from './aloud.ts';
import { ActionBar, type Ctx, type Screen } from './core.ts';
import { css } from './css.ts';
import { PurseTag, confetti } from './cups.ts';
import { clear, h, s, svg, toggle } from './dom.ts';
import { coins, PLACE_NAME } from './format.ts';
import { coin } from './glyphs.ts';
import type { NavInput } from './types.ts';

export const PRESENT_CSS = css`
.foc-present .dim { position: absolute; inset: 0; background: radial-gradient(circle at 50% 62%, rgba(30,20,10,.12), rgba(4,6,8,.82) 58%); }
.foc-present .words { position: absolute; left: 0; right: 0; top: 0; text-align: center; text-shadow: 0 3u 26u rgba(0,0,0,.6); }
.foc-present .words b { display: block; font: 700 170u/.92 'FOC Cond', sans-serif; text-transform: uppercase; }
.foc-present .words p { font: 500 46u/1.2 'FOC Cond', sans-serif; letter-spacing: .04em; margin-top: 16u; }
.foc-present .foc-purse { position: absolute; right: 0; top: 0; margin: 0; }
.foc-present .box { position: absolute; left: 50%; bottom: 236u; width: 500u; height: 500u; margin-left: -250u; cursor: pointer; animation: foc-nudge 2.8s ease-in-out .8s infinite; transform-origin: 50% 94%; }
.foc-present .box svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.foc-present .shine { position: absolute; left: -45%; right: -45%; bottom: 8%; height: 150%; background: radial-gradient(ellipse at 50% 66%, rgba(255,214,110,.75), rgba(255,190,70,.18) 38%, rgba(255,190,70,0) 62%); opacity: 0; transition: opacity .5s ease; }
.foc-present .lid { transition: transform 1s cubic-bezier(.15,.8,.35,1), opacity .5s ease .55s; transform-origin: 70% 40%; }
.foc-present .out { position: absolute; left: 50%; top: 40%; }
.foc-present .out i { position: absolute; width: 58u; height: 58u; margin: -29u; animation: foc-spring 1.5s linear both; }
.foc-present .out i b { display: block; animation: foc-leap 1.5s cubic-bezier(.33,-1.7,.66,1) both; animation-delay: inherit; } .foc-present .out .foc-coin { position: static; width: 100%; height: 100%; margin: 0; }
.foc-present.open .box { animation: none; cursor: default; } .foc-present.open .shine { opacity: 1; } .foc-present.open .lid { transform: translate(46%, -78%) rotate(52deg); opacity: 0; }
.foc-present .foc-actions { justify-content: center; left: 0; right: 0; }
@keyframes foc-nudge { 0%, 66%, 100% { transform: none; } 71% { transform: translateY(-14u) rotate(-3deg); } 77% { transform: rotate(3deg); } 83% { transform: translateY(-8u) rotate(-2deg); } 90% { transform: rotate(1.2deg); } }
@keyframes foc-spring { from { transform: none; opacity: 1; } 85% { opacity: 1; } to { transform: translateX(var(--dx)); opacity: 0; } }
@keyframes foc-leap { from { transform: none; } to { transform: translateY(var(--dy)) rotate(420deg); } }
.foc.compact .foc-present .words b { font-size: 92u; } .foc.compact .foc-present .words p { font-size: 32u; margin-top: 6u; } .foc.compact .foc-present .box { width: 270u; height: 270u; margin-left: -135u; bottom: 86u; } .foc.compact .foc-present .out i { width: 38u; height: 38u; margin: -19u; }
@media (prefers-reduced-motion: reduce) { .foc-present .box { animation: none; } .foc-present .out { display: none; } }
`;

const part = (d: string, fill: string, more: Record<string, number> = {}) => s('path', { d, fill, ...more });
/** red paper with white dots and a golden ribbon; the lid and its bow are a picture of their own, because they fly off */
const box = () => svg('0 0 100 100', '', s('ellipse', { cx: 50, cy: 95, rx: 44, ry: 5, fill: '#000', 'fill-opacity': 0.5 }), part('M14 41H86V94H14Z', '#c4282d'), part('M14 41H21V94H14Z', '#ea6267', { 'fill-opacity': 0.55 }), part('M64 41H86V94H64Z', '#7f141a', { 'fill-opacity': 0.42 }),
  ...[[28, 58], [35, 76], [24, 86], [68, 60], [78, 74], [66, 86], [80, 52]].map(([cx, cy]) => s('circle', { cx: cx!, cy: cy!, r: 2.1, fill: '#fff3df', 'fill-opacity': 0.72 })),
  part('M43 41H57V94H43Z', '#ffc93c'), part('M52.5 41H57V94H52.5Z', '#c98a1a', { 'fill-opacity': 0.8 }), part('M14 41H86V49H14Z', '#1c0506', { 'fill-opacity': 0.5 }));
const lid = () => svg('0 0 100 100', 'lid', part('M9 27H91V44H9Z', '#d5353b'), part('M9 27H91V30H9Z', '#f58b8f'), part('M67 30H91V44H67Z', '#7f141a', { 'fill-opacity': 0.4 }), part('M42 27H58V44H42Z', '#ffd557'), part('M53 30H58V44H53Z', '#c98a1a', { 'fill-opacity': 0.8 }),
  part('M50 27C40 7 18 1 15 12C13 23 34 29 50 27Z', '#ffc93c'), part('M46 25C38 13 25 9 23 15C22 22 35 26 46 25Z', '#b87a14'), part('M50 27C60 7 82 1 85 12C87 23 66 29 50 27Z', '#ffc93c'), part('M54 25C62 13 75 9 77 15C78 22 65 26 54 25Z', '#b87a14'),
  part('M46 25L33 39L41 38L42 44L51 29Z', '#f2b021'), part('M54 25L67 39L59 38L58 44L49 29Z', '#dc9c1c'), s('ellipse', { cx: 50, cy: 24.5, rx: 6.5, ry: 5.5, fill: '#ffe39a' }));

export class PresentScreen implements Screen {
  readonly el: HTMLElement;
  private words = h('div', 'words');
  private out = h('div', 'out');
  private bar: ActionBar;
  private purse: PurseTag;
  private bits: HTMLElement | null = null;
  private timers: number[] = [];
  private open = false;
  constructor(private ctx: Ctx) {
    this.bar = new ActionBar(ctx); this.purse = new PurseTag(ctx);
    const gift = h('div', 'box', h('div', 'shine'), box(), this.out, lid()); gift.addEventListener('click', () => { if (!this.open) this.unwrap(); });
    this.el = h('div', 'foc-screen foc-present', h('div', 'dim'), gift, h('div', 'foc-safe', this.words, this.purse.el, this.bar.el));
  }
  private say(big: string, small: string): void { clear(this.words); this.words.append(h('b', '', big), h('p', '', small)); }
  enter(): void {
    if (this.open) return; // only the window has changed
    this.bits?.remove(); this.bits = null; clear(this.out); toggle(this.el, 'open', false); this.purse.update();
    this.say('Merry Christmas!', 'A present for you!'); this.bar.set([{ label: 'Open it!', act: () => this.unwrap() }]);
  }
  private unwrap(): void {
    const { host } = this.ctx, had = host.purse.coins, n = host.purse.unwrapGift?.() ?? 0; if (!n) { this.ctx.open('menu'); return; } // somebody has opened it in another window
    this.open = true; toggle(this.el, 'open', true); host.sound('prize'); this.el.appendChild(this.bits = confetti()); this.say(coins(n) + '!', 'Merry Christmas!'); this.purse.update(had);
    for (let i = 0; i < n; i++) {
      const c = h('i', '', h('b', '', coin())), aside = ((i * 0.618) % 1) * 2 - 1; c.style.animationDelay = `${(0.12 + i * 0.045).toFixed(3)}s`;
      c.style.setProperty('--dx', `calc(var(--u)*${Math.round(aside * 620)})`); c.style.setProperty('--dy', `calc(var(--u)*${Math.round(300 + 120 * Math.abs(aside))})`); this.out.appendChild(c);
      this.timers.push(window.setTimeout(() => { this.purse.update(had + i + 1); if (i % 2 === 0) host.sound('coin'); }, 700 + i * 60));
    }
    const santa = host.stages.find(s => s.place === 'noel' && !host.record(s.id)?.medal); // on Christmas Day one wants to see that road first
    this.bar.set([...santa ? [{ label: PLACE_NAME.noel + '!', act: () => { this.ctx.consider(santa); this.ctx.open('stages'); } }] : [], { label: 'Thank you!', act: () => this.ctx.open('menu') }, { label: 'Shop', act: () => this.ctx.open('shop') }]); this.ctx.look();
  }
  says(): string[] { return this.open ? [coins(GIFT) + '!', ...pointed(this.el)] : ['Merry Christmas!', 'A present for you!', 'Open it!']; }
  leave(): void { for (const t of this.timers) clearTimeout(t); this.timers = []; this.open = false; }
  nav(input: NavInput): void {
    if (this.bar.nav(input)) return;
    if (input === 'back' || input === 'start') { if (this.open) { this.ctx.host.sound('back'); this.ctx.open('menu'); } else this.unwrap(); }
  }
}
