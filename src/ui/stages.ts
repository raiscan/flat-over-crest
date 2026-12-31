/** Stage choice: the places, two stages each, and everything worth knowing about the chosen one. */

import { CAR_SPEC, DUST, FIRST, OPEN, Surface, type PlaceId, type StageSpec, type SurfaceId } from '../contracts.ts';
import type { NavInput, StagePreview, StartOptions } from './types.ts';
import { Prompts, cycle, keyGlyph, pageHead, type Ctx, type Screen } from './core.ts';
import { css } from './css.ts';
import { add, clear, h, toggle } from './dom.ts';
import { lookOf } from './portrait.ts';
import { HELP_LINE, HELP_NAME, LOOK_ICON, LOOK_NAME, PLACE_COUNTRY, PLACE_LINE, PLACE_NAME, PLACE_SURFACE, distance, helpStep, stageTime, surfaceName } from './format.ts';
import { icon, medalDisc, shownMedal, surfaceIcon, thumb, trophy, weatherIcon } from './glyphs.ts';
import { suits } from '../shared/fit.ts';
import { roadMedals, type Grade } from '../shared/prizes.ts';
import { dustTimes } from '../shared/dust.ts';
import { FOES, foeOf, type Foe } from '../shared/foes.ts';
import { everywhere, factsOf } from '../shared/places.ts';
import { forFun, inShed } from '../shared/shed.ts';
import { trickFace, trickWord } from './shed.ts';
import { thumbRow, thumbsFor } from './setup.ts';
import { Profile, RouteMap } from './route.ts';
import { fetchBytes } from '../shared/files.ts';

