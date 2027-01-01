/** The drag strip: how far and against whom, the lights and the gears on the screen, and the slip of paper one gets afterwards. */
import { CAR_SPEC, DRAGSTERS, HOUSE_CARS, type CarId, type Dragster, type StageSpec } from '../contracts.ts';
import type { DragCard, Opponent } from '../game/drag.ts';
import type { PrivateerResults } from '../game/privateer.ts';
import type { StripRace } from '../game/strip.ts';
import { dragMedals, dragPace, expected, headStart, rivalPace, type Change, type Slip } from '../shared/drag.ts';
import { RACES } from '../shared/privateer/strip.ts';
import { STRIPS, wordFor } from '../shared/strip.ts';
import { against, OWNERS, ROUNDS } from '../shared/topfuel.ts';
import { ActionBar, keyGlyph, padKey, pageHead, Prompts, type Ctx, type Screen } from './core.ts';
import { carPhoto } from './cups.ts';
import { css } from './css.ts';
import { clear, h, toggle } from './dom.ts';
import { medalWord, placeWord, secs, speedValue } from './format.ts';
import { icon, medalDisc, trophy, type IconName } from './glyphs.ts';
import { Shots } from './stages.ts';
import type { HudFrame, NavInput } from './types.ts';

export const STRIP_CSS = css`
.foc .foc-strips .where b { display: inline; font: inherit; }
.foc-strips .routes { position: absolute; left: 0; right: 0; top: 84u; bottom: 474u; display: flex; gap: 30u; }
.foc-strips .routes .foc-track { flex: 1; min-width: 0; height: auto; }
.foc-strips .foc-track:not(.is-focus):hover { opacity: .9; }
.foc-strips .name { position: absolute; left: 23u; right: 15u; bottom: 24u; }
.foc-strips b, .foc-strips .ride { position: static; display: block; font: 600 60u/1 'FOC Cond', sans-serif; text-transform: uppercase; }
.foc-strips .foc-track .foc-label { margin-bottom: 10u; letter-spacing: .12em; color: var(--ink); }
.foc-strips .lapel { position: absolute; top: 14u; right: 14u; display: flex; align-items: center; gap: 7u; padding: 8u 9u; background: #141618df; font: 600 33u/1 'FOC Cond', sans-serif; }
.foc-strips .lapel:empty { display: none; }
.foc-strips .lapel svg { position: static; width: 33u; height: 33u; }
.foc-strips .swap { color: var(--sig); }
.foc-strips .swap:hover { color: var(--ink); }
.foc-strips .swap .foc-ico, .foc-strips .ride .foc-ico { width: 42u; height: 42u; }
.foc-strips .duel { position: absolute; left: 0; right: 0; bottom: 92u; height: 352u; display: flex; gap: 26u; }
.foc-strips .seat { position: relative; width: 516u; border-radius: 9u; overflow: hidden; background: #171c1f center / cover no-repeat; }
.foc-strips .seat::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, transparent 52%, rgba(3,5,7,.9)); }
.foc-strips .seat .name { bottom: 20u; z-index: 1; } .foc-strips .seat b { font-size: 50u; } .foc-strips .seat b.long { font-size: 38u; }
.foc-strips .seat .foc-label { margin-bottom: 9u; }
.foc-strips .seat .who { position: absolute; inset: 0; display: grid; place-items: center; font: 700 200u/1 'FOC Cond', sans-serif; color: var(--sig); padding-bottom: 60u; }
.foc-strips .seat .swap { position: absolute; z-index: 2; top: 0; bottom: 0; height: auto; width: 74u; display: grid; place-items: center; } .foc-strips .seat .swap.l { left: 0; } .foc-strips .seat .swap.r { right: 0; }
.foc-strips .seat.picks .name { left: 80u; right: 80u; text-align: center; } .foc-strips .seat:not(.picks) .swap { display: none; }
.foc-strips .legs { display: flex; gap: 10u; } .foc-strips .legs div { flex: 1; min-width: 0; height: 62u; display: flex; align-items: center; justify-content: center; gap: 9u; padding: 0 8u; border-radius: 8u; background: #111519dc; font: 500 25u/1 'FOC Cond', sans-serif; letter-spacing: .05em; text-transform: uppercase; white-space: nowrap; color: var(--dim); }
.foc-strips .legs div.won { color: var(--good); } .foc-strips .legs div.now { color: var(--ink); box-shadow: inset 0 0 0 3u var(--sig); } .foc-strips .legs svg { width: 26u; height: 26u; }
.foc-strips .plan .legs, .foc-strips.fuel .plan .ahead { display: none; } .foc-strips.fuel .plan .legs { display: flex; }
.foc-strips .lapel.cups { gap: 3u; } .foc-strips .lapel.cups svg { width: 45u; height: 45u; }
.foc-strips .plan { flex: 1; min-width: 0; display: flex; flex-direction: column; } .foc-strips .plan .foc-label { color: var(--sig); }
.foc-strips .plan p { flex: 1; margin-top: 12u; font-size: 31u; line-height: 1.26; }
.foc-strips .ahead { display: flex; align-items: center; justify-content: space-between; height: 62u; padding: 0 20u; border-radius: 8u; background: #111519dc; font: 500 27u/1 'FOC Cond', sans-serif; letter-spacing: .1em; text-transform: uppercase; }
.foc-strips .ahead:hover { background: #222a2f; } .foc-strips .ahead i { font: 600 34u/1 'FOC Cond', sans-serif; color: var(--dim); } .foc-strips .ahead.on i { color: var(--good); }
.foc-strips .ride { display: flex; align-items: center; justify-content: center; gap: 20u; width: 100%; height: 118u; margin-top: 16u; background: var(--sig); color: #111416; border-radius: 8u; }
.foc-strips .ride:hover { background: var(--ink); }
.foc.compact .foc-strips .routes { top: 66u; bottom: 300u; gap: 17u; }
.foc.compact .foc-strips .name { left: 15u; right: 10u; bottom: 14u; }
.foc.compact .foc-strips b { font-size: 40u; }
.foc.compact .foc-strips .lapel { right: 9u; top: 9u; gap: 4u; padding: 5u 6u; font-size: 23u; }
.foc.compact .foc-strips .lapel svg { width: 23u; height: 23u; }
.foc.compact .foc-strips .duel { bottom: 60u; height: 224u; gap: 17u; } .foc.compact .foc-strips .seat { width: 346u; } .foc.compact .foc-strips .seat b { font-size: 36u; } .foc.compact .foc-strips .seat b.long { font-size: 27u; }
.foc.compact .foc-strips .seat .name { bottom: 11u; } .foc.compact .foc-strips .seat .foc-label { margin-bottom: 5u; font-size: 19u; } .foc.compact .foc-strips .seat.picks .name { left: 50u; right: 50u; } .foc.compact .foc-strips .seat .who { font-size: 130u; padding-bottom: 42u; }
.foc.compact .foc-strips .plan p { margin-top: 6u; font-size: 23u; } .foc.compact .foc-strips .ahead { height: 45u; font-size: 21u; padding: 0 14u; } .foc.compact .foc-strips .ahead i { font-size: 27u; } .foc.compact .foc-strips .legs { gap: 6u; } .foc.compact .foc-strips .legs div { height: 45u; font-size: 18u; gap: 5u; padding: 0 4u; } .foc.compact .foc-strips .legs svg { width: 18u; height: 18u; } .foc.compact .foc-strips .lapel.cups svg { width: 30u; height: 30u; } .foc.compact .foc-strips .ride { height: 76u; margin-top: 9u; font-size: 39u; gap: 10u; }

/* ---- while driving */

.foc-drag { position: absolute; inset: 0; }
.foc-hud.strip :is(.foc-prog, .foc-notes, .foc-clock .gap, .foc-lights) { display: none !important; }
.foc-tree { position: absolute; left: 50%; top: 0; transform: translateX(-50%); display: grid; grid-template-columns: auto repeat(6, auto); align-items: center; gap: 12u 14u; padding: 15u 26u 17u 28u; transition: opacity .15s .15s; }
.foc-tree.off, .foc-shift.off, .foc-hold.off { opacity: 0; } .foc-tree.off, .foc-shift.off { transition-delay: 0s; } /* both stand in the same place: one goes, then the other comes */
.foc-hold.pull { top: 262u; padding: 18u 34u; font-size: 56u; text-transform: uppercase; background: var(--sig); color: #14181a; transition: none; animation: foc-pull .5s ease-in-out infinite alternate; } .foc-hold.pull .foc-key { color: inherit; border-color: currentColor; } @keyframes foc-pull { to { transform: translateX(-50%) scale(1.07); } }
.foc-tree .lane { display: contents; } .foc-tree .lane .foc-label { max-width: 270u; margin-right: 10u; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 25u; line-height: 1.2; letter-spacing: .06em; color: var(--ink); }
.foc-tree i { width: 44u; height: 44u; border-radius: 50%; background: #1c2022; border: 2u solid #3a4043; } .foc-tree i.in { width: 22u; height: 22u; margin-right: 6u; }
.foc-tree .n1 .in, .foc-tree .n2 .in, .foc-tree .n3 .in, .foc-tree .n4 .in { background: #ffe9ad; border-color: #ffe9ad; box-shadow: 0 0 14u rgba(255,233,173,.7); }
.foc-tree .n2 .a, .foc-tree .n3 .b, .foc-tree .n4 .c { background: #ffb21c; border-color: #ffb21c; box-shadow: 0 0 26u rgba(255,178,28,.75); }
.foc-tree .n5 .g { background: var(--good); border-color: var(--good); box-shadow: 0 0 34u rgba(95,220,124,.9); } .foc-tree .n6 .x { background: var(--bad); border-color: var(--bad); box-shadow: 0 0 34u rgba(255,90,74,.9); }
.foc-hold { position: absolute; left: 50%; top: 148u; transform: translateX(-50%); display: flex; align-items: center; gap: 16u; padding: 14u 26u; white-space: nowrap; font: 600 38u/1 'FOC Cond', sans-serif; letter-spacing: .04em; transition: opacity .25s; }
.foc-shift { position: absolute; left: 50%; top: 0; transform: translateX(-50%); display: flex; align-items: center; gap: 18u; padding: 16u 24u; transition: opacity .15s .15s; }
.foc-shift i { width: 44u; height: 44u; border-radius: 50%; background: #1c2022; border: 2u solid #3a4043; } .foc-shift.n1 .a, .foc-shift.n2 :is(.a, .b), .foc-shift:is(.n3, .n4) :is(.a, .b, .c) { background: #ffb21c; border-color: #ffb21c; }
.foc-shift .now { display: grid; place-items: center; width: 116u; height: 116u; border-radius: 50%; background: #1c2022; border: 4u solid #3a4043; color: var(--dim); }
.foc-shift .now .foc-key { display: inline-flex; transform: scale(1.7); border-color: currentColor; color: inherit; } .foc-shift .now .foc-key:not(.pad) { transform: none; border: 0; padding: 0; font-size: 36u; letter-spacing: .02em; } .foc-shift .now > .foc-ico { width: 60u; height: 60u; }
.foc-shift.n4 .now { background: var(--good); border-color: #fff; color: #0c1a10; box-shadow: 0 0 60u rgba(95,220,124,.95); }
.foc-word { position: absolute; left: 50%; top: 166u; transform: translateX(-50%); font: 700 78u/1 'FOC Cond', sans-serif; text-transform: uppercase; text-shadow: 0 2u 20u rgba(0,0,0,.75); opacity: 0; white-space: nowrap; }
.foc-word.perfect { color: var(--gold); } .foc-word.good { color: var(--good); } .foc-word.soon, .foc-word.late { color: var(--ink); font-size: 60u; } .foc-word.red { color: var(--bad); }
.foc-word.pop { animation: foc-word 1.1s var(--ease) both; } @keyframes foc-word { from { opacity: 0; transform: translateX(-50%) scale(1.5); } 14%, 70% { opacity: 1; transform: translateX(-50%); } to { opacity: 0; transform: translate(-50%, -14u); } }
.foc-both { position: absolute; right: 0; top: 0; width: 440u; padding: 16u 20u 18u; } .foc-both .foc-label { font-size: 21u; letter-spacing: .06em; color: var(--ink); }
.foc-both .way { position: relative; height: 16u; margin: 7u 14u 14u 0; border-radius: 8u; background: rgba(243,240,232,.2); } .foc-both .way:last-child { margin-bottom: 0; }
.foc-both .way i { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; } .foc-both .way i::after { content: ''; position: absolute; left: -13u; top: -5u; width: 26u; height: 26u; border-radius: 50%; background: var(--sig); box-shadow: 0 0 0 3u var(--night); } .foc-both .way.b i::after { background: #6cc4ff; }
.foc-both .way::before { content: ''; position: absolute; right: -14u; top: -6u; width: 14u; height: 28u; background: conic-gradient(#fff 25%, #16191b 0 50%, #fff 0 75%, #16191b 0) 0 0 / 14u 14u; }
.foc.compact .foc-tree { transform: translateX(-50%) scale(.62); transform-origin: 50% 0; } .foc.compact .foc-shift { transform: translateX(-50%) scale(.68); transform-origin: 50% 0; } .foc.compact .foc-word { top: 112u; font-size: 54u; } .foc.compact .foc-hold { top: 94u; font-size: 28u; padding: 9u 18u; } .foc.compact .foc-hold.pull { top: 176u; font-size: 40u; padding: 12u 24u; }
.foc.compact .foc-both { width: 312u; padding: 10u 14u 12u; } .foc.touching .foc-shift .now .foc-key { display: none; }
.foc-touch .hb.now { background: var(--good); border-color: #fff; color: #0c1a10; box-shadow: 0 0 40u rgba(95,220,124,.95); }

/* ---- the slip */
.foc-slip .result { position: absolute; left: 0; top: 0; padding: 24u 38u 28u; border-left: 8u solid var(--sig); max-width: 1000u; }
.foc-slip .result.won { border-color: var(--good); } .foc-slip .result.lost { border-color: var(--bad); }
.foc-slip .jumbo { margin: 6u 0 10u; font: 600 96u/1 'FOC Cond', sans-serif; text-transform: uppercase; } .foc-slip .prize { display: flex; align-items: center; gap: 16u; min-height: 62u; margin-top: 10u; font: 500 34u/1.2 'FOC Text', sans-serif; } .foc-slip .prize svg { width: 60u; height: 60u; } .foc-slip .new { color: var(--sig); } .foc-slip .prize.cup { font-size: 50u; color: var(--gold); } .foc-slip .prize.cup svg { width: 104u; height: 104u; }
.foc-slip .sheet { position: absolute; right: 26u; top: 8u; } .foc-slip .paper { width: 596u; padding: 34u 40u 62u; color: #23262b; background: #f5f0e1; transform: rotate(1.4deg); box-shadow: 0 18u 60u rgba(0,0,0,.55); font: 500 31u/1 'FOC Cond', sans-serif;
  clip-path: polygon(0 0, 100% 0, 100% calc(100% - 16u), 95% 100%, 90% calc(100% - 16u), 85% 100%, 80% calc(100% - 16u), 75% 100%, 70% calc(100% - 16u), 65% 100%, 60% calc(100% - 16u), 55% 100%, 50% calc(100% - 16u), 45% 100%, 40% calc(100% - 16u), 35% 100%, 30% calc(100% - 16u), 25% 100%, 20% calc(100% - 16u), 15% 100%, 10% calc(100% - 16u), 5% 100%, 0 calc(100% - 16u)); }
.foc-slip .paper h2 { font: 700 58u/1 'FOC Cond', sans-serif; letter-spacing: .03em; text-transform: uppercase; } .foc-slip .paper .how { margin: 6u 0 18u; font-size: 27u; letter-spacing: .08em; text-transform: uppercase; color: #6a6557; }
.foc-slip table { width: 100%; border-collapse: collapse; } .foc-slip td, .foc-slip th { padding: 11u 0; border-top: 2u dashed #b9b19b; text-align: right; font-weight: 600; white-space: nowrap; } .foc-slip :is(td, th):first-child { text-align: left; font-weight: 500; color: #6a6557; } .foc-slip th { font-size: 26u; line-height: 1.1; } .foc-slip td { font-size: 36u; }
.foc-slip td:not(:first-child), .foc-slip th:not(:first-child) { width: 33%; } .foc-slip tr.main td { font-size: 52u; font-weight: 700; } .foc-slip tr.main td:first-child { font-size: 36u; font-weight: 600; color: #23262b; } .foc-slip td.best { color: #12682f; } .foc-slip td.bad { color: #b3281c; }
.foc-slip .foc-actions { background: #070b0de0; padding: 10u 34u 8u; bottom: 10u; gap: 42u; border-radius: 6u; } .foc-slip .foc-action { display: flex; align-items: center; gap: 12u; padding: 15u 0; font-size: 43u; opacity: .83; } .foc-slip .foc-action svg { width: 41u; height: 41u; } .foc-slip .foc-action.is-focus { color: var(--sig); opacity: 1; }
.foc.compact .foc-slip .result { padding: 14u 22u 16u; max-width: 760u; } .foc.compact .foc-slip .jumbo { font-size: 62u; } .foc.compact .foc-slip .prize { font-size: 25u; min-height: 44u; gap: 11u; } .foc.compact .foc-slip .prize svg { width: 42u; height: 42u; } .foc.compact .foc-slip .prize.cup { font-size: 34u; } .foc.compact .foc-slip .prize.cup svg { width: 66u; height: 66u; }
.foc.compact .foc-slip .paper { width: 404u; padding: 20u 26u 34u; font-size: 22u; } .foc.compact .foc-slip .paper h2 { font-size: 40u; } .foc.compact .foc-slip .paper .how { font-size: 20u; margin: 3u 0 9u; } .foc.compact .foc-slip th { font-size: 19u; } .foc.compact .foc-slip :is(td, th) { padding: 6u 0; } .foc.compact .foc-slip td, .foc.compact .foc-slip tr.main td:first-child { font-size: 26u; } .foc.compact .foc-slip tr.main td { font-size: 36u; }
.foc.compact .foc-slip .foc-actions { padding: 6u 24u; gap: 26u; } .foc.compact .foc-slip .foc-action { font-size: 31u; } .foc.compact .foc-slip .foc-action svg { width: 29u; height: 29u; }
`;

