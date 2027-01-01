/** Loading, results, the replay bar and photo mode. */

import { BULLS } from '../game/bull.ts';
import { dodgeResult, ringResult } from './arena.ts';
import { inShed } from '../shared/shed.ts';
import { CAR_SPEC, type StageSpec } from '../contracts.ts';
import { PHOTO_FILTERS, type NavInput, type PhotoFilter, type PhotoParams, type ReplayFrame, type ResultsData, type StagePreview } from './types.ts';
import { EXAM } from '../shared/privateer/events.ts';
import { RACES } from '../shared/privateer/strip.ts';
import { SetupKey } from './setup.ts';
import { lessonOf } from './career.ts';
import { pointed } from './aloud.ts';
import { ActionBar, Form, Prompts, cycle, pageHead, type Ctx, type FormRow, type Screen } from './core.ts';
import { css } from './css.ts';
import { NOSE_PARTS } from '../shared/nose.ts';
import { hillById, hillTarget } from '../shared/climb.ts';
import { isStrip, wordFor } from '../shared/strip.ts';
import { Payout, PurseTag, confetti } from './cups.ts';
import { clear, h, toggle } from './dom.ts';
import { LOOK_NAME, QUALIFYING, delta, distance, medalWord, placeWord, speedValue, stageTime, stageTimeWhole, whereabouts } from './format.ts';
import { standing } from './privateer/journey.ts';
import { emblem, icon, medalDisc, type Shown } from './glyphs.ts';
import { roseLine } from './roses.ts';
import { bikeRows, shedResult, trickWord } from './shed.ts';
import { RouteMap } from './route.ts';
import { dustLine, dustTable, trucksLine } from './dust.ts';
import { rwcLine, rxwcLine } from './rwc.ts';
import type { Series } from './shields.ts';
import { Shots, shotOf, rivalry } from './stages.ts';