export const STAGES_CSS = css`
.foc-shot { position: absolute; inset: 0; background: #0a0d0e center / cover no-repeat; opacity: 0; transition: opacity .45s ease; pointer-events: none; }
.foc-shot.on { opacity: 1; }
.foc-stages .foc-shade.wide { background: linear-gradient(90deg, rgba(5,7,8,.84) 0%, rgba(5,7,8,.58) 28%, rgba(5,7,8,.26) 56%, rgba(5,7,8,.34) 78%, rgba(5,7,8,.56) 100%), linear-gradient(0deg, rgba(5,7,8,.70) 0%, rgba(5,7,8,.12) 34%, rgba(5,7,8,0) 60%, rgba(5,7,8,.42) 100%); }
.foc-stages .places { position: absolute; left: 0; top: 150u; width: 588u; }
.foc-place { display: block; width: 100%; height: 118u; padding-left: 40u; position: relative; pointer-events: auto; }
.foc-place .idx { position: absolute; left: 40u; top: 14u; font: 500 20u/1 'FOC Cond', sans-serif; letter-spacing: .17em; text-transform: uppercase; color: var(--dim); transition: color .2s; }
.foc-place .name { position: absolute; left: 40u; top: 40u; font: 600 58u/1 'FOC Cond', sans-serif; letter-spacing: .018em; text-transform: uppercase; opacity: .5; transition: opacity .2s, transform .28s var(--ease); white-space: nowrap; }
.foc-place.is-focus .name { opacity: 1; transform: translateX(10u); }
.foc-place.is-focus .idx { color: var(--sig); }
.foc-place .got { position: absolute; right: 0; top: 44u; display: flex; align-items: center; gap: 8u; }
.foc-place .got .foc-medal { width: 28u; height: 28u; }
.foc-place .got .foc-cup { width: 52u; height: 52u; margin-left: 6u; }
.foc-stages .places .mark { height: 50u; }
.foc-place .got .new { font: 700 26u/1 'FOC Cond', sans-serif; letter-spacing: .05em; text-transform: uppercase; color: #14110a; background: var(--sig); padding: 6u 11u 7u; border-radius: 5u; }
/* more than five places: a small photograph for each, for those who cannot read yet; --tall is the height of a row, set below */
.foc-stages .places.pics { top: 126u; } .foc-stages .pics .foc-place { height: var(--tall); }
.foc-place .pic { position: absolute; left: 8u; top: 5u; bottom: 5u; width: calc(var(--tall)*1.2); border-radius: 6u; background: #15191c center / cover no-repeat; opacity: .55; transition: opacity .2s; }
.foc-place.is-focus .pic { opacity: 1; }
.foc-stages .pics .name { left: calc(var(--tall)*1.2 + 26u); top: calc(var(--tall)*.5 - 35u); font-size: 42u; transform: none; opacity: .62; } .foc-stages .pics .is-focus .name { opacity: 1; }
.foc-place:not(.is-focus):hover .name, .foc-stages .pics .foc-place:not(.is-focus):hover .name, .foc-place:not(.is-focus):hover .pic { opacity: .85; }
.foc-stages .pics .idx { left: calc(var(--tall)*1.2 + 27u); top: calc(var(--tall)*.5 + 15u); font-size: 18u; }
.foc-stages .pics .got { top: 0; height: 100%; } .foc-stages .pics .got .foc-cup { width: 46u; height: 46u; }
.foc-stages .pics.close .idx { display: none; } .foc-stages .pics.close .name { top: calc(var(--tall)*.5 - 21u); font-size: 42u; }
.foc-stages .panel { position: absolute; left: 640u; right: 0; top: 112u; bottom: 84u; }
.foc-stages .panel .foc-tabs { margin-bottom: 18u; gap: 40u; } .foc-stages .panel .foc-tabs.many { gap: 26u; } .foc-place .got.eight { gap: 3u; } .foc-place .got.eight .foc-medal { width: 22u; height: 22u; }
.foc-stages .panel .foc-tab { font-size: 30u; letter-spacing: .1em; display: flex; gap: 14u; align-items: baseline; }
.foc-stages .panel .foc-tab i { font-style: normal; font-size: 21u; color: var(--sig); letter-spacing: .14em; }
.foc-stages .panel > .name { font: 600 92u/.95 'FOC Cond', sans-serif; letter-spacing: .012em; text-transform: uppercase; white-space: nowrap; }
.foc-stages .line { color: var(--dim); font-size: 27u; margin-top: 10u; max-width: 760u; }
.foc-facts { display: flex; gap: 44u; margin-top: 26u; align-items: center; }
.foc-fact { display: flex; align-items: center; gap: 13u; font: 500 27u/1 'FOC Cond', sans-serif; letter-spacing: .12em; text-transform: uppercase; }
.foc-fact .foc-ico { width: 38u; height: 38u; color: var(--sig); }
.foc-stages .mine { position: absolute; right: 0; top: 0; width: 346u; height: 217u; pointer-events: auto; overflow: hidden; text-align: left; border: var(--hairline) solid var(--hair); transition: border-color .2s; z-index: 1; }
.foc-stages .mine:hover { border-color: var(--sig); }
.foc-stages .mine canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.foc-stages .mine .foc-label { position: absolute; left: 16u; top: 14u; }
.foc-stages .mine b { position: absolute; left: 16u; top: 36u; font: 600 44u/1 'FOC Cond', sans-serif; letter-spacing: .03em; text-transform: uppercase; }
.foc-stages .mine.gold b { color: var(--gold); }
.foc-stages .mine.plain { height: 96u; }
.foc-stages .them { display: none; position: absolute; right: 0; top: 157u; width: 346u; height: 84u; padding: 0 14u; flex-direction: column; justify-content: center; align-items: flex-start; gap: 7u; text-align: left; pointer-events: auto; z-index: 2; border-left: 12u solid; box-sizing: border-box; }
.foc-stages .them.on { display: flex; } .foc-stages .them b { font: 600 34u/1 'FOC Cond', sans-serif; letter-spacing: .03em; text-transform: uppercase; white-space: nowrap; color: #fff; text-shadow: 0 1u 5u rgba(0,0,0,.75); } .foc-stages .them .foc-label { color: #fff; text-shadow: 0 1u 5u rgba(0,0,0,.75); }
.foc-direction { position: absolute; pointer-events: auto; display: flex; align-items: center; gap: 22u; font: 600 36u/1 'FOC Cond', sans-serif; white-space: nowrap; background: rgba(8,10,11,.72); padding: 8u 16u; border-radius: 8u; }
.foc-direction span.dir { display: flex; gap: 10u; align-items: center; color: var(--dim); }
.foc-direction span.dir.on { color: var(--sig); }
.foc-direction .foc-ico, .foc-direction .foc-medal { width: 34u; height: 34u; }
.foc-direction:disabled { cursor: default; }
.foc-stages .foc-direction { top: 280u; left: 0; }
.foc.compact .foc-direction { font-size: 25u; gap: 12u; padding: 6u 9u; }
.foc.compact .foc-direction .foc-ico, .foc.compact .foc-direction .foc-medal { width: 24u; height: 24u; }
.foc.compact .foc-direction .foc-key { height: 26u; min-width: 26u; font-size: 20u; }
.foc.compact .foc-stages .foc-direction { top: 111u; }
.foc-stages .mapbox { position: absolute; left: 0; top: 348u; width: 600u; bottom: 150u; }
.foc-stages .times { position: absolute; left: 648u; right: 0; top: 262u; padding: 0 22u 2u; background: rgba(8,10,11,.66); } .foc-stages .times .foc-trow:last-child { border-bottom: 0; } .foc-stages .times .foc-trow { height: 45u; } .foc-stages .times .foc-trow.best { height: 72u; }
.foc-trow { display: flex; align-items: center; gap: 16u; height: 49u; border-bottom: var(--hairline) solid var(--faint); font: 500 28u/1 'FOC Cond', sans-serif; letter-spacing: .12em; text-transform: uppercase; }
.foc-trow .foc-medal { width: 26u; height: 26u; }
.foc-trow .k { flex: 1; color: var(--dim); white-space: nowrap; }
.foc-trow .t { font: 600 34u/1 'FOC Cond', sans-serif; letter-spacing: .03em; }
.foc-trow.best { height: 82u; border-bottom-color: var(--hair); }
.foc-trow.best .k { color: var(--sig); }
.foc-trow.best .t { font-size: 60u; }
.foc-trow.pick { pointer-events: auto; cursor: pointer; }
.foc-trow.pick .t { font-size: 28u; letter-spacing: .12em; }
.foc-trow.pick:hover .k { color: var(--ink); }
.foc-trow .t:has(.foc-got) { display: flex; align-items: center; gap: 6u; }
.foc-trow .foc-got { margin: 0; }
.foc-trow .foc-thumb { width: 36u; height: 36u; }
.foc-stages .prof { position: absolute; left: 0; right: 0; bottom: 0; height: 128u; }
.foc-stages .prof .foc-profile { position: absolute; left: 0; right: 0; top: 36u; bottom: 0; }
.foc-stages .prof .cap { display: flex; justify-content: space-between; }
.foc.compact .foc-stages .places, .foc.compact .foc-stages .places.pics { top: 64u; width: 440u; }
.foc.compact .foc-place { height: 78u; }
.foc.compact .foc-place .name { font-size: 42u; top: 30u; }
.foc.compact .foc-place .idx { top: 8u; font-size: 17u; }
.foc.compact .foc-place .got { top: 30u; } .foc.compact .foc-place .got .foc-medal { width: 20u; height: 20u; } .foc.compact .foc-place .got .foc-cup { width: 38u; height: 38u; }
.foc.compact .foc-stages .places .mark { height: 40u; }
.foc.compact .foc-place .got .new { font-size: 19u; padding: 4u 8u 5u; }
.foc.compact .foc-stages .pics .foc-place { height: var(--tall); } .foc.compact .foc-stages .pics .name { font-size: 30u; left: calc(var(--tall)*1.2 + 22u); top: calc(var(--tall)*.5 - 25u); } .foc.compact .foc-stages .pics .idx { font-size: 15u; left: calc(var(--tall)*1.2 + 23u); top: calc(var(--tall)*.5 + 10u); }
.foc.compact .foc-stages .pics .got { top: 0; } .foc.compact .foc-stages .pics .got .foc-cup { width: 34u; height: 34u; } .foc.compact .foc-stages .pics.close .name { font-size: 30u; top: calc(var(--tall)*.5 - 15u); }
.foc.compact .foc-stages .panel { left: 464u; top: 62u; bottom: 62u; }
.foc.compact .foc-stages .panel > .name { display: none; }
.foc.compact .foc-stages .line { display: none; }
.foc.compact .foc-facts { margin-top: 6u; gap: 34u; }
.foc.compact .foc-fact { font-size: 24u; }
.foc.compact .foc-fact .foc-ico { width: 30u; height: 30u; }
.foc.compact .foc-stages .mapbox { top: 162u; bottom: 0; width: 340u; }
.foc.compact .foc-stages .times { top: 118u; left: 364u; padding: 0 16u; } .foc.compact .foc-stages .times .foc-trow { height: 41u; } .foc.compact .foc-stages .times .foc-trow.best { height: 58u; }
.foc.compact .foc-stages .mine { width: auto; height: 60u; border: 0; overflow: visible; }
.foc.compact .foc-stages .mine canvas { display: none; }
.foc.compact .foc-stages .mine .foc-label, .foc.compact .foc-stages .mine b { position: static; display: inline-block; margin-left: 14u; }
.foc.compact .foc-stages .panel .foc-tabs { gap: 28u; } .foc.compact .foc-stages .panel .foc-tab:not(.on) i { display: none; } /* two long names and the car's name share one line */
.foc.compact .foc-stages .them { top: 4u; height: 44u; width: 200u; padding: 0 10u; border-left-width: 9u; } .foc.compact .foc-stages .them b { font-size: 26u; } .foc.compact .foc-stages .them .foc-label, .foc.compact .foc-stages .panel:has(.them.on) .mine, .foc.compact .foc-stages .panel:has(.them.on) .foc-tab i { display: none; } /* no room for all these names */
.foc.compact .foc-stages .mine b { font-size: 30u; } .foc.compact .foc-stages .mine .foc-label { display: none; }
.foc.compact .foc-trow { font-size: 24u; }
.foc.compact .foc-trow .t { font-size: 29u; }
.foc.compact .foc-trow.best .t { font-size: 46u; }
.foc.compact .foc-stages .prof { display: none; }
`;