/** what one could win next with this machine, and in what time. After gold there is only the run in which everything goes right */
function goal(car: CarId, real: boolean, spec: StageSpec, time = Infinity): string {
  const medals = dragMedals(car, real, spec), best = dragPace(car, real, spec)?.[1] ?? 0, next = time > medals.bronze ? 'bronze' : time > medals.silver ? 'silver' : time > medals.gold ? 'gold' : null;
  return next ? `${medalWord(next)} at ${secs(medals[next])}` : time > best ? `Perfect run ${secs(best)}` : 'Better than perfect!';
}

type Rival = CarId | 'fair';
/** the next race of a top fuel evening */
const heat = (ride: Dragster, round: number): Opponent => ({ rival: against(ride, round), ahead: false, ride, round });
/** a photograph with a name on it */
class Seat {
  readonly label = h('div', 'foc-label'); readonly name = h('b', ''); private who = h('div', 'who');
  /** its own, for the same machine may stand in both lanes */ private photos = new Map<CarId, HTMLElement>();
  readonly el: HTMLElement; private photo = h('div', '');
  constructor(cls: string, ...kids: Node[]) { this.photo.style.cssText = 'position:absolute;inset:0'; this.el = h('div', 'seat ' + cls, this.photo, h('div', 'name foc-shadow', this.label, this.name), ...kids); }
  show(id: Rival, label: string): void {
    clear(this.photo);
    if (id === 'fair') { this.who.textContent = '?'; this.photo.append(this.who); }
    else {
      let el = this.photos.get(id); if (!el) { el = h('div', ''); el.style.cssText = 'position:absolute;inset:0;background:center/cover no-repeat'; this.photos.set(id, el); carPhoto(id, el); }
      this.photo.append(el);
    }
    this.label.textContent = label; this.name.textContent = id === 'fair' ? 'Fair race' : CAR_SPEC[id].name; toggle(this.name, 'long', this.name.textContent.length > 15);
  }
}