export const RACE_CSS = css`
/* ---------- loading */
.foc-loading { background: #060809; }
.foc-loading .what { position: absolute; left: 0; top: 34%; width: 760u; }
.foc-loading .what .foc-h1 { margin-top: 18u; }
.foc-loading .what .facts { margin-top: 22u; }
.foc-loading .tip { position: absolute; left: 0; bottom: 92u; width: 700u; }
.foc-loading .tip p { font-size: 31u; line-height: 1.3; margin-top: 12u; }
.foc-loading .foc-map { position: absolute; left: 820u; right: 0; top: 40u; bottom: 96u; }
.foc-loading .bar { position: absolute; left: 0; right: 0; bottom: 0; }
.foc-loading .bar .track { height: var(--hairline); background: var(--hair); position: relative; margin-top: 14u; }
.foc-loading .bar .track i { position: absolute; left: 0; top: -2u; height: 5u; width: 100%; background: var(--sig); transform-origin: left; transform: scaleX(0); transition: transform .35s ease; }
.foc-loading .bar .row { display: flex; justify-content: space-between; }
.foc-loading .foc-prompts { left: auto; right: 0; top: 0; bottom: auto; }
.foc-loading .foc-emblem { position: absolute; left: 0; top: 0; width: 44u; height: 44u; }

/* ---------- results */
.foc-results .top { position: absolute; left: 0; top: 96u; }
.foc-results .bigtime { display: flex; align-items: center; gap: 34u; margin-top: 10u; }
.foc-results .bigtime .t { font: 600 216u/.9 'FOC Cond', sans-serif; letter-spacing: -.005em; }
.foc-results .bigtime .foc-medal { width: 104u; height: 104u; }
.foc-results .medalword { font: 600 44u/1 'FOC Cond', sans-serif; letter-spacing: .08em; text-transform: uppercase; }
.foc-results .medalword small { display: block; font: 500 22u/1 'FOC Cond', sans-serif; letter-spacing: .16em; color: var(--dim); margin-top: 10u; }
/* two medals: the road's and the car's */
.foc-results .medalword .what { margin: 0 0 8u; color: var(--sig); } .foc-results .bigtime.both .foc-medal { width: 124u; height: 124u; } .foc-results .bigtime.both { gap: 24u; } .foc-results .bigtime.both .medalword { min-width: 210u; }
.foc-results .record { display: inline-block; background: var(--sig); color: #111; font: 600 26u/1 'FOC Cond', sans-serif; letter-spacing: .2em; text-transform: uppercase; padding: 11u 18u 10u; margin-top: 22u; }
.foc-results .record.lost { background: rgba(243,240,232,.16); color: var(--ink); } .foc-results .record + .record { margin-left: 16u; }
.foc-results .foc-earned { position: absolute; right: 0; top: 104u; align-items: flex-end; } .foc.compact .foc-results .foc-earned { top: 58u; }
/* beside two medals there is less room: small coins above them, and the cups below */
.foc-results .foc-earned.two { top: 92u; --cup: 112u; } .foc-results .foc-earned.two.pair { --cup: 84u; --word: 46u; } .foc-results .foc-earned.two .pay { --coin: 54u; } .foc-results .foc-earned.two .pay + .cup { margin-top: 112u; }
.foc.compact .foc-results .foc-earned.two { top: 54u; --cup: 62u; --word: 34u; } .foc.compact .foc-results .foc-earned.two.pair { --cup: 46u; --word: 28u; } .foc.compact .foc-results .foc-earned.two.pair .pay + .cup { margin-top: 60u; } .foc.compact .foc-results .foc-earned.two .pay { --coin: 34u; } .foc.compact .foc-results .foc-earned.two:not(.pair) .pay + .cup { margin-top: 74u; }
.foc-results .tables { position: absolute; left: 0; right: 0; top: 472u; display: grid; grid-template-columns: 760u 1fr 520u; }
.foc-results .foc-trow .d { width: 150u; text-align: right; font: 600 34u/1 'FOC Cond', sans-serif; }
.foc-results .foc-trow .d.good { color: var(--good); } .foc-results .foc-trow .d.bad { color: var(--bad); }
.foc-results .foc-trow .t { width: 170u; text-align: right; }
.foc-results .foc-trow.me .k, .foc-results .foc-trow.me .t { color: var(--sig); }
.foc-results .hd { height: 40u; display: flex; align-items: flex-start; border-bottom: var(--hairline) solid var(--hair); }
.foc-results.opened .foc-actions { gap: 34u; }
.foc-results.opened .foc-action { font-size: 42u; }
.foc.compact .foc-results.opened .foc-actions { gap: 18u; }
.foc.compact .foc-results.opened .foc-action { font-size: 31u; }
.foc-actions { position: absolute; left: 0; bottom: 78u; display: flex; gap: 56u; }
.foc-action { font: 600 50u/1 'FOC Cond', sans-serif; letter-spacing: .04em; text-transform: uppercase; opacity: .5; padding: 10u 0 14u; border-bottom: 6u solid transparent; pointer-events: auto; transition: opacity .2s, border-color .2s; white-space: nowrap; }
.foc-action.is-focus { opacity: 1; border-bottom-color: var(--sig); }
.foc.compact .foc-results .top { top: 56u; }
.foc.compact .foc-results .bigtime { margin-top: 4u; gap: 26u; }
.foc.compact .foc-results .bigtime .t { font-size: 112u; }
.foc.compact .foc-results .bigtime .foc-medal { width: 64u; height: 64u; }
.foc.compact .foc-results .medalword { font-size: 36u; } .foc.compact .foc-results .bigtime.both { gap: 14u; } .foc.compact .foc-results .bigtime.both .foc-medal { width: 78u; height: 78u; } .foc.compact .foc-results .bigtime.both .medalword { min-width: 130u; } .foc.compact .foc-results .bigtime.both .medalword small:not(.what) { display: none; }
.foc.compact .foc-results .record { margin-top: 8u; font-size: 22u; padding: 9u 14u 8u; }
.foc.compact .foc-results .tables { top: 250u; grid-template-columns: 560u 1fr 420u; }
.foc.compact .foc-results .hd { height: 30u; }
.foc.compact .foc-results .tables .foc-trow { height: 36u; font-size: 22u; }
.foc.compact .foc-results .tables .foc-trow .t, .foc.compact .foc-results .tables .foc-trow .d { font-size: 26u; }
.foc.compact .foc-results .tables .foc-trow .foc-medal { width: 20u; height: 20u; }
.foc-results .small { margin-top: 22u; }
.foc.compact .foc-results .small { display: none; }
.foc.compact .foc-results .foc-prompts { display: none; }
.foc.compact .foc-actions { bottom: 0; gap: 44u; }
.foc.compact .foc-action { font-size: 36u; padding: 8u 0 10u; border-bottom-width: 5u; }
.foc.compact .foc-loading .what { top: 22%; width: 620u; }
.foc.compact .foc-loading .what .foc-h1 { font-size: 78u; }
.foc.compact .foc-loading .tip { bottom: 76u; width: 600u; }
.foc.compact .foc-loading .tip p { font-size: 26u; }
.foc.compact .foc-loading .foc-map { left: 660u; top: 10u; bottom: 80u; }

/* three lines beside each other; on a phone two, and there eight places above four buttons */
.foc-results .trucks .record { letter-spacing: .10em; }
.foc.compact .foc-results.journey .tables { top: 244u; }
.foc.compact .foc-results.journey .tables .foc-trow { height: 26u; }
.foc.compact .foc-results .trucks .best { display: none; }
.foc.compact .foc-results .trucks .best + .record { margin-left: 0; }

/* Ten named splits on the left, the clock in the middle, the other seven on the right. */
.foc-results.ascent .bigtime .t { font-size: 164u; }
.foc .foc-results.ascent .tables { top: 367u; grid-template-columns: minmax(0,38fr) minmax(0,27fr) minmax(0,35fr); gap: 68u; }
.foc-results.ascent .foc-trow { height: 34u; }
.foc-results.ascent .foc-trow .d, .foc-results.ascent .foc-trow .t { width: 139u; font-size: 30u; }
.foc-results.ascent .foc-trow .k { letter-spacing: .06em; }
.foc-results.ascent .small { line-height: 1.45; }
.foc-results.ascent .foc-actions { --i: 0 !important; }
.foc.compact .foc-results.ascent .bigtime .t { font-size: 98u; }
.foc.compact .foc-results.ascent .tables { top: 246u; gap: 34u; }
.foc.compact .foc-results.ascent .tables .foc-trow { height: 28u; gap: 9u; }
.foc.compact .foc-results.ascent .tables .foc-trow .d, .foc.compact .foc-results.ascent .tables .foc-trow .t { width: 108u; font-size: 23u; }
/* On a wide phone there are only 620 units from top to bottom. Put the flags beside the time. */
@media (min-aspect-ratio: 11/6) {
  .foc.compact .foc-results.ascent .top { right: 0; display: grid; grid-template-columns: 1fr auto auto; align-items: center; }
  .foc.compact .foc-results.ascent .top .sig { grid-column: 1 / -1; }
  .foc.compact .foc-results.ascent .tables { top: 186u; }
  .foc.compact .foc-results.ascent .tables .foc-trow { height: 24u; }
}

/* ---------- replay bar */
.foc-replay .barbox { position: absolute; left: 0; right: 0; bottom: 0; height: 150u; }
.foc-replay .line { position: absolute; left: 0; right: 0; top: 0; height: 30u; pointer-events: auto; cursor: pointer; }
.foc-replay .line::before { content: ''; position: absolute; left: 0; right: 0; top: 14u; height: var(--hairline); background: var(--hair); }
.foc-replay .line i { position: absolute; left: 0; top: 12u; height: 5u; width: 100%; background: var(--sig); transform-origin: left; transform: scaleX(0); }
.foc-replay .line b { position: absolute; left: -7u; top: 7u; width: 14u; height: 14u; background: var(--ink); border-radius: 50%; }
.foc-replay .info { position: absolute; left: 0; top: 46u; display: flex; align-items: baseline; gap: 34u; }
.foc-replay .info .t { font: 600 60u/1 'FOC Cond', sans-serif; }
.foc-replay .info .t small { font-size: 32u; color: var(--dim); font-weight: 500; }
.foc-replay .tag { position: absolute; left: 0; top: 0; display: flex; align-items: center; gap: 14u; }
.foc-replay .tag i { width: 16u; height: 16u; border-radius: 50%; background: var(--bad); }
.foc-replay .foc-prompts { bottom: 4u; }

/* ---------- photo mode */
.foc-photo .col { position: absolute; right: 0; top: 96u; width: 620u; }
.foc-photo .frame { position: absolute; inset: 0; pointer-events: none; }
.foc-photo .frame i { position: absolute; background: rgba(243,240,232,.3); }
.foc-photo .frame i:nth-child(1), .foc-photo .frame i:nth-child(2) { top: 0; bottom: 0; width: 1px; }
.foc-photo .frame i:nth-child(1) { left: 33.333%; } .foc-photo .frame i:nth-child(2) { left: 66.666%; }
.foc-photo .frame i:nth-child(3), .foc-photo .frame i:nth-child(4) { left: 0; right: 0; height: 1px; }
.foc-photo .frame i:nth-child(3) { top: 33.333%; } .foc-photo .frame i:nth-child(4) { top: 66.666%; }
.foc-photo.clean > * { opacity: 0; }
.foc-photo > * { transition: opacity .25s ease; }
.foc-photo .foc-row .v .txt { min-width: 220u; }
.foc.compact .foc-photo .col { top: 58u; width: 500u; }
.foc.compact .foc-replay .barbox { height: 124u; }
.foc.compact .foc-replay .info { top: 36u; gap: 24u; }
.foc.compact .foc-replay .info .t { font-size: 46u; }
`;