function surfaceKind(id: SurfaceId): 'gravel' | 'tarmac' | 'snow' | 'dirt' {
  if (id === Surface.Tarmac || id === Surface.WetTarmac) return 'tarmac';
  if (id === Surface.Snow || id === Surface.DeepSnow || id === Surface.Ice) return 'snow';
  if (id === Surface.Dirt || id === Surface.Sand || id === Surface.Mud || id >= Surface.FirmSand) return 'dirt';
  return 'gravel';
}

/** how far, on what, in which weather */
export function roadFacts(spec: StageSpec, p: StagePreview | null, units: 'mph' | 'kmh'): HTMLElement[] {
  const surf = p?.surfaces[0] ?? PLACE_SURFACE[spec.place], fact = (ico: SVGSVGElement, text: string) => h('div', 'foc-fact', ico as unknown as Node, text);
  return [h('div', 'foc-fact', h('span', 'foc-num', distance(p?.length ?? spec.length, units))), fact(surfaceIcon(surfaceKind(surf)), surfaceName(surf)), fact(weatherIcon(LOOK_ICON[spec.look]), LOOK_NAME[spec.look])];
}

/** the maps start at zero; on the page each place lies where it would on Earth, metres above the sea */
const ABOVE_SEA = everywhere({ glen: 160, jarvi: 96, fjell: 610, col: 1840, terra: 420 }, f => f.above);
const GHOST_KEY = 'foc.ui.ghost';
let wish: boolean | null = null;
/** does the player want their best run to drive along? */
export function ghostOn(): boolean {
  if (wish === null) try { wish = localStorage.getItem(GHOST_KEY) !== '0'; } catch { wish = true; /* private window */ }
  return wish;
}