/** the tile after the three distances: an evening with borrowed machines, over all three of them */
const FUEL = STRIPS.length, SAY = ['Win three races in a row for the gold cup.', 'One down, two to go!', 'The final! Win this one, and the cup is yours.'];
export class StripsScreen implements Screen {
  readonly el: HTMLElement;
  private prompts: Prompts; private line = 0; private rival: Rival = 'fair'; private ahead = true; private rivals: Rival[] = ['fair']; private ride: Dragster = DRAGSTERS[0]!;
  private tiles = [...STRIPS.map(s => s.id), 'topfuel'].map(id => {
    const best = h('div', 'lapel'), goal = h('div', 'foc-label'), name = h('b', ''), el = h('button', 'foc-track', best, h('div', 'name foc-shadow', goal, name)); el.type = 'button';
    Shots.url(id).then(link => { el.style.backgroundImage = `url(${link})`; }, () => { /* the name says it all */ });
    return { el, best, goal, name };
  });
  private mine: Seat; private them: Seat;
  private how = h('div', 'foc-label'); private note = h('p', ''); private state = h('i', ''); private lead = h('button', 'ahead', h('span', '', 'Head start'), this.state); private legs = h('div', 'legs');

  constructor(private ctx: Ctx) {
    this.prompts = new Prompts(ctx); this.tiles.forEach(({ el }, i) => el.addEventListener('click', () => this.pick(i)));
    const swap = (d: -1 | 1, what: string) => { const b = h('button', 'swap ' + (d < 0 ? 'l' : 'r'), icon(d < 0 ? 'left' : 'right')); b.type = 'button'; b.setAttribute('aria-label', (d < 0 ? 'Previous ' : 'Next ') + what); b.addEventListener('click', () => this.swap(d)); return b; };
    this.mine = new Seat('mine', swap(-1, 'machine'), swap(1, 'machine')); this.them = new Seat('them', swap(-1, 'rival'), swap(1, 'rival'));
    this.lead.type = 'button'; this.lead.addEventListener('click', () => this.flip());
    const go = h('button', 'ride', 'Race!', icon('play')); go.type = 'button'; go.addEventListener('click', () => this.go());
    this.el = h('div', 'foc-screen foc-page foc-strips', h('div', 'foc-shade full'), h('div', 'foc-safe', pageHead('Race / Drag race'), h('div', 'routes rise', ...this.tiles.map(t => t.el)),
      h('div', 'duel rise', this.mine.el, this.them.el, h('div', 'plan foc-shadow', this.how, this.note, this.lead, this.legs, go)), this.prompts.el));
  }
  private get fuel(): boolean { return this.line === FUEL; }
  private get round(): number { return this.ctx.host.fuel?.round(this.ride) ?? 0; }
  private get spec(): StageSpec { return STRIPS[this.fuel ? this.round : this.line]!; }