// ------------------------------------------------------------------------------------------------ loading

const STRIP_TIPS = [
  'Keep the gas down and change gear when the light turns green.',
  'For a quicker start, hold the gas and the brake. Let go of the brake on green.',
  'Press just as the light turns green, and the next gear is in twice as fast.',
  'Whoever has the slower machine gets a head start.',
];
const TIPS = [
  'The more the arrow bends, the slower the corner.',
  'Green signs: keep your foot down. Red signs: brake hard.',
  'Slow in, fast out. Do your braking in a straight line, before the corner.',
  'Six is a fast corner. One is a slow one. A hairpin is slower still.',
  'Over a crest the car goes light. Keep the steering straight until it lands.',
  'Stuck in the trees? Reset, and the car is put back on the road.',
  'Puddles tug at the steering. Hold the wheel firmly through them.',
  'Lift off the throttle to tuck the nose into a corner.',
  'A quick pull on the handbrake swings the tail round a hairpin.',
  'Every stage has three medal times. A clean run is nearly always a quick one.',
];

export class LoadingScreen implements Screen {
  readonly el: HTMLElement;
  private placeEl = h('div', 'foc-label sig');
  private name = h('div', 'foc-h1');
  private facts = h('div', 'foc-label facts');
  private tip = h('p', '');
  private label = h('span', 'foc-label');
  private pct = h('span', 'foc-label foc-num');
  private fill = h('i');
  private map = new RouteMap(900);
  private shots = new Shots();
  private tipIdx = 0;
  private tipWord = h('div', 'foc-label');
  private hasMap = false;
  private done = 0;
  private serial = 0;
  private prompts: Prompts;
  /** all is ready here and only somebody else is not: who does not want to wait may go */
  private free = false;
  constructor(private ctx: Ctx) {
    this.prompts = new Prompts(ctx);
    try { this.tipIdx = Number(localStorage.getItem('foc.ui.tip')) || 0; } catch { /* fine */ }
    this.el = h('div', 'foc-screen foc-loading', ...this.shots.els, h('div', 'foc-shade wide'),
      h('div', 'foc-safe', emblem(),
        h('div', 'what', this.placeEl, this.name, this.facts),
        h('div', 'tip', this.tipWord, this.tip),
        this.map.el,
        h('div', 'bar', h('div', 'row', this.label, this.pct), h('div', 'track', this.fill)), this.prompts.el));
  }
  refresh(): void { this.prompts.set(this.free ? [{ nav: 'back', label: 'Back' }] : []); }
  begin(spec: StageSpec, against?: string, heat = false): void {
    const hill = spec.hill && hillById(spec.id);
    const strip = isStrip(spec); this.map.el.hidden = !!hill || !!spec.arena || !!spec.practice || strip; this.tipWord.textContent = hill ? 'Pick a line' : 'Co-driver says';
    if (spec.arena) {
      this.placeEl.textContent = 'The shed'; this.name.textContent = spec.name; this.facts.textContent = spec.arena === 'points' ? 'For points' : spec.arena === 'survive' ? 'Dodge' : 'Just drive';
      this.tip.textContent = spec.arena === 'points' ? 'Knock one over. Go for a jump while the rest fall.' : spec.arena === 'survive' ? 'Watch the wheels.' : 'Try the horn.'; this.map.clear(); this.hasMap = true; this.serial++; this.shots.show(null);
      this.progress(0, 'Raking the sand'); return;
    }
    if (strip) {
      this.serial++; this.hasMap = true;
      this.placeEl.textContent = 'Drag race'; this.name.textContent = wordFor(spec, this.ctx.settings().units === 'mph');
      const e = this.ctx.host.privateer.driving && this.ctx.host.privateer.book.event; this.facts.textContent = [e && RACES[e.times.length], against && `You against ${against}`].filter(Boolean).join('  \u00b7  ');
      this.tipWord.textContent = 'How to be quick'; this.tip.textContent = STRIP_TIPS[this.tipIdx++ % STRIP_TIPS.length]!;
      this.shots.show(spec.id); this.progress(0, 'Warming up the tyres'); return;
    }
    if (spec.practice) {
      this.serial++; this.hasMap = true;
      this.placeEl.textContent = 'Test track'; this.name.textContent = spec.name;
      this.facts.textContent = 'Tarmac  ·  Gravel  ·  Snow';
      this.tipWord.textContent = 'Free practice'; this.tip.textContent = 'Take as long as you like. Nothing to pay.';
      this.shots.show(spec.id); this.progress(0, 'Putting up the flags'); return;
    }
    if (hill) {
      this.serial++; this.hasMap = true;
      this.placeEl.textContent = 'Hill climb'; this.name.textContent = hill.name;
      this.facts.textContent = hill.going + '  ·  ' + hillTarget(hill.rise, this.ctx.settings().units === 'mph');
      this.tip.textContent = hill.hint; this.shots.show(spec.id); this.progress(0, 'Putting up the flags'); return;
    }
    const raid = standing(this.ctx.host.privateer);
    this.placeEl.textContent = heat ? QUALIFYING : raid ? `${whereabouts(spec)} · ${raid}` : whereabouts(spec);
    this.name.textContent = spec.name;
    this.facts.textContent = [distance(spec.length, this.ctx.settings().units), LOOK_NAME[spec.look], against && `You against ${against}`].filter(Boolean).join('  \u00b7  ');
    const club = this.ctx.host.privateer?.driving, exam = club && this.ctx.host.privateer.book.event;
    const lesson = spec.place === 'nose' ? 'The dam is the quickest bit. Brake before the rock at the far end.' : exam && exam.kind === 'test' && exam.id === 'i3' ? EXAM.i3[1] : lessonOf(spec, heat);
    const car = this.ctx.settings().car, other = this.ctx.host.party?.view().others[0]?.car;
    this.tip.textContent = raid ? 'Take care of the car. It has to get you home as well.' : inShed(car) ? `Try the horn.  ·  ${trickWord(this.ctx, car)}` : lesson ?? TIPS[(club ? this.ctx.host.privateer.book.week : this.tipIdx) % TIPS.length];
    if (!inShed(car) && !(other && inShed(other)) && !lesson && !club) { this.tipIdx++; try { localStorage.setItem('foc.ui.tip', String(this.tipIdx % TIPS.length)); } catch { /* fine */ } }
    this.map.clear(); this.hasMap = false;
    this.shots.show(shotOf(this.ctx.host.stages, spec));
    this.progress(0, 'Unfolding the map');
    const mine = ++this.serial;
    this.ctx.host.preview(spec).then(p => { if (mine === this.serial) this.setPreview(p); }, () => { /* no map */ });
  }
  setPreview(p: StagePreview): void {
    if (this.hasMap) return;
    this.hasMap = true;
    this.map.draw(p, false, true);
    // one frame later, so that the line starts from nothing and draws up to where the work has got to
    requestAnimationFrame(() => this.map.setProgress(Math.max(0.04, this.done)));
  }
  progress(done: number, label: string, free = false): void {
    if (free !== this.free) { this.free = free; this.refresh(); }
    this.done = done < 0 ? 0 : done > 1 ? 1 : done;
    this.fill.style.transform = `scaleX(${this.done.toFixed(3)})`;
    this.label.textContent = label;
    this.pct.textContent = Math.round(this.done * 100) + '%';
    if (this.hasMap) this.map.setProgress(this.done);
  }
  says(): string[] { return [this.tip.textContent!]; }
  nav(input: NavInput): void { if (this.free && input === 'back') { this.ctx.host.sound('back'); this.ctx.host.quit(); } }
}