export function wantGhost(on: boolean): void {
  wish = on;
  try { localStorage.setItem(GHOST_KEY, on ? '1' : '0'); } catch { /* not kept, no harm */ }
}

const FOE_KEY = 'foc.ui.foe', lapOf = (p: PlaceId) => factsOf(p)?.lap;
let foe: Foe | null = null;
/** the page is about a race against somebody, not about the clock; and who it is */
export const rivalry = {
  on: false,
  /** a lap asks by itself whether one wants to hunt somebody down */ hunt: false,
  /** or whether one wants to be alone with the evening sun: the same road and the same times under another sky */ dusk: false,
  /** who drives against the player on this road, if anybody */
  against(spec: StageSpec): string | undefined { return this.on || this.hunt && lapOf(spec.place) ? this.who.name : undefined; },
  get who(): Foe {
    if (!foe) try { foe = foeOf(localStorage.getItem(FOE_KEY)); } catch { /* private window */ }
    return foe ??= FOES[0]!;
  },
  /** the next one, please */
  next(): void {
    foe = FOES[(FOES.indexOf(this.who) + 1) % FOES.length]!;
    try { localStorage.setItem(FOE_KEY, foe.name); } catch { /* not kept, no harm */ }
  },
};

/** a photograph of the chosen stage behind the page; two layers, so one melts into the next */
export class Shots {
  readonly els = [h('div', 'foc-shot'), h('div', 'foc-shot')];
  private static urls = new Map<string, Promise<string>>();
  private front = 0;
  private wanted: string | null = null;
  static url(id: string): Promise<string> {
    id = id.replace(/-back$/, '');
    let u = Shots.urls.get(id);
    if (!u) Shots.urls.set(id, u = fetchBytes(`ui/stages/${id}.webp`).then(b => {
      const link = URL.createObjectURL(new Blob([b], { type: 'image/webp' })), img = new Image();
      img.src = link;
      return img.decode().then(() => link, () => link);
    }));
    return u;
  }
  show(id: string | null): void {
    if (id === this.wanted) return;
    this.wanted = id;
    if (!id) { this.els.forEach(e => toggle(e, 'on', false)); return; }
    Shots.url(id).then(link => {
      if (this.wanted !== id) return;
      const back = this.els[1 - this.front];
      back.style.backgroundImage = `url(${link})`;
      toggle(back, 'on', true); toggle(this.els[this.front], 'on', false);
      this.front = 1 - this.front;
    }, () => { this.els.forEach(e => toggle(e, 'on', false)); });
  }
}

/** whose photograph a road shows: its own, or for a random one that of the road which looks most like it */
export const shotOf = (own: readonly StageSpec[], spec: StageSpec): string | null => spec.place === 'nose' ? spec.id : (own.find(q => q.id === spec.id.replace(/-back$/, '')) ?? own.find(q => q.look === spec.look) ?? own.find(q => q.place === spec.place))?.id ?? null;