  enter(): void {
    const { car, real, units } = this.ctx.settings(), { drags, fuel, seen } = this.ctx.host;
    this.rivals = ['fair', ...HOUSE_CARS.filter(id => id !== 'moonster' && seen?.(id) && dragPace(id, real, STRIPS[0]!)), ...DRAGSTERS]; if (!this.rivals.includes(this.rival)) this.rival = 'fair';
    this.tiles.forEach(({ best, goal: next, name }, i) => {
      clear(best); if (i === FUEL) { best.className = 'lapel cups'; best.append(...DRAGSTERS.map(id => trophy(fuel?.cup(id) ?? 0))); name.textContent = 'Top fuel'; next.textContent = 'Three races, one cup'; return; }
      const spec = STRIPS[i]!, run = drags?.best(car, real, spec), medal = drags?.medal(car, real, spec); if (run) best.append(medalDisc(medal ?? null), h('span', '', secs(run.time)));
      name.textContent = wordFor(spec, units === 'mph'); next.textContent = goal(car, real, spec, run?.time);
    });
    this.update();
  }
  refresh(): void {
    const { rival, fuel } = this;
    this.prompts.set([{ nav: 'ok', label: 'Race!' }, { nav: 'left', label: 'Distance', only: 'keys' }, { nav: 'tabL', pair: 'tabR', label: fuel ? 'Machine' : 'Rival', only: 'keys' }, ...(fuel || rival === 'fair' ? [] : [{ nav: 'up' as const, label: 'Head start', only: 'keys' as const }]), { nav: 'back', label: 'Back' }]);
  }
  private update(): void {
    const { rival, spec, ahead, fuel, ride, round } = this, { car, real, units } = this.ctx.settings(); this.tiles.forEach(({ el }, i) => toggle(el, 'is-focus', i === this.line));
    toggle(this.el, 'fuel', fuel); toggle(this.mine.el, 'picks', fuel); toggle(this.them.el, 'picks', !fuel);
    if (fuel) {
      const them = against(ride, round); this.mine.show(ride, 'Yours for tonight'); this.them.show(them, OWNERS[them]); this.how.textContent = round ? `Race ${round + 1} of ${ROUNDS}` : 'Top fuel evening'; this.note.textContent = SAY[round]!;
      clear(this.legs); this.legs.append(...STRIPS.map((s, i) => h('div', i < round ? 'won' : i === round ? 'now' : '', i < round ? icon('check') : null, h('span', '', wordFor(s, units === 'mph')))));
      this.refresh(); return;
    }
    this.mine.show(car, 'Your machine'); this.them.show(rival, 'In the other lane'); this.lead.style.visibility = rival === 'fair' ? 'hidden' : ''; toggle(this.lead, 'on', ahead); this.state.textContent = ahead ? 'On' : 'Off';
    if (rival === 'fair') { this.how.textContent = 'Who will it be?'; this.note.textContent = 'Somebody about as quick as you are. It is going to be close!'; }
    else {
      const mine = this.ctx.host.usual?.(spec) ?? expected(car, real, spec), theirs = rivalPace(rival, real, spec)! * 1.02 + .26, gap = headStart(mine, theirs), n = Math.max(1, Math.round(Math.abs(gap)));
      this.how.textContent = Math.abs(gap) < .5 ? 'A close one' : gap > 0 ? 'They are quicker' : 'You are quicker';
      this.note.textContent = Math.abs(gap) < .5 ? 'You two are just about as quick.' : !ahead ? 'Both of you get the green light together.' : `${gap > 0 ? 'You start' : 'They start'} ${n} second${n > 1 ? 's' : ''} before ${gap > 0 ? 'them' : 'you'}, to make it fair.`;
    }
    this.refresh();
  }
  private pick(i: number): void { if (i !== this.line) this.ctx.host.sound('move'); this.line = (i + this.tiles.length) % this.tiles.length; this.update(); }
  private swap(d: -1 | 1): void {
    const on = <T>(list: readonly T[], now: T): T => list[(list.indexOf(now) + d + list.length) % list.length]!;
    if (this.fuel) this.ride = on(DRAGSTERS, this.ride); else this.rival = on(this.rivals, this.rival); this.ctx.host.sound('move'); this.update();
  }
  private flip(): void { if (this.fuel || this.rival === 'fair') return; this.ahead = !this.ahead; this.ctx.host.sound('move'); this.update(); }
  private go(): void {
    const { spec, rival, ahead, ride, round } = this, { host } = this.ctx; host.sound('select');
    if (this.fuel) { host.startStage(spec, { ghost: false, strip: heat(ride, round) }); return; } // nothing to choose and nothing to tune: it is only lent
    this.ctx.ready({ spec, from: 'strips', over: 'Drag race', ...(rival !== 'fair' && { against: CAR_SPEC[rival].name }), go: () => { this.ctx.suit(spec); host.startStage(spec, { ghost: false, strip: { rival, ahead } }); } });
  }
  place() { return this.spec.place; }
  says(): string[] { return [this.fuel ? 'Top fuel' : wordFor(this.spec, this.ctx.settings().units === 'mph'), 'Rival', this.them.name.textContent!, this.note.textContent!]; }
  nav(input: NavInput): void {
    if (input === 'left' || input === 'right') this.pick(this.line + (input === 'left' ? -1 : 1));
    else if (input === 'tabL' || input === 'tabR') this.swap(input === 'tabL' ? -1 : 1);
    else if (input === 'up' || input === 'down') this.flip();
    else if (input === 'ok' || input === 'start') this.go();
    else if (input === 'back') { this.ctx.host.sound('back'); this.ctx.open('race'); }
  }
}