// ------------------------------------------------------------------------------------------------ results

export class ResultsScreen implements Screen {
  private setup: SetupKey;
  readonly el: HTMLElement;
  private safe = h('div', 'foc-safe');
  private prompts: Prompts;
  private bar: ActionBar;
  private purse: PurseTag;
  private earned: Payout;
  private paid = false;
  private since = 0;
  data: ResultsData | null = null;
  /** the medal of the road, as it is shown */ private road: Shown | null = null;
  private bits: HTMLElement | null = null;
  constructor(private ctx: Ctx, private on: { next: (spec: StageSpec) => void; /** from the heat to the final */ final: () => void; /** the next road of a championship, or its trophy */ season: (q: Series) => void; /** the next stage of Dust Run, or its page */ journey: (to: 'next' | 'page') => void; replay: () => void; retry: () => void; quit: () => void }) {
    this.setup = new SetupKey(ctx); this.prompts = new Prompts(ctx); this.bar = new ActionBar(ctx); this.purse = new PurseTag(ctx); this.earned = new Payout(ctx, this.purse);
    this.bar.el.style.setProperty('--i', '10');
    this.el = h('div', 'foc-screen foc-results', h('div', 'foc-shade full'), this.safe);
  }
  show(d: ResultsData): void {
    this.data = d;
    const units = this.ctx.settings().units;
    clear(this.safe); toggle(this.el, 'for-fun', !!d.shed); toggle(this.el, 'journey', !!d.dust); toggle(this.el, 'ascent', !!d.ascent);
    if (d.ring || d.dodge) {
      this.road = null; this.earned.clear();
      const again = d.dodge?.won && d.dodge.count < BULLS.length ? (d.dodge.count + 1) + ' trucks' : 'Again';
      this.bar.set([{ label: again, act: this.on.retry }, { label: d.dodge ? 'Change car' : 'Change truck', act: () => this.ctx.host.quit('shed') }, { label: 'Menu', act: this.on.quit }]);
      this.safe.append(pageHead(d.spec.name), d.dodge ? dodgeResult(d) : ringResult(d), this.bar.el, this.prompts.el); this.refresh(); return;
    }
    if (d.shed) {
      this.road = null;
      const { host } = this.ctx, heat = d.standing?.heat;
      this.bar.set([...(heat ? [{ label: 'To the final', act: this.on.final }] : []), { label: 'Again', act: this.on.retry },
        { label: d.standing ? 'Another circuit' : d.spec.place === 'nose' ? 'Hill climb' : 'Another road', act: () => host.quit(d.standing ? 'tracks' : d.spec.place === 'nose' ? 'hills' : d.spec.id.startsWith('random-') ? 'random' : 'stages') },
        { label: 'Another machine', act: () => { host.quit('ready'); this.ctx.open('shed', true); } },
        { label: 'Watch the replay', act: this.on.replay }, { label: 'Menu', act: () => host.quit('menu') }]);
      this.safe.append(pageHead('The shed / Just for fun'), shedResult(d, this.ctx.settings().coDriver), this.bar.el, this.prompts.el); this.refresh(); return;
    }
    /** the medal in words, and how far it is to the next one; `what`: what it is for, when there are two */
    const inWords = (medal: Shown | null, times: ResultsData['medals'], what?: string) => {
      const el = h('div', 'medalword', what ? h('small', 'what', what) : null, medalWord(medal)), next = medal === 'gold' || medal === 'platinum' ? null : medal === 'silver' ? 'gold' : medal === 'bronze' ? 'silver' : 'bronze';
      if (next && times[next] > 0) el.appendChild(h('small', '', `${delta(d.time - times[next]).replace('+', '')} s from ${next}`)); return el;
    }, { car, platinum } = d, road = platinum && d.time <= platinum.time ? 'platinum' : d.medal; this.road = road;
    const top = h('div', d.dust?.trucks ? 'top trucks' : 'top',
      h('div', 'foc-label sig rise', `${d.standing ? `${d.cup === 'rxwc' ? 'RXWC' : 'Rallycross'}  \u00b7  ${d.standing.heat ? QUALIFYING : 'Final'}` : d.dust ? `Dust Run  \u00b7  Stage ${d.dust.stage} of 8` : d.rwc ? `RWC  \u00b7  Road ${d.rwc.road} of ${d.rwc.of}` : whereabouts(d.spec)}  \u00b7  ${d.spec.name}${d.ascent ? '  ·  ' + CAR_SPEC[d.ascent.car].name : d.spec.back ? '  ·  The other way' : ''}`),
      car ? h('div', 'bigtime both rise', h('div', 't', stageTime(d.time)), medalDisc(road, undefined, 'road'), inWords(road, d.medals, 'Road'), medalDisc(car.medal, undefined, d.bike ? 'bike' : 'car'), inWords(car.medal, car.medals, d.bike ? 'Bike' : 'Car'))
        : d.standing ? h('div', 'bigtime rise', h('div', 't', placeWord(d.standing.place)), d.standing.heat ? null : medalDisc(d.medal), h('div', 'medalword', d.standing.heat ? 'That is your place on the grid' : medalWord(d.medal)))
        : h('div', 'bigtime rise', h('div', 't', stageTime(d.time)), medalDisc(road), inWords(road, d.medals)),
      d.record ? h('div', 'record best rise', d.previousBest === null ? 'First time on the board' : `New best time  \u00b7  ${delta(d.time - d.previousBest)}`) : null);
    if (d.standing) { const { place, table } = d.standing; top.appendChild(h('div', 'record rise' + (place === 1 ? '' : ' lost'), place === 1 ? d.standing.heat ? 'Quickest of all!' : 'You won!' : `${placeWord(place)} of ${table.length}  \u00b7  ${(d.time - table[0]!.time).toFixed(1)} s behind ${table[0]!.name}`)); }
    if (d.ascent) {
      const rank = d.ascent.board.findIndex(row => row.who < 0) + 1;
      top.appendChild(h('div', 'record rise' + (rank === 1 ? '' : ' lost'), rank === 1 ? 'Quickest up!' : placeWord(rank) + ' of eight'));
    }
    if (d.rival) { const { name, won, by } = d.rival; top.appendChild(h('div', 'record rise' + (won ? '' : ' lost'), won ? `You beat ${name}!  \u00b7  ${by.toFixed(1)} s` : `${name} was ${by.toFixed(1)} s quicker`)); if (won && name === rivalry.who.name) rivalry.next(); }
    if (d.rxwc) top.appendChild(h('div', 'record rise' + (d.rxwc.gold ? '' : ' lost'), rxwcLine(d.rxwc)));
    if (d.dust) { const { dust } = d; top.appendChild(h('div', 'record rise' + (dust.place < 4 ? '' : ' lost'), dustLine(dust))); if (dust.mishap && !dust.over && !dust.trucks) top.appendChild(h('div', 'record rise lost', dust.mishap)); if (dust.trucks) top.appendChild(h('div', 'record rise', trucksLine(this.ctx.host))); }
    if (d.rwc) top.appendChild(h('div', 'record rise' + (d.rwc.gold ? '' : ' lost'), rwcLine(d.rwc)));
    if (platinum?.first) top.appendChild(h('div', 'record rise', 'A secret medal: platinum!'));
    if (car?.golden) top.appendChild(h('div', 'record rise', 'Gold on every road! A golden sticker'));
    top.children[1]?.setAttribute('style', '--i:2'); top.children[2]?.setAttribute('style', '--i:5'); top.children[3]?.setAttribute('style', '--i:6');

    const splits = h('div', 'rise'); splits.style.setProperty('--i', '6');
    const against = d.against === 'none' ? '' : d.against === 'best' ? 'Against your best' : 'Against ' + d.against;
    splits.appendChild(h('div', 'hd', h('span', 'foc-label', d.standing ? d.standing.heat ? 'Your lap' : 'Laps' : 'Splits'), h('span', 'foc-label', against)));
    splits.firstElementChild!.setAttribute('style', 'justify-content: space-between');
    d.splits.forEach((sp, i) => {
      const last = i === d.splits.length - 1;
      const has = sp.delta === sp.delta && d.against !== 'none';
      splits.appendChild(h('div', 'foc-trow', h('span', 'k', last ? 'Finish' : d.ascent ? NOSE_PARTS[i + 1]![1] : (d.standing ? 'Lap ' : 'Split ') + (i + 1)), h('span', 't', stageTime(sp.time)),
        h('span', 'd ' + (has ? (sp.delta < 0 ? 'good' : 'bad') : ''), has ? delta(sp.delta) : '')));
    });
    if (d.penalty > 0) splits.appendChild(h('div', 'foc-trow', h('span', 'k', 'Penalties'), h('span', 't', ''), h('span', 'd bad', '+' + d.penalty.toFixed(0) + ' s')));
    if (d.bike) splits.append(...bikeRows(d.bike));
    if (d.rose) splits.append(roseLine(d.rose));

    const board = h('div', 'rise');
    if (d.ascent) {
      board.appendChild(h('div', 'hd', h('span', 'foc-label', 'Up the mountain')));
      for (const [i, row] of d.ascent.board.entries()) board.appendChild(h('div', 'foc-trow' + (row.who < 0 ? ' me' : ''), h('span', 'k', placeWord(i + 1) + '  ' + row.name), h('span', 't', stageTime(row.time))));
    }
    const targets = h('div', 'rise'), { standing } = d; targets.style.setProperty('--i', '8');
    targets.appendChild(h('div', 'hd', h('span', 'foc-label', standing ? standing.heat ? 'The grid' : 'The race' : d.dust ? 'Dust Run' : 'Times to beat')));
    if (d.dust) targets.append(...dustTable(d.dust));
    if (standing) for (const [i, r] of standing.table.entries()) targets.appendChild(h('div', 'foc-trow' + (r.you ? ' me' : ''), i < 3 && !standing.heat ? medalDisc((['gold', 'silver', 'bronze'] as const)[i]!) as unknown as Node : null, h('span', 'k', `${placeWord(i + 1)}  ${r.name}`), h('span', 't', stageTime(r.time))));
    const rows: { k: string; t: number; medal: Shown | null; me?: boolean }[] = [
      { k: 'Platinum', t: platinum?.time ?? 0, medal: 'platinum' },
      { k: 'Gold', t: d.medals.gold, medal: 'gold' }, { k: 'Silver', t: d.medals.silver, medal: 'silver' }, { k: 'Bronze', t: d.medals.bronze, medal: 'bronze' },
    ];
    rows.push({ k: 'This run', t: d.time, medal: null, me: true });
    if (d.previousBest !== null) rows.push({ k: 'Your best before', t: d.previousBest, medal: null });
    if (d.bike?.before && d.bike.before !== d.previousBest) rows.push({ k: `${CAR_SPEC[d.bike.car].name} before`, t: d.bike.before, medal: null });
    rows.sort((a, b) => a.t - b.t);
    for (const r of standing || d.dust ? [] : rows) {
      if (!(r.t > 0)) continue;
      targets.appendChild(h('div', 'foc-trow' + (r.me ? ' me' : ''), r.medal ? medalDisc(r.medal) as unknown as Node : null, h('span', 'k', r.k), h('span', 't', stageTime(r.t))));
    }
    const small: string[] = [];
    if (d.topSpeed > 0) small.push(`Top speed ${speedValue(d.topSpeed, units)} ${units === 'mph' ? 'mph' : 'km/h'}`);
    if (d.longestJump > 0) small.push(`Longest jump ${units === 'mph' ? Math.round(d.longestJump * 3.28084) + ' ft' : d.longestJump.toFixed(0) + ' m'}`);
    if (small.length) targets.appendChild(h('div', 'foc-label small', small.join('  \u00b7  ')));

    const opened = d.opened, away = opened ? [{ label: 'The other way', act: () => this.on.next(opened) }] : [];
    toggle(this.el, 'opened', !!opened);
    const prize = d.reward?.cups.some(c => c.car), next = d.next, actions = [{ label: 'Try again', act: this.on.retry }, { label: 'Watch the replay', act: this.on.replay }, { label: 'Menu', act: this.on.quit }];
    if (d.ascent) this.bar.set([{ label: 'Again', act: this.on.retry }, { label: 'Watch the replay', act: this.on.replay },
      { label: 'Choose a machine', act: () => this.ctx.host.quit('ready') }, { label: 'Hill climb', act: () => this.ctx.host.quit('hills') }]);
    else if (d.standing) { const { heat } = d.standing; this.bar.set([...(heat ? [{ label: 'To the final', act: this.on.final }] : d.rxwc?.gold ? [{ label: d.rxwc.next ? 'Next circuit' : 'Your trophy!', act: () => this.on.season('rxwc') }] : prize ? [{ label: 'Your prize!', act: this.on.quit }] : []), ...(!d.cup ? away : []), { label: heat ? 'Qualify again' : 'Final again', act: this.on.retry }, ...(d.cup ? away : []), { label: 'Watch the replay', act: this.on.replay }, { label: d.cup === 'rxwc' ? 'RXWC' : 'Circuits', act: this.on.quit }]); }
    else if (d.dust) { const { next, over } = d.dust, page = () => this.on.journey('page'); /* a prize waits at the menu's door: here the row is full */ this.bar.set([next ? { label: 'Next stage', act: () => this.on.journey('next') } : { label: over ? 'Your trophy!' : 'The end', act: page }, ...away, ...actions.slice(0, 2), ...(next ? [{ label: 'Dust Run', act: page }] : [])]); }
    else if (d.rwc) { actions[2] = { label: 'RWC', act: this.on.quit }; actions.splice(1, 0, ...away); if (d.rwc.gold) actions.unshift({ label: d.rwc.next ? 'Next road' : 'Your trophy!', act: () => this.on.season('rwc') }); this.bar.set(actions); }
    else {
      const again = d.rival ? !d.rival.won : next && !d.medal;
      actions.splice(again ? 1 : 0, 0, ...away);
      if (next) actions.unshift({ label: 'Next stage', act: () => this.on.next(next) });
      if (prize) actions.unshift({ label: 'Your prize!', act: this.on.quit }); // it waits at the menu's door
      this.bar.set(actions, !prize && again ? actions.findIndex(a => a.act === this.on.retry) : 0);
    }

    this.bits?.remove(); this.bits = platinum?.first ? this.el.appendChild(confetti(70)) : null;
    this.safe.append(pageHead(d.ascent ? 'At the top!' : opened ? 'The other way is open!' : d.standing?.heat ? 'Qualifying complete' : d.dust ? d.dust.over === null ? 'Stage complete' : 'You are there!' : d.rival?.won || d.standing?.place === 1 ? 'You won the race!' : d.standing ? 'Final complete' : 'Stage complete', h('div','foc-fit-tools', this.setup.el, this.purse.el)), top, this.earned.el, h('div', 'tables', splits, d.ascent ? targets : h('div', ''), d.ascent ? board : targets), this.bar.el, this.prompts.el);
    this.refresh(); this.earned.clear(); this.earned.el.classList.toggle('two', !!car); this.paid = false;
  }
  refresh(): void { this.setup.refresh(); this.prompts.set([{ nav: 'ok', label: 'Choose' }, { nav: 'left', label: 'Move' }]); }
  enter(): void {
    const d = this.data;
    this.since = performance.now();
    if (!d) return;
    this.ctx.host.sound(d.record || d.car?.golden || d.platinum?.first ? 'record' : d.medal || d.car?.medal ? 'medal' : 'finish');
    if (d.reward && !this.paid) { this.paid = true; this.earned.pay(d.reward); }
  }
  leave(): void { this.earned.clear(); }
  says(): string[] {
    const medal = this.road, rival = this.data?.rival, words = pointed(this.el);
    if (this.data?.dodge) return [this.data.dodge.won ? 'Made it!' : 'Squashed!', ...words];
    if (this.data?.spec.place === 'nose') {
      if (words[0] === 'Choose a machine' || words[0] === 'Another machine') words[0] = 'Garage';
      if (words[0] === 'Hill climb') words[0] = 'Back';
    }
    return [...(rival ? [rival.won ? `You beat ${rival.name}!` : `${rival.name} was quicker`] : []), ...(medal ? [medalWord(medal)] : rival ? [] : ['Well done!']), ...words];
  }
  nav(input: NavInput): void {
    if (this.data?.ring || this.data?.dodge) { if (input === 'back') this.ctx.host.quit('shed'); else this.bar.nav(input === 'start' ? 'ok' : input); return; }
    if (this.data?.spec.place !== 'nose' && performance.now() - this.since < 1100) return; // the fingers are still driving
    if (input === 'tabL' && this.data && !this.data.shed) this.setup.open(this.data.spec); else if (this.data?.shed && input === 'back') this.on.quit(); else this.bar.nav(input);
  }
}