/** a lap: alone, alone in the evening, or behind somebody */
const WAYS: readonly number[] = [0, 1, 2];

/** the places, and after them the eight stages of Dust Run in one row, once somebody has a trophy from there */
const WAY_BACK: Partial<Record<PlaceId, string>> = {
  ferry: 'Off the ship and up into the woods.',
  gorge: 'Through the red rock, down to the ship.',
  medina: 'Out of the great square and into the narrow streets.',
};
const DESERT: PlaceId = 'dunes', ROWS: readonly PlaceId[] = [...OPEN, DESERT];

export class Way {
  readonly el = h('button', 'foc-direction');
  private home: StageSpec | null = null;
  constructor(private ctx: Ctx, private change: (spec: StageSpec | null) => void) {
    this.el.type = 'button'; this.el.addEventListener('click', e => {
      if (!(e.target as Element).closest?.('.dir.on')) this.turn();
    });
  }
  show(spec: StageSpec): void {
    const { host } = this.ctx, back = this.home = host.otherWay?.(spec) ?? null;
    clear(this.el); this.el.disabled = !back; this.el.setAttribute('aria-pressed', String(!!spec.back));
    const medal = (id: string) => medalDisc(shownMedal(host.record(id)) ?? host.otherMedal?.(id) ?? null);
    const there = spec.id.replace(/-back$/, '');
    add(this.el, [back && keyGlyph(this.ctx, 'way'), h('span', 'dir' + (!spec.back ? ' on' : ''), medal(there), 'There'),
      back ? h('span', 'dir' + (spec.back ? ' on' : ''), icon('left'), 'The other way', medal(there + '-back')) : h('span', 'dir', icon('lock'), 'Win a medal first')]);
  }
  turn(): void {
    if (!this.home) { this.ctx.toast('Win a medal first'); return; }
    this.ctx.host.sound('move'); this.change(this.home.back ? this.home : null);
  }
}