// ------------------------------------------------------------------------------------------------ while driving

const WORD: Record<Change, string> = { perfect: 'Perfect!', good: 'Good!', soon: 'Too soon!', late: 'Late!' };
const LAMPS = ['in', 'a', 'b', 'c', 'g', 'x'] as const;

/** The start lights of both lanes, then in the same place the light for the gears. Only touches the page when something has changed. */
export class StripHud {
  private names = [h('span', 'foc-label', 'You'), h('span', 'foc-label')]; private posts = this.names.map(name => h('div', 'lane', name, ...LAMPS.map(c => h('i', c))));
  private tree = h('div', 'foc-tree foc-plate-d', ...this.posts); private hold = h('div', 'foc-hold foc-plate-d');
  private button = h('div', 'now'); private shift = h('div', 'foc-shift foc-plate-d off', h('i', 'a'), h('i', 'b'), h('i', 'c'), this.button); private word = h('div', 'foc-word'); /** behind the line, until the parachute is out */ private ring = h('div', 'foc-hold pull off');
  private titles = [h('div', 'foc-label', 'You'), h('div', 'foc-label')]; private dots = [h('i'), h('i')]; private ways = this.dots.map((dot, i) => h('div', 'way ' + 'ab'[i], dot)); private both = h('div', 'foc-both foc-plate-d', ...this.titles.flatMap((t, i) => [t, this.ways[i]!]));
  readonly el = h('div', 'foc-drag', this.tree, this.hold, this.shift, this.word, this.ring, this.both);
  private lit = [-1, -1]; private at = [-1, -1]; private gear = -1; private told = -9; private hint = -1; private home = false; private fast = false; private race: StripRace | null = null;
  constructor(private ctx: Ctx, /** the button on the glass that changes gear */ private lever?: (now: boolean) => void) { this.device(); }