// ------------------------------------------------------------------------------------------------ replay bar

const SPEEDS = [0.25, 0.5, 1, 2, 4];

export class ReplayScreen implements Screen {
  readonly el: HTMLElement;
  private prompts: Prompts;
  private fill = h('i');
  private knob = h('b');
  private line = h('div', 'line');
  private tNow = document.createTextNode('0:00');
  private tAll = document.createTextNode(' / 0:00');
  private speed = document.createTextNode('');
  private cam = document.createTextNode('');
  private state = document.createTextNode('Replay');
  private lSec = -1; private lDur = -1; private lFrac = -1; private lSpeed = -1; private lCam = ''; private lPlay: boolean | null = null;
  private lineW = 1; private curSpeed = 1; private duration = 1;
  constructor(private ctx: Ctx, private exit: () => void) {
    this.prompts = new Prompts(ctx, 'right');
    this.line.appendChild(this.fill); this.line.appendChild(this.knob);
    const t = h('div', 't foc-num'); t.appendChild(this.tNow);
    const small = h('small', ''); small.appendChild(this.tAll); t.appendChild(small);
    const sp = h('div', 'foc-label'); sp.appendChild(this.speed);
    const cam = h('div', 'foc-label'); cam.appendChild(this.cam);
    const tag = h('div', 'tag foc-label', h('i')); tag.appendChild(this.state);
    this.el = h('div', 'foc-screen foc-replay pass', h('div', 'foc-shade foot'),
      h('div', 'foc-safe', tag, h('div', 'barbox', this.line, h('div', 'info', t, sp, cam), this.prompts.el)));
    this.line.addEventListener('pointerdown', e => {
      const r = this.line.getBoundingClientRect();
      ctx.host.replay({ type: 'seek', time: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * this.duration });
    });
    this.refresh();
  }
  refresh(): void {
    this.prompts.set([{ nav: 'ok', label: 'Play / pause' }, { nav: 'left', label: 'Speed' }, { nav: 'left', label: 'Slower', only: 'pointer' }, { nav: 'right', label: 'Faster', only: 'pointer' },
      { nav: 'tabR', label: 'Camera' }, { nav: 'back', label: 'Done' }]);
  }
  enter(): void { this.lineW = this.line.getBoundingClientRect().width || 1; this.lFrac = -1; }
  frame(f: ReplayFrame): void {
    this.curSpeed = f.speed; this.duration = f.duration;
    const sec = Math.floor(f.time);
    if (sec !== this.lSec) { this.lSec = sec; this.tNow.data = stageTimeWhole(sec); }
    const dur = Math.floor(f.duration);
    if (dur !== this.lDur) { this.lDur = dur; this.tAll.data = ' / ' + stageTimeWhole(dur); }
    const fq = f.duration > 0 ? Math.round(Math.min(1, Math.max(0, f.time / f.duration)) * 1000) : 0;
    if (fq !== this.lFrac) {
      this.lFrac = fq;
      this.fill.style.transform = 'scaleX(' + fq / 1000 + ')';
      this.knob.style.transform = 'translateX(' + (fq / 1000 * this.lineW).toFixed(1) + 'px)';
    }
    if (f.speed !== this.lSpeed) { this.lSpeed = f.speed; this.speed.data = f.speed === 1 ? 'Full speed' : f.speed < 1 ? 'Slow motion \u00d7' + f.speed : 'Fast \u00d7' + f.speed; }
    if (f.cameraName !== this.lCam) { this.lCam = f.cameraName; this.cam.data = 'Camera \u00b7 ' + f.cameraName; }
    if (f.playing !== this.lPlay) { this.lPlay = f.playing; this.state.data = f.playing ? 'Replay' : 'Replay \u00b7 paused'; }
  }
  nav(input: NavInput): void {
    const host = this.ctx.host;
    switch (input) {
      case 'ok': case 'start': host.replay({ type: 'toggle' }); break;
      case 'left': case 'right': {
        const i = SPEEDS.indexOf(this.curSpeed), k = Math.min(SPEEDS.length - 1, Math.max(0, (i < 0 ? 2 : i) + (input === 'left' ? -1 : 1)));
        host.replay({ type: 'speed', value: SPEEDS[k] }); break;
      }
      case 'up': host.replay({ type: 'step', seconds: 10 }); break;
      case 'down': host.replay({ type: 'step', seconds: -10 }); break;
      case 'tabL': host.replay({ type: 'camera', step: -1 }); break;
      case 'tabR': host.replay({ type: 'camera', step: 1 }); break;
      case 'back': host.sound('back'); host.replay({ type: 'exit' }); this.exit(); break;
    }
  }
}