export class StagesScreen implements Screen {
  /** how many rows are shown */ private rows = OPEN.length;
  readonly el: HTMLElement;
  private prompts: Prompts;
  private list: HTMLElement;
  private head = h('div', '');
  private placeEls: HTMLElement[] = [];
  private gotEls: HTMLElement[] = [];
  private mark = h('div', 'mark');
  private tabs = h('div', 'foc-tabs');
  private name = h('div', 'name foc-shadow');
  private line = h('div', 'line');
  private facts = h('div', 'foc-facts');
  private times = h('div', 'times');
  /** the player's car: the photograph behind the page shows another one */
  private mine = h('button', 'mine');
  /** and whoever is raced against, in their colours */
  private them = h('button', 'them');
  private map = new RouteMap(720);
  private profile = new Profile();
  private cap = h('div', 'cap');
  private placeIdx = 0;
  private stageIdx = 0;
  private cache = new Map<string, StagePreview>();
  private serial = 0;
  private shots = new Shots();
  constructor(private ctx: Ctx, private start: (spec: StageSpec) => void) {
    const pics = OPEN.length > 5, places = this.list = h('div', 'places foc-list' + (pics ? ' pics' : ''), this.mark);
    ROWS.forEach((p, i) => {
      const got = h('div', 'got'), pic = pics ? h('div', 'pic') : null;
      if (pic) fetchBytes(`ui/places/${p}.webp`).then(b => { pic.style.backgroundImage = `url(${URL.createObjectURL(new Blob([b], { type: 'image/webp' }))})`; }, () => { /* the name says it too */ });
      const row = h('button', 'foc-place rise', pic, h('span', 'idx', p === DESERT ? 'One long journey' : PLACE_COUNTRY[p]), h('span', 'name foc-shadow', p === DESERT ? 'Dust Run' : PLACE_NAME[p]), got);
      row.type = 'button';
      row.style.setProperty('--i', String(i + 1));
      row.addEventListener('click', () => this.setPlace(i));
      this.placeEls.push(row); this.gotEls.push(got);
      places.appendChild(row);
    });
    this.prompts = new Prompts(ctx);
    this.mine.type = 'button'; this.mine.addEventListener('click', () => { ctx.host.sound('select'); ctx.open('garage', true); });
    this.them.type = 'button'; this.them.addEventListener('click', () => this.another());
    this.way = new Way(ctx, s => { this.back = s?.id ?? ''; this.show(); this.ctx.look(); });
    const panel = h('div', 'panel rise', this.way.el, this.mine, this.them, this.tabs, this.name, this.line, this.facts,
      h('div', 'mapbox', this.map.el), this.times,
      h('div', 'prof', this.cap, this.profile.el));
    panel.style.setProperty('--i', '4');
    this.map.el.style.position = 'absolute'; this.map.el.style.inset = '0';
    this.el = h('div', 'foc-screen foc-stages', ...this.shots.els, h('div', 'foc-shade wide'),
      h('div', 'foc-safe', this.head, places, panel, this.prompts.el));
    this.refresh();
  }
  private stagesOf(place: PlaceId): readonly StageSpec[] { return place === DESERT ? this.ctx.host.dust.roads : this.ctx.host.stages.filter(st => st.place === place); }
  private back = '';
  private way: Way;
  private current(): StageSpec | null {
    const list = this.stagesOf(ROWS[this.placeIdx]!);
    const road = list[Math.min(this.stageIdx, list.length - 1)]; if (!road) return null;
    const spec = this.back === road.id + '-back' ? this.ctx.host.otherWay?.(road) ?? road : road, dusk = lapOf(spec.place)?.dusk;
    return dusk && rivalry.dusk && !rivalry.against(spec) ? { ...spec, look: dusk } : spec;
  }
  place(): PlaceId | null { return this.current()?.place ?? ROWS[this.placeIdx]!; }
  /** somebody else will be on this road */
  private get race(): boolean { const spec = this.current(); return spec ? !!rivalry.against(spec) : rivalry.on; }
  refresh(): void {
    const { race } = this, spec = this.current(); if (spec) this.way.show(spec);
    this.prompts.set([{ nav: 'ok', label: race ? 'Race!' : 'Drive' }, { nav: 'left', label: lapOf(ROWS[this.placeIdx]!) ? 'Change' : 'Stage' }, { nav: 'tabL', label: inShed(this.ctx.settings().car) ? 'The shed' : 'Set up the car' }, { nav: 'tabR', label: race ? 'Someone else' : 'Driving help' }, { nav: 'back', label: 'Back' }]);
  }
  enter(): void {
    clear(this.head); this.head.appendChild(pageHead(rivalry.on ? 'Race / Rival' : 'Race / Rally'));
    const goal = this.ctx.mind(), dust = this.ctx.host.dust.roadsOpen; this.back = goal.back ? goal.id : ''; this.rows = dust ? ROWS.length : OPEN.length; this.placeIdx = Math.max(0, DUST.includes(goal.place) ? dust ? OPEN.length : 0 : OPEN.indexOf(goal.place)); this.stageIdx = Math.max(0, this.stagesOf(ROWS[this.placeIdx]!).findIndex(q => q.id === goal.id.replace(/-back$/, ''))); this.placeEls[OPEN.length]!.style.display = dust ? '' : 'none';
    ROWS.slice(0, this.rows).forEach((p, i) => {
      clear(this.gotEls[i]);
      if (!(FIRST as readonly PlaceId[]).includes(p) && !this.stagesOf(p).some(st => this.ctx.host.record(st.id)) && p !== DESERT) { this.gotEls[i].appendChild(h('span', 'new', 'New!')); return; }
      for (const st of this.stagesOf(p)) this.gotEls[i].appendChild(medalDisc(shownMedal(this.ctx.host.record(st.id))));
      toggle(this.gotEls[i], 'eight', p === DESERT); if (p === DESERT) this.gotEls[i].appendChild(trophy(Math.max(...Object.values(this.ctx.host.dust.best)) as Grade)); else this.gotEls[i].appendChild(trophy(this.ctx.host.purse.cups[p]));
    });
    const s = this.ctx.settings(), own = CAR_SPEC[s.car] ?? CAR_SPEC.vesper, { portrait } = this.ctx; clear(this.mine); toggle(this.mine, 'gold', own.paint !== 'colours'); toggle(this.mine, 'plain', portrait.look !== lookOf(s));
    add(this.mine, [portrait.look === lookOf(s) && portrait.el, h('span', 'foc-label foc-shadow', 'Your car'), h('b', 'foc-shadow', own.name)]);
    this.setPlace(this.placeIdx, false, true);
  }
  private setPlace(i: number, sound = true, force = false): void {
    const n = this.rows;
    i = (i + n) % n;
    if (i === this.placeIdx && !force) return;
    if (sound) this.ctx.host.sound('move');
    if (i !== this.placeIdx) this.back = ''; this.placeIdx = i;
    this.placeEls.forEach((r, k) => toggle(r, 'is-focus', k === i));
    const small = this.ctx.root.classList.contains('compact'), pics = n > 5, rowH = pics ? Math.min(small ? 72 : 104, Math.floor((small ? 424 : 740) / n)) : small ? 78 : 118, markH = pics ? rowH - 10 : small ? 40 : 50, top = pics ? 5 : small ? 30 : 48;
    this.list.style.setProperty('--tall', `calc(var(--u)*${rowH})`); toggle(this.list, 'close', rowH < (small ? 60 : 88));
    this.mark.style.transform = `translateY(calc(var(--u)*${i * rowH + top}))`;
    this.mark.style.height = `calc(var(--u)*${markH})`;
    this.stageIdx = Math.min(this.stageIdx, Math.max(0, this.stagesOf(ROWS[i]!).length - 1));
    this.ctx.host.screenChanged('stages', this.place()!);
    this.show();
  }
  /** the three ways to take on a lap */
  private take(way: number): void { rivalry.hunt = way === 2; rivalry.dusk = way === 1; this.show(); this.ctx.look(); }
  private setUp(): void { this.ctx.host.sound('select'); this.ctx.open(inShed(this.ctx.settings().car) ? 'shed' : 'setup', true); }
  private another(): void { this.ctx.host.sound('move'); rivalry.next(); this.show(); this.ctx.look(); }
  /** round from a lot of help to none; the words say what the car will do */
  private setHelp(): void {
    this.ctx.change(x => { x.help = helpStep(x.help, -1); });
    this.show();
    this.ctx.toast(HELP_LINE[this.ctx.settings().help]);
  }
  private show(): void {
    const spec = this.current(), { race } = this;
    const row = ROWS[this.placeIdx]!, place = spec?.place ?? row, many = row === DESERT; toggle(this.tabs, 'many', many);
    toggle(this.them, 'on', race); this.refresh();
    clear(this.tabs); clear(this.facts); clear(this.times); clear(this.cap);
    // one long lap has no second stage beside it, but there may be somebody to catch
    if (lapOf(place)) for (const way of rivalry.on ? [2] : WAYS) {
      const b = h('button', 'foc-tab' + (way === (race ? 2 : rivalry.dusk ? 1 : 0) ? ' on' : ''), way === 2 ? `Catch ${rivalry.who.name}` : way ? 'Evening' : 'By day'); b.type = 'button';
      b.addEventListener('click', () => this.take(way)); this.tabs.appendChild(b);
    }
    else this.stagesOf(row).forEach((st, k) => {
      const on = k === this.stageIdx, b = h('button', 'foc-tab' + (on ? ' on' : ''), many && !on ? null : h('i', '', 'Stage ' + (k + 1)), many && !on ? String(k + 1) : st.name);
      b.type = 'button';
      b.addEventListener('click', () => { this.stageIdx = k; this.show(); });
      this.tabs.appendChild(b);
    });
    this.shots.show(spec?.id ?? null); if (spec) this.ctx.consider(spec);
    if (!spec) { this.name.textContent = 'Coming soon'; this.map.clear(); this.profile.clear(); return; }
    if (race) { const { who } = rivalry; clear(this.them); add(this.them, [h('span', 'foc-label', 'You against'), h('b', '', who.name)]); this.them.style.background = who.livery.primary; this.them.style.borderColor = who.livery.accent; }
    const units = this.ctx.settings().units;
    this.name.textContent = spec.name;
    this.line.textContent = spec.back ? WAY_BACK[place] ?? PLACE_LINE[place] : PLACE_LINE[place];
    const mine = ++this.serial, cached = this.cache.get(spec.id);
    this.fill(spec, cached ?? null);
    if (cached) { this.map.draw(cached, false); this.profile.draw(cached); this.caption(cached, units, place); }
    else {
      this.map.clear(); this.profile.clear();
      this.ctx.host.preview(spec).then(p => {
        this.cache.set(spec.id, p);
        if (mine !== this.serial) return;
        clear(this.facts); clear(this.times); clear(this.cap);
        this.fill(spec, p); this.map.draw(p, true); this.profile.draw(p); this.caption(p, units, place);
      }, () => { /* the page works without a map */ });
    }
  }
  private caption(p: StagePreview, units: 'mph' | 'kmh', place: PlaceId): void {
    const feet = units === 'mph';
    const tall = (m: number) => (feet ? Math.round(m * 3.28084) + ' ft' : Math.round(m) + ' m');
    let climb = 0;
    for (let i = 1; i < p.y.length; i++) if (p.y[i] > p.y[i - 1]) climb += p.y[i] - p.y[i - 1];
    this.cap.appendChild(h('div', 'foc-label', 'Start'));
    this.cap.appendChild(h('div', 'foc-label', `Climbs ${tall(climb)}  \u00b7  highest ${tall(this.profile.hi + ABOVE_SEA[place])}  \u00b7  lowest ${tall(this.profile.lo + ABOVE_SEA[place])}`));
    this.cap.appendChild(h('div', 'foc-label sig', 'Finish'));
  }
  private fill(spec: StageSpec, p: StagePreview | null): void {
    this.facts.append(...roadFacts(spec, p, this.ctx.settings().units));
    const mine = this.ctx.host.record(spec.id), best = mine?.best ?? NaN, rec = best === best;
    const row = (cls: string, ico: Node | null, k: string, t: string) => {
      const r = h('div', 'foc-trow ' + cls, ico, h('span', 'k', k), h('span', 't', t));
      this.times.appendChild(r);
      return r;
    };
    const car = this.ctx.settings().car;
    if (inShed(car) && forFun(car)) {
      const time = this.ctx.host.shed?.best(car, spec.id);
      row('best', null, CAR_SPEC[car].name, time ? stageTime(time) : 'Just for fun');
      row('pick', trickFace(this.ctx, car), 'The shed', trickWord(this.ctx, car)).addEventListener('click', () => this.setUp());
      row('pick', null, 'Driving help', HELP_NAME[this.ctx.settings().help]).addEventListener('click', () => this.setHelp()); return;
    }
    row('best', null, this.ctx.settings().real ? 'Real cars' : 'Your best', rec ? stageTime(best) : 'Not driven yet').classList.toggle('none', !rec);
    if (!rec) (this.times.lastElementChild!.lastElementChild as HTMLElement).style.cssText = 'font-size: calc(var(--u)*30); letter-spacing: .1em; color: var(--dim)';
    const { real } = this.ctx.settings(), m = p && (dustTimes(spec.id, car, real) ?? roadMedals(p.medals, real));
    const tm = (v: number | undefined) => (v && v > 0 ? stageTime(v) : '\u2013:\u2013\u2013');
    const platinum = this.ctx.settings().real && mine?.platinum; // there is room for three
    if (platinum) row('', medalDisc('platinum') as unknown as Node, 'Platinum', tm(platinum));
    row('', medalDisc('gold') as unknown as Node, 'Gold', tm(m?.gold));
    row('', medalDisc('silver') as unknown as Node, 'Silver', tm(m?.silver));
    if (!platinum) row('', medalDisc('bronze') as unknown as Node, 'Bronze', tm(m?.bronze));
    if (inShed(car)) row('pick', trickFace(this.ctx, car), 'The shed', trickWord(this.ctx, car)).addEventListener('click', () => this.setUp());
    else {
      const { fit } = this.ctx.settings().cars[car], wrong = fit.tyres !== 'team' && fit.tyres !== suits(spec).tyres;
      const set = row('pick', null, 'Set up', ''); set.lastElementChild!.append(...(wrong ? [thumb(false)] : []), thumbRow(thumbsFor(fit, spec, this.ctx.settings()))); set.addEventListener('click', () => this.setUp());
    }
    row('pick', null, 'Driving help', HELP_NAME[this.ctx.settings().help]).addEventListener('click', () => { this.ctx.host.sound('move'); this.setHelp(); });
    if (this.race) return; // the other car is there in the flesh
    row('pick', null, 'Ghost car', !rec ? 'After one run' : ghostOn() ? 'On' : 'Off').addEventListener('click', () => { this.ctx.host.sound('move'); wantGhost(!ghostOn()); this.show(); });
  }
  says(): string[] { return [...new Set([ROWS[this.placeIdx] === DESERT ? 'Dust Run' : PLACE_NAME[ROWS[this.placeIdx]!], this.current()?.name ?? 'Coming soon', ...(this.race ? [rivalry.who.name] : [])])]; }
  nav(input: NavInput): void {
    const n = this.stagesOf(ROWS[this.placeIdx]!).length;
    switch (input) {
      case 'up': this.setPlace(this.placeIdx - 1); break;
      case 'down': this.setPlace(this.placeIdx + 1); break;
      case 'left': case 'right':
        if (lapOf(ROWS[this.placeIdx]!) && !rivalry.on) { this.ctx.host.sound('move'); this.take(cycle(WAYS, rivalry.hunt ? 2 : rivalry.dusk ? 1 : 0, input === 'left' ? -1 : 1)); }
        else if (n > 1) { this.ctx.host.sound('move'); this.stageIdx = (this.stageIdx + (input === 'left' ? -1 : 1) + n) % n; this.show(); }
        break;
      case 'way': this.way.turn(); break;
      case 'tabL': this.setUp(); break;
      case 'tabR': if (this.race) { this.another(); break; } this.ctx.host.sound('move'); this.setHelp(); break;
      case 'ok': case 'start': {
        const spec = this.current();
        if (spec) { this.ctx.host.sound('select'); this.start(spec); }
        break;
      }
      case 'back': this.ctx.host.sound('back'); this.ctx.back(); break;
    }
  }
}