  device(): void {
    const { ctx } = this, key = () => ctx.device === 'touch' ? null : ctx.device === 'gamepad' ? padKey(ctx.signs, 'hand') : h('span', 'foc-key', 'Space');
    clear(this.button); this.button.append(key() ?? icon('up')); clear(this.ring); this.ring.append(...[key(), h('span', '', 'Parachute!')].filter(e => e !== null)); this.hint = -1;
  }
  private begin(race: StripRace): void {
    this.race = race; this.home = this.fast = false; toggle(this.ring, 'off', true); this.told = -9; this.hint = this.gear = -1; this.lit = [-1, -1]; this.at = [-1, -1]; toggle(this.word, 'pop', false);
    const name = race.rival?.who.name ?? ''; for (const list of [this.names, this.titles]) list[1]!.textContent = name; for (const el of [this.posts[1]!, this.titles[1]!, this.ways[1]!]) el.style.display = race.rival ? '' : 'none';
  }
  frame(f: HudFrame): void {
    const race = f.strip; if (!race) return; if (race !== this.race) this.begin(race);
    const { mine, rival } = race, { car } = mine, since = race.now - mine.green, gone = mine.away ? since - mine.off : 0, them = rival?.lane;
    for (let i = 0; i < 2; i++) {
      const lane = i ? them : mine; if (!lane) continue;
      const lamp = race.lamps(lane), at = Math.round(400 * Math.max(0, Math.min(1, lane.at / lane.length))); if (lamp !== this.lit[i]) { this.lit[i] = lamp; this.posts[i]!.className = 'lane n' + lamp; }
      if (at !== this.at[i]) { this.at[i] = at; this.dots[i]!.style.transform = `translateX(${at / 4}%)`; }
    }
    toggle(this.tree, 'off', gone > .9);
    // ---- what to do now, until the car has left
    const go = car.throttle > .15, stop = car.brake > .1, hint = mine.away ? 5 : since >= 0 ? 4 : mine.feet ? 3 : go ? stop ? 2 : 1 : 0;
    if (hint !== this.hint) this.advise(hint);
    // ---- the gears
    const light = mine.away && !mine.time ? mine.light : 0, on = gone > .9 && !mine.time && mine.geared;
    toggle(this.shift, 'off', !on); if (light !== this.gear) { this.gear = light; this.shift.className = `foc-shift foc-plate-d n${light}${on ? '' : ' off'}`; this.lever?.(light === 4); }
    const fast = !!mine.time && mine.chute && !race.cord; if (fast !== this.fast) { this.fast = fast; toggle(this.ring, 'off', !fast); this.lever?.(fast); }
    if (mine.soon && this.told === -9) { this.told = -8; this.shout(WORD.soon, 'red'); }
    if (mine.word && mine.wordAt !== this.told) { this.told = mine.wordAt; this.shout(WORD[mine.word], mine.word); }
    if (mine.time && !this.home) { this.home = true; if (race.winner && !mine.soon && !mine.wide) this.shout(race.winner > 0 ? 'You win!' : 'Second!', race.winner > 0 ? 'perfect' : 'late'); }
  }
  private shout(text: string, cls: string): void { const { word } = this; word.textContent = text; word.className = 'foc-word ' + cls; void word.offsetWidth; toggle(word, 'pop', true); }
  private advise(hint: number): void {
    this.hint = hint; const { ctx, hold } = this, pad = ctx.device === 'gamepad', touch = ctx.device === 'touch'; toggle(hold, 'off', hint === 5); if (hint === 5) return;
    const gas = () => touch ? null : pad ? padKey(ctx.signs, 'go') : keyGlyph(ctx, 'up'), brake = () => touch ? null : pad ? padKey(ctx.signs, 'brake') : keyGlyph(ctx, 'down');
    clear(hold); for (const part of hint === 0 ? ['Hold', gas() ?? '\u201cGo\u201d'] : hint === 1 ? ['Wait for green'] : hint === 2 ? ['Let go of', brake() ?? 'the brake', 'on green'] : hint === 3 ? ['Wait for green, then pedal'] : ['Go! Go! Go!']) hold.append(typeof part === 'string' ? h('span', '', part) : part);
  }
}