// ------------------------------------------------------------------------------------------------ photo mode

const FOCALS = [14, 18, 24, 28, 35, 50, 70, 85, 105, 135, 200];
const APERTURES = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16];
const FILTER_NAME: Record<PhotoFilter, string> = { none: 'Natural', slide: 'Slide film', evening: 'Warm evening', cold: 'Cold morning', mono: 'Black and white', faded: 'Faded print' };

export class PhotoScreen implements Screen {
  readonly el: HTMLElement;
  private form: Form;
  private prompts: Prompts;
  readonly params: PhotoParams = { focal: 50, aperture: 4, exposure: 0, filter: 'none', clean: false };
  constructor(private ctx: Ctx) {
    const p = this.params, push = () => ctx.host.photo({ ...p });
    const rows: FormRow[] = [
      { label: 'Lens', help: 'Short lenses see wide. Long lenses bring the car close and squash the distance.', value: () => p.focal + ' mm', step: d => { p.focal = stepIn(FOCALS, p.focal, d); push(); } },
      { label: 'Aperture', help: 'A small number blurs the background.', value: () => 'f/' + p.aperture, step: d => { p.aperture = stepIn(APERTURES, p.aperture, d); push(); } },
      { label: 'Brightness', value: () => (p.exposure > 0 ? '+' : p.exposure < 0 ? '\u2212' : '') + Math.abs(p.exposure).toFixed(1), meter: () => (p.exposure + 2) / 4,
        step: d => { p.exposure = Math.min(2, Math.max(-2, Math.round((p.exposure + d * 0.25) * 4) / 4)); push(); } },
      { label: 'Film', value: () => FILTER_NAME[p.filter], step: d => { p.filter = cycle(PHOTO_FILTERS, p.filter, d); push(); } },
    ];
    this.form = new Form(ctx, rows);
    this.prompts = new Prompts(ctx);
    this.el = h('div', 'foc-screen foc-photo',
      h('div', 'frame', h('i'), h('i'), h('i'), h('i')),
      h('div', 'foc-safe', pageHead('Photo mode'), h('div', 'col foc-plate-d', this.form.el), this.prompts.el));
    this.el.addEventListener('click', e => { if (p.clean && e.target === this.el) this.setClean(false); });
    this.refresh();
  }
  private shoot(): void {
    // the picture must not have the interface in it: hide, shoot on the next frame, come back
    const was = this.params.clean;
    this.setClean(true);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      this.ctx.host.sound('shutter');
      this.ctx.host.photoShoot();
      this.setClean(was);
    }));
  }
  private setClean(on: boolean): void {
    this.params.clean = on;
    toggle(this.el, 'clean', on);
    this.ctx.host.photo({ ...this.params });
  }
  refresh(): void {
    this.prompts.set([{ nav: 'ok', label: 'Take the picture' }, { nav: 'left', label: 'Change' }, { nav: 'tabR', label: 'Hide all this' }, { nav: 'back', label: 'Back' }]);
  }
  enter(): void { this.params.clean = false; toggle(this.el, 'clean', false); this.form.focus(0, false); this.ctx.host.photo({ ...this.params }); }
  nav(input: NavInput): void {
    if (this.params.clean) { this.setClean(false); return; }
    if (input === 'start' || input === 'ok') { this.shoot(); return; }
    if (input === 'tabL' || input === 'tabR') { this.setClean(true); return; }
    if (this.form.nav(input)) return;
    if (input === 'back') { this.ctx.host.sound('back'); this.ctx.back(); }
  }
}

function stepIn(list: number[], current: number, dir: -1 | 1): number {
  let i = 0;
  for (let k = 0; k < list.length; k++) if (Math.abs(list[k] - current) < Math.abs(list[i] - current)) i = k;
  return list[Math.min(list.length - 1, Math.max(0, i + dir))];
}

export { icon };