// ------------------------------------------------------------------------------------------------ the slip

const CUP = ['', 'Bronze', 'Silver', 'Gold'] as const;
/** Printed as one comes home. The other column fills up when they do. */
/** in the career for grown-ups: what this race means for the meeting */
const after = ({ over, place, road }: NonNullable<PrivateerResults['rally']>): string => !over ? `Through to the ${RACES[road + 1]!.toLowerCase()}.` : place === 1 ? 'Nobody left to race. First of eight.' : `${placeWord(place)} of eight. The chairs are by the tower.`;

export class SlipScreen implements Screen {
  readonly el: HTMLElement; private result = h('div', 'result foc-plate-d rise'); private paper = h('div', 'paper'); private bar: ActionBar; private card: DragCard | null = null; private spoken: string[] = []; private first = () => { /* set as the page comes up */ };
  constructor(private ctx: Ctx) { this.bar = new ActionBar(ctx); this.el = h('div', 'foc-screen foc-slip', h('div', 'foc-safe', this.result, h('div', 'sheet rise', this.paper), this.bar.el)); }

  show(card: DragCard): void { this.card = card; this.update(); }
  update(): void {
    const { card } = this; if (!card) return;
    const { race, medal, before, record, spec, evening, meeting } = card, { mine, rival } = race, { units } = this.ctx.settings(), them = rival?.lane, won = race.winner, name = rival?.who.name ?? '', by = race.lead, whole = !them || !!them.time, ahead = them ? Math.round((them.green - mine.green) * 100) / 100 : 0;
    const line = mine.soon ? 'Too soon!' : mine.wide ? 'Wrong lane!' : won > 0 ? `You beat ${name}!` : won < 0 ? ahead ? `${name} was first` : `${name} was quicker` : 'Home!';
    const why = mine.soon ? 'Wait for the green light.' : mine.wide ? 'Stay on your side of the middle line.' : !won || !whole ? '' : by < .01 ? 'By a whisker!' : by < .1 ? `By ${secs(by)} seconds. What a finish!` : `By ${secs(by)} seconds`;
    const { won: through = false, round = 0, cup = 0 } = evening ?? {}, prize = meeting ? after(meeting.paper.rally!) : evening ? cup ? `${CUP[cup]} cup!` : through ? `On to ${units === 'mph' ? 'the ' : ''}${wordFor(STRIPS[round + 1] ?? spec, units === 'mph').toLowerCase().replace('one ', '')}!` : 'Race again. You can do it!' : '';
    this.spoken = meeting ? [] : [mine.soon || mine.wide ? 'Try again!' : line, ...(evening ? cup ? [prize] : [] : medal ? [medalWord(medal) + '!'] : [])];
    clear(this.result); this.result.className = 'result foc-plate-d rise' + (won > 0 ? ' won' : won < 0 ? ' lost' : '');
    this.result.append(h('div', 'foc-label', [evening && `Race ${round + 1} of ${ROUNDS}`, why || 'Drag race'].filter(Boolean).join('  \u00b7  ')), h('div', 'jumbo', line), h('div', 'prize' + (cup ? ' cup' : ''), meeting ? null : evening ? cup ? trophy(cup) : null : medal ? medalDisc(medal) : null, !meeting && record && before ? h('span', 'new', 'New best!') : null, h('span', '', meeting || evening ? prize : mine.soon || mine.wide ? 'No medal this time' : goal(card.car, card.real, spec, Math.min(mine.time, before?.time ?? Infinity)))));
    const row = (what: string, value: (s: Slip) => string, better: (s: Slip) => number, cls = ''): HTMLElement => {
      const a = mine.slip, b = them?.time ? them.slip : null, k = b ? Math.sign(better(b) - better(a)) : 0;
      return h('tr', cls, h('td', '', what), h('td', k > 0 ? 'best' : '', value(a)), them ? h('td', k < 0 ? 'best' : '', b ? value(b) : '\u2026') : null);
    };
    const cut = (t: number) => Math.floor(t * 100 + 1e-6), speed = units === 'mph' ? 'mph' : 'km/h', left = row('Start', s => (s.off < 0 ? '\u2212' : '') + secs(Math.abs(s.off)), s => s.off < 0 ? 1e4 : cut(s.off)), table = h('table', '', h('tr', '', h('th', ''), h('th', '', 'You'), them ? h('th', '', name) : null),
      ahead ? h('tr', '', h('td', '', 'Head start'), h('td', '', ahead > 0 ? secs(ahead) : '\u2013'), h('td', '', ahead < 0 ? secs(-ahead) : '\u2013')) : null,
      left, row('20 metres', s => secs(s.start), s => cut(s.start)), row('Halfway', s => secs(s.half), s => cut(s.half)), row('Finish', s => secs(s.time), s => cut(s.time), 'main'), row('Speed', s => `${speedValue(s.speed, units)} ${speed}`, s => -speedValue(s.speed, units)),
      mine.geared ? row('Perfect gears', s => s.changes ? `${s.perfect} of ${s.changes}` : '\u2013', s => s.changes ? -s.perfect / s.changes : 0) : null);
    if (mine.soon) left.children[1]!.className = 'bad';
    clear(this.paper); this.paper.append(h('h2', '', 'Straight Face'), h('div', 'how', [meeting && RACES[meeting.paper.rally!.road], wordFor(spec, units === 'mph'), meeting?.name ?? CAR_SPEC[card.car].name].filter(Boolean).join('  \u00b7  ')), table);
  }
  enter(): void {
    const { host } = this.ctx, { card } = this, fair = card?.against.rival === 'fair', on = card?.evening, next = on?.won ? (on.round + 1) % ROUNDS : 0;
    const all: [string, IconName, () => void][] = card?.meeting ? [['Go on', 'right', () => host.privateer.handIn?.()], ['Replay', 'play', () => host.watchReplay()]] : [on?.won ? [next ? 'Next race' : 'Once more', next ? 'right' : 'reset', () => host.startStage(STRIPS[next]!, { ghost: false, strip: heat(on.ride, next) })] : ['Again', 'reset', () => host.retry()], ...(fair ? [['Next rival', 'right', () => host.startStage(card!.spec, { ghost: false, strip: card!.against })] as [string, IconName, () => void]] : []), ['Replay', 'play', () => host.watchReplay()], ['Drag race', 'flag', () => host.quit()]];
    this.first = all[0]![2]; this.bar.set(all.map(([label, , act]) => ({ label, act }))); this.bar.el.querySelectorAll('button').forEach((el, i) => el.prepend(icon(all[i]![1])));
  }
  nav(input: NavInput): void {
    const { host } = this.ctx; if (this.card?.meeting && (input === 'back' || input === 'start')) { host.sound('select'); this.first(); }
    else if (input === 'back') { host.sound('back'); host.quit(); } else if (input === 'start') this.first(); else this.bar.nav(input);
  }
  says(): string[] { if (this.card?.meeting) return []; const at = this.bar.el.querySelector('.is-focus')?.textContent; return [...this.spoken, at === 'Replay' ? 'Watch the replay' : at === 'Drag race' ? 'Back' : at === 'Next rival' ? 'Rival' : 'Again']; }
}
