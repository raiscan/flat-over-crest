/** Title, main menu, pause, options, random stage, garage, how to drive. */

import { CARS, CAR_SPEC, SHED, type ShedCar, DIAL, INSTRUMENTS, NAVIGATION, METAL_PAINT, RANDOM, isDragster, isTruck, liveryOf, type CameraMode, type CarId, type HelpLevel, type PaceNote, type PlaceId, type Quality, type RaceKind, type Settings, type StageSpec } from '../contracts.ts';
import { bodyFor, rack, team } from '../gfx/monsters/rack.ts';
import { monster, monsterFrame } from '../shared/monsters.ts';
import { pointed } from './aloud.ts';
import type { NavInput, PadSigns, RaceInfo } from './types.ts';
import { BigList, type BigItem, Form, Prompts, cycle, padKey, pageHead, type Ctx, type FormRow, type Screen } from './core.ts';
import { css } from './css.ts';
import { PurseTag } from './cups.ts';
import { add, clear, h, s, svg, toggle, type Child } from './dom.ts';
import { CUP_NAME, HELP_LINE, HELP_NAME, PLACE_NAME, coins, difficultyWord, distance, helpStep, machineWord } from './format.ts';
import { stageOf } from './privateer/journey.ts';
import { buildName, thisBuild } from '../shared/build.ts';
import { room } from '../shared/card.ts';
import { canFill, isFull, shares, toggleFull } from './fullscreen.ts';
import { shield, type Series } from './shields.ts';
import { TONE, coin, icon, logotype, medalDisc, noteSign, noteWords, trophy } from './glyphs.ts';
import { FACES, SATNAV } from './hud/scales.ts';
import { Sample } from './hud/sample.ts';
import { RouteMap } from './route.ts';
import { cheatRose, stems, underCover } from './roses.ts';
import { deed, shedDoor, showDoor, trickPic, trickWord } from './shed.ts';
import { forFun, inShed, motorbike, stickers } from '../shared/shed.ts';
import { wonIn } from '../shared/career.ts';
import { ONESIE } from '../shared/onesies.ts';
import { CO_DRIVER, coDrivers } from '../shared/codrivers.ts';
import { FIRST_TRUCK, PRICE, WON, cupOf } from '../shared/prizes.ts';
import { CROSS_PRIZE } from '../shared/rwc.ts';
import { pounds } from './privateer/kit.ts';
import { fitWords } from './setup.ts';
import { ghostOn, rivalry, wantGhost } from './stages.ts';
import { wrapWord } from './stickers.ts';

export const MENUS_CSS = css`
/* ---------- title */
.foc-title .band { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(5,7,8,.34) 0%, rgba(5,7,8,.42) 40%, rgba(5,7,8,.12) 62%, rgba(5,7,8,0) 75%); }
.foc-title .lock { position: absolute; left: 50%; top: 40%; width: 1120u; transform: translate(-50%, -50%); }
.foc-title .foc-logo { width: 100%; height: auto; filter: drop-shadow(0 4u 26u rgba(0,0,0,.5)); }
.foc-title .strap { display: flex; align-items: center; gap: 26u; margin: 34u 30u 0 44u; }
.foc-title .strap .foc-rule { flex: 1; }
.foc-title .strap .foc-label { color: var(--ink); letter-spacing: .34em; font-size: 22u; }
.foc-title .press { position: absolute; left: 0; right: 0; bottom: 70u; text-align: center; font: 500 27u/1 'FOC Cond', sans-serif; letter-spacing: .36em; text-transform: uppercase; }
.foc-title .press span { animation: foc-breathe 2.6s ease-in-out infinite; display: inline-block; }
.foc-title.arriving .press span { animation: none; opacity: .6; }
.foc-title .foot { position: absolute; left: 0; right: 0; bottom: 0; display: flex; justify-content: space-between; }
@keyframes foc-breathe { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
@keyframes foc-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes foc-letters { from { opacity: 0; transform: translateX(-18px); } to { opacity: 1; transform: none; } }
.foc-screen.is-in .foc-logo .hump { stroke-dasharray: 1; animation: foc-draw 1.1s var(--ease) .5s both; }
.foc-screen.is-in .foc-logo .big { animation: foc-letters .9s var(--ease) both; }
.foc-screen.is-in .foc-logo .big.b { animation-delay: .16s; }
.foc-screen.is-in .foc-logo .small { animation: foc-rise .6s var(--ease) 1.1s both; }

/* ---------- main menu and pause */
.foc-menu .mini { position: absolute; left: 0; top: 0; width: 420u; }
.foc-menu .mini .foc-logo { width: 100%; height: auto; margin-left: -12u; }
.foc-menu .build { position: absolute; left: 450u; top: 24u; white-space: nowrap; letter-spacing: .06em; text-transform: none; } /* the letters of a hash are small ones */
.foc-menu .body { position: absolute; left: 0; top: 50%; transform: translateY(-46%); }
.foc-menu .foc-blurb { max-width: 1180u; min-height: 40u; }
.foc-menu .mine { position: absolute; right: 0; bottom: 0; text-align: right; pointer-events: auto; padding: 14u 0 0 40u; }
.foc-menu .mine .name { font: 600 84u/1 'FOC Cond', sans-serif; letter-spacing: .012em; text-transform: uppercase; margin-top: 8u; transition: color .2s; }
.foc-menu .mine:hover .name { color: var(--sig); }
.foc-menu .mine.gold .name { background: linear-gradient(100deg, #b97a1b, #f3c64f 34%, #fff8d2 52%, #e2a53a 78%); -webkit-background-clip: text; background-clip: text; color: transparent; text-shadow: none; }
.foc-menu .share { position: absolute; right: 0; top: 0; --claude-color: #f3f0e8; --claude-background: rgba(10,12,13,.72); --claude-radius: 4px; --claude-height: 40px; }
/* the shield of a championship drops onto the wall of the garage while its line is chosen */
.foc-menu > .foc-shield { position: absolute; right: 446u; top: 126u; height: 276u; opacity: 0; transform: translateY(-34u) scale(1.05); transition: opacity .16s, transform .16s; filter: drop-shadow(0 9u 27u rgba(0,0,0,.66)); }
.foc-menu.pair > .foc-shield { height: 232u; right: 236u; top: 138u; } .foc-menu.pair > .foc-shield.rwc { right: 560u; } .foc.compact .foc-menu.pair > .foc-shield { height: 150u; right: 214u; top: 100u; } .foc.compact .foc-menu.pair > .foc-shield.rwc { right: 420u; }
.foc-menu > .foc-shield.on { opacity: 1; transform: none; transition: opacity .2s, transform .42s cubic-bezier(.3,1.7,.5,1); }
.foc-who .ask { margin: 0 0 26u 40u; font: 600 40u/1 'FOC Cond', sans-serif; letter-spacing: .16em; text-transform: uppercase; color: var(--sig); }
.foc-who .foc-blurb { margin-bottom: 0; min-height: 0; max-width: 1100u; color: var(--ink); }
.foc-who .later { margin: 12u 0 0 40u; color: var(--dim); font-size: 25u; }
.foc-pause .body { position: absolute; left: 0; top: 150u; }
.foc-pause .clock { position: absolute; right: 0; top: 150u; text-align: right; padding: 22u 26u 14u 34u; background: rgba(8,10,11,.74); border-right: 7u solid var(--sig); } /* a pale sky may stand behind it */
.foc-pause .clock .t { font: 600 120u/1 'FOC Cond', sans-serif; margin-top: 12u; }

/* ---------- options, random, garage */
.foc-options.driving .foc-row { height: 55u; }
.foc-screen.is-in.foc-options.driving .foc-note { color: var(--ink); text-shadow: 0 1u 5u #000; animation-delay: 60ms; }
.foc-options .sample { position: absolute; left: 1010u; top: 320u; width: 620u; pointer-events: none; }
.foc-options .sample .foc-face { height: 315u; }
.foc-options .sample .foc-label { text-align: center; font-size: 25u; color: var(--ink); margin-top: 16u; text-shadow: 0 2u 6u black; }
.foc.compact .foc-options.driving .foc-row { height: 37u; }
.foc.compact .foc-options.driving .col { width: 700u; }
.foc.compact .foc-options.driving .foc-note { left: 760u; top: 44u; width: 454u; }
.foc.compact .foc-options .sample { left: 760u; top: 226u; width: 446u; }
.foc.compact .foc-options .sample .foc-face { height: 227u; }
.foc.compact .foc-options .sample .foc-label { margin-top: 5u; font-size: 21u; }
.foc-page .col { position: absolute; left: 0; top: 112u; width: 900u; }
.foc-page .col.narrow { width: 780u; }
.foc-page .title { margin: 6u 0 30u; }
.foc-page .side { position: absolute; left: 1010u; right: 0; top: 150u; bottom: 90u; }
.foc-garage .foc-mark.shed { color: var(--sig); }
.foc-garage .foc-row { height: 61u; } .foc-garage .side { pointer-events: none; top: 104u; }
.foc-garage .show .who { display: flex; align-items: center; gap: 26u; height: 46u; }
.foc-garage .show.flowers { display: flex; flex-direction: column; align-items: flex-end; }
.foc-garage .show .maker { color: var(--ink); font-size: 28u; text-shadow: 0 0 10u rgba(0,0,0,.8), 0 1u 3u rgba(0,0,0,.7); }
.foc-garage .show .name { font: 700 156u/.92 'FOC Cond', sans-serif; text-transform: uppercase; letter-spacing: .01em; margin: 8u 0 0 -5u; text-shadow: 0 3u 26u rgba(0,0,0,.5); white-space: nowrap; }
.foc-garage .show .name.long { font-size: 128u; }
.foc-garage .show .rule { width: 130u; height: 7u; background: var(--sig); margin: 18u 0 18u; transform-origin: 0 50%; animation: foc-widen .55s var(--ease) both .2s; }
.foc-garage .show .line { font: 400 31u/1.3 'FOC Text', sans-serif; max-width: 720u; margin: 0; text-wrap: balance; text-shadow: 0 1u 12u rgba(0,0,0,.7); }
.foc-garage .show .get { display: inline-flex; align-items: center; gap: 16u; margin-top: 26u; padding: 12u 24u 12u 16u; background: rgba(8,10,11,.78); border-radius: 8u; font: 600 40u/1 'FOC Cond', sans-serif; letter-spacing: .04em; text-transform: uppercase; }
.foc-garage .show .get .foc-cup { width: 60u; height: 60u; color: var(--ink); } .foc-garage .show .get .foc-coin { width: 44u; height: 44u; } .foc-garage .show .get i { font-style: normal; color: var(--dim); }
.foc-garage .foc-swatches.many { gap: 6u; } .foc-garage .foc-swatches.many .foc-swatch { width: 37u; height: 37u; } .foc-garage .foc-swatches.many .foc-swatch.on::after { inset: -7u; }
.foc-garage .show .tag { display: inline-flex; align-items: center; gap: 12u; padding: 10u 18u 10u 14u; background: rgba(8,10,11,.72); font: 600 25u/1 'FOC Cond', sans-serif; letter-spacing: .16em; text-transform: uppercase; color: var(--gold); }
.foc-garage .show .won { display: flex; align-items: center; gap: 8u; margin-top: 22u; font: 600 38u/1 'FOC Cond', sans-serif; text-shadow: 0 1u 12u rgba(0,0,0,.7); } .foc-garage .show .won .foc-medal { width: 62u; height: 62u; } .foc-garage .show .won span { margin-right: 20u; } .foc.compact .foc-garage .show .won { margin-top: 10u; font-size: 28u; } .foc.compact .foc-garage .show .won .foc-medal { width: 44u; height: 44u; }
.foc-garage .show .tag .foc-ico { width: 26u; height: 26u; }
.foc-garage .show.gold .name {
  background: linear-gradient(100deg, #dba233 0%, #f6cf5e 11%, #fff8d2 21%, #f1bf45 33%, #b87a1c 47%, #f3c64f 60%, #fff8d2 74%, #f3c64f 86%, #dba233 100%); background-size: 300% 100%;
  -webkit-background-clip: text; background-clip: text; color: transparent; text-shadow: none;
  filter: drop-shadow(0 3u 12u rgba(0,0,0,.55)); animation: foc-gleam 1.7s var(--ease) both .1s;
}
.foc-garage .show.gold .rule { width: 230u; background: linear-gradient(90deg, #f3c64f, #fff8d2 45%, #b97a1b); }
@keyframes foc-gleam { from { background-position: 100% 0; } to { background-position: 0% 0; } }
@keyframes foc-widen { from { transform: scaleX(0); } to { transform: scaleX(1); } }
/* a car with doors that open and three colours has a row more than there is room for */
.foc-garage.full .foc-row { height: 54u; } .foc-garage.full .foc-row.gap { margin-top: 18u; }
.foc.compact .foc-garage .col { width: 640u; } .foc.compact .foc-garage .foc-row { height: 42u; } .foc.compact .foc-garage .foc-note { display: none; }
.foc.compact .foc-garage.full .foc-row:not(.choices) { height: 38u; } .foc.compact .foc-garage.full .foc-row.gap { margin-top: 7u; }
.foc.compact .foc-garage .foc-swatches:not(.metal) { gap: 6u; }
.foc.compact .foc-garage .foc-swatches:not(.metal) .foc-swatch { width: 30u; height: 30u; }
.foc.compact .foc-garage .foc-swatches:not(.metal) .foc-swatch.on::after { inset: -6u; }
.foc.compact .foc-garage .foc-swatches.many:not(.metal) { gap: 4u; } .foc.compact .foc-garage .foc-swatches.many:not(.metal) .foc-swatch { width: 23u; height: 23u; } .foc.compact .foc-garage .foc-swatches.many:not(.metal) .foc-swatch.on::after { inset: -4u; }
.foc.compact .foc-garage .show .name { font-size: 104u; }
.foc.compact .foc-garage .show .name.long { font-size: 86u; }
.foc.compact .foc-garage .show .line { font-size: 27u; max-width: 560u; }
.foc.compact .foc-garage .show .rule { margin: 14u 0; } .foc.compact .foc-garage .show .get { font-size: 27u; margin-top: 12u; padding: 7u 14u 7u 10u; gap: 10u; } .foc.compact .foc-garage .show .get .foc-cup { width: 40u; height: 40u; } .foc.compact .foc-garage .show .get .foc-coin { width: 30u; height: 30u; }
.foc-random .side .name { font: 600 64u/1 'FOC Cond', sans-serif; text-transform: uppercase; letter-spacing: .02em; margin: 12u 0 8u; }
.foc-random .side .foc-map { position: absolute; left: 0; right: 0; top: 150u; bottom: 0; }
.foc-plate { display: inline-flex; align-items: center; justify-content: center; min-width: 74u; height: 52u; padding: 0 12u; background: var(--ink); color: #111; font: 700 40u/1 'FOC Cond', sans-serif; letter-spacing: .02em; }

/* ---------- how to drive */
.foc-howto .cols { display: grid; grid-template-columns: 1.1fr 1fr 1fr 1fr; column-gap: 34u; }
.foc-howto .cols > div { height: 60u; display: flex; align-items: center; border-bottom: var(--hairline) solid var(--faint); font-size: 27u; }
.foc-howto .cols.truck > div { height: 54u; }
.foc.compact .foc-howto .cols.truck > div { height: 36u; }
.foc-howto .cols > .pad { gap: 13u; } .foc .foc-howto .cols .foc-key { display: inline-flex; }
.foc-howto .cols > .hd { height: 46u; border-bottom-color: var(--hair); }
.foc-howto .cols > .what { font: 500 29u/1 'FOC Cond', sans-serif; letter-spacing: .09em; text-transform: uppercase; color: var(--dim); }
.foc-howto .sheet { position: absolute; left: 0; right: 0; top: 112u; }
.foc-howto .signs { display: grid; grid-template-columns: repeat(7, 1fr); column-gap: 18u; row-gap: 30u; margin-top: 8u; }
.foc-howto .sign { display: flex; flex-direction: column; align-items: center; gap: 8u; text-align: center; }
.foc-howto .sign .foc-sign { width: 132u; height: 132u; }
.foc-howto .sign b { font: 600 34u/1 'FOC Cond', sans-serif; letter-spacing: .05em; text-transform: uppercase; }
.foc-howto .sign span { color: var(--dim); font-size: 23u; line-height: 1.2; }
.foc-howto .lede { font-size: 28u; color: var(--ink); max-width: 1300u; margin-bottom: 30u; }
.foc.compact .foc-howto .signs { row-gap: 14u; margin-top: 0; }
.foc.compact .foc-howto .sign { gap: 4u; }
.foc.compact .foc-howto .sign .foc-sign { width: 88u; height: 88u; }
.foc.compact .foc-howto .sign b { font-size: 29u; }
.foc.compact .foc-howto .sign span { font-size: 21u; }
.foc.compact .foc-howto .lede { display: none; }
.foc.compact .foc-howto .cols > div { height: 40u; font-size: 23u; }
.foc.compact .foc-howto .cols.pedals > div { height: 33u; }
.foc.compact .foc-howto .cols > .hd { height: 30u; } .foc.compact .foc-howto .cols .foc-key { height: 30u; min-width: 30u; font-size: 17u; } .foc.compact .foc-howto .cols .foc-key.pad:not(.wide) { width: 30u; }
.foc.compact .foc-howto .cols > .what { font-size: 24u; }
.foc.compact .foc-page .col { top: 62u; }
.foc.compact .foc-howto .sheet { top: 62u; }
.foc.compact .foc-page .side { left: 700u; top: 70u; bottom: 70u; }
.foc.compact .foc-page .col.narrow { width: 640u; }
.foc.compact .foc-random .side .name { font-size: 46u; }
.foc.compact .foc-random .side .foc-map { top: 96u; }
.foc.compact .foc-row.gap { margin-top: 12u; }
.foc.compact .foc-page .title { display: none; }
.foc.compact .foc-row { height: 54u; }
.foc.compact .foc-row.choices { height: 78u; }
.foc.compact .foc-note { margin-top: 12u; min-height: 0; }
.foc.compact .foc-options .foc-row { height: 45u; } .foc.compact :is(.foc-options, .foc-help) > .foc-shade { background: linear-gradient(90deg, rgba(5,7,8,.9) 0%, rgba(5,7,8,.82) 46%, rgba(5,7,8,.62) 72%, rgba(5,7,8,.2) 100%); } .foc.compact .foc-options .col { position: relative; } .foc.compact .foc-options .foc-note { position: absolute; left: 540u; top: 0; width: 660u; max-width: none; margin: 0; font-size: 24u; line-height: 1.2; color: var(--ink); }
.foc.compact .foc-menu .mini { width: 300u; } .foc.compact .foc-menu .build { left: 326u; top: 14u; }
.foc.compact .foc-blurb { margin-top: 12u; min-height: 0; }
.foc.compact .foc-menu:not(.foc-who) .foc-blurb { display: none; }
.foc.compact .foc-who .ask { margin-bottom: 10u; font-size: 32u; }
.foc.compact .foc-menu .body { top: 74u; transform: none; } .foc.compact .foc-menu:not(.foc-who) .foc-prompts { left: 460u; } /* six rows reach down to where they were */
.foc.compact .foc-menu .mine { bottom: 30u; }
.foc.compact .foc-menu > .foc-shield { right: 322u; top: 92u; height: 186u; }
.foc.compact .foc-menu .mine .name { font-size: 70u; margin-top: 4u; }
.foc.compact .foc-pause .body { top: 62u; }
.foc.compact .foc-pause .clock { top: 70u; }
.foc.compact .foc-pause .foc-blurb { display: none; }
.foc.compact .foc-pause.raid .foc-blurb:not(:empty) { display: block; position: absolute; left: 600u; top: 218u; width: 475u; padding: 16u; background: rgba(8,10,11,.84); color: var(--ink); font-size: 24u; }
`;

// ------------------------------------------------------------------------------------------------ title

export class TitleScreen implements Screen {
  readonly el: HTMLElement;
  private call = h('span', '', 'Press any button');
  constructor(private ctx: Ctx) {
    const logo = logotype();
    const press = h('div', 'press foc-shadow', this.call);
    this.el = h('div', 'foc-screen foc-title',
      h('div', 'band'),
      h('div', 'foc-shade foot'),
      h('div', 'lock', logo,
        h('div', 'strap rise', h('div', 'foc-rule'), h('div', 'foc-label foc-shadow', 'One car \u00b7 one road \u00b7 against the clock'), h('div', 'foc-rule'))),
      h('div', 'foc-safe', press));
    this.el.querySelector<HTMLElement>('.strap')!.style.setProperty('--i', '26');
    this.el.addEventListener('click', () => this.go());
    window.addEventListener('focus', this.ask); window.addEventListener('blur', this.ask);
  }
  /** Nobody is asked in before the scenery is there, though whoever cannot wait may knock. Inside somebody else's page the keys go to that page until ours has been clicked. */
  private ask = (): void => {
    toggle(this.el, 'arriving', this.ctx.arriving);
    this.call.textContent = this.ctx.arriving ? 'Loading' : document.hasFocus() ? 'Press any button' : 'Click here to start';
  };
  enter(): void { this.ask(); }
  refresh(): void { this.ask(); }
  private go(): void { this.ctx.host.sound('select'); this.ctx.open(this.ctx.settings().asked ? 'menu' : 'who'); }
  nav(input: NavInput): void { if (input !== 'back') this.go(); }
}

// ------------------------------------------------------------------------------------------------ who is driving: asked once, before the first menu

export class WhoScreen implements Screen {
  readonly el: HTMLElement;
  private list: BigList;
  private prompts: Prompts;
  constructor(private ctx: Ctx) {
    const pick = (help: HelpLevel) => () => { ctx.change(x => { x.help = help; x.aloud = help === 'full'; x.asked = true; }); ctx.open('menu'); };
    this.list = new BigList(ctx, [
      { name: 'A young driver', blurb: 'The car slows for the corners and steers along. Just keep the power on.', act: pick('full') },
      { name: 'An everyday driver', blurb: 'The car catches most slides, and slows down if you are too fast for a bend.', act: pick('strong') },
      { name: 'A rally driver', blurb: 'The wheels do not lock or spin so easily. The rest is up to you.', act: pick('light') },
    ]);
    this.list.focus(1, false);
    this.prompts = new Prompts(ctx);
    const ask = h('h1', 'ask foc-shadow rise', 'Who is driving?');
    const later = h('p', 'later rise', 'You can change this before every stage.');
    later.style.setProperty('--i', '6');
    this.el = h('div', 'foc-screen foc-menu foc-who', h('div', 'foc-shade left'),
      h('div', 'foc-safe', h('div', 'mini rise', logotype()), h('div', 'body', ask, this.list.el, this.list.blurb, later), this.prompts.el));
    this.refresh();
  }
  refresh(): void { this.prompts.set([{ nav: 'ok', label: 'Choose' }, { nav: 'back', label: 'Title' }]); }
  says(): string[] { return ['Who is driving?', ...pointed(this.el)]; }
  nav(input: NavInput): void {
    if (this.list.nav(input)) return;
    if (input === 'back') { this.ctx.host.sound('back'); this.ctx.open('title'); }
  }
}

// ------------------------------------------------------------------------------------------------ main menu

/** what the main menu and the page behind Race have in common: a list, the car that stands there, and the coins */
abstract class Doors implements Screen {
  readonly el: HTMLElement;
  private list: BigList;
  private prompts: Prompts;
  /** the car that stands there, by name */
  private mine = h('button', 'mine rise');
  private purse: PurseTag;
  /** on the wall of the garage, above the car */ private shields = new Map<Series, SVGSVGElement>();
  constructor(private ctx: Ctx, items: BigItem[], head: HTMLElement[], private up: 'title' | 'menu', private upName: string) {
    this.list = new BigList(ctx, items);
    this.prompts = new Prompts(ctx); this.purse = new PurseTag(ctx);
    this.el = h('div', 'foc-screen foc-menu', h('div', 'foc-shade left'),
      h('div', 'foc-safe', ...head, h('div', 'body', this.list.el, this.list.blurb), this.purse.el, this.mine, this.prompts.el));
    for (const { shields } of items) for (const q of shields ?? []) this.shields.set(q, this.el.appendChild(shield(q, `foc-shield ${q}`))); toggle(this.el, 'pair', this.shields.size > 1);
    this.list.chosen = item => { for (const [q, el] of this.shields) toggle(el, 'on', !!item.shields?.includes(q)); }; this.list.focus(0, false);
    this.mine.type = 'button'; this.mine.style.setProperty('--i', '6'); this.mine.addEventListener('click', () => { ctx.host.sound('select'); ctx.open('garage', true); });
    this.refresh();
  }
  enter(): void {
    rivalry.on = rivalry.hunt = false; this.ctx.host.career.leave(); this.purse.update(); // whoever only looked at the race wants a medal the next time
    const { car, number } = this.ctx.settings(), spec = CAR_SPEC[car] ?? CAR_SPEC.vesper; toggle(this.mine, 'gold', spec.paint !== 'colours');
    clear(this.mine); add(this.mine, [h('div', 'foc-label foc-shadow', `Your ${machineWord(car).toLowerCase()}  \u00b7  number ${number}`), h('div', 'name foc-shadow', spec.name)]);
  }
  refresh(): void { this.prompts.set([{ nav: 'ok', label: 'Choose' }, { nav: 'back', label: this.upName }]); }
  nav(input: NavInput): void {
    if (this.list.nav(input)) return;
    if (input === 'back') { this.ctx.host.sound('back'); this.ctx.open(this.up); }
  }
}

export class MainMenu extends Doors {
  constructor(ctx: Ctx) {
    const share = document.createElement('claude-share'); share.className = 'share'; // only shows itself on a page hosted by Claude
    super(ctx, [
      { name: 'Race', blurb: 'All the roads, and every way to race on them.', act: () => ctx.open('race') },
      { name: 'Shop', blurb: 'Strong engines, funny horns and gold paint for your coins.', act: () => ctx.open('shop', true) },
      { name: 'Options', blurb: 'Picture, driving help, sound.', act: () => ctx.open('options', true) },
      { name: 'How to drive', blurb: 'The controls, and what the co-driver\u2019s signs mean.', act: () => ctx.open('howto', true) },
      ...(document.querySelector('meta[name="foc-window"]') ? [{ name: 'Quit', blurb: 'Close the game.', act: () => window.close() }] : []), // only in a window of its own: tools/window.ts
    ], [h('div', 'mini rise', logotype()), h('div', 'foc-label foc-shadow build', buildName(thisBuild())), share], 'title', 'Title');
  }
}

/** everything one can drive, behind Race in the main menu. The list stays where it was left, so that twice OK drives on */
export class RaceMenu extends Doors {
  constructor(ctx: Ctx) {
    super(ctx, [
      { name: 'Rally', blurb: 'Pick a road and beat the clock.', act: () => ctx.open('stages', true) },
      ...(ctx.host.tracks.length ? [{ name: 'Rallycross', blurb: 'Five cars, four laps, and one long way round.', act: () => ctx.open('tracks') }] : []),
      ...(ctx.host.privateer.on ? [] : [{ name: 'Rival', blurb: 'You against another car. Bumping is allowed!', act: () => { rivalry.on = true; ctx.open('stages', true); } }]),
      ...(CAR_SPEC.pip.soon ? [] : [{ name: 'Career', blurb: ctx.host.privateer.on ? 'Your own car, your own money, your own fault.' : 'Start with an old banger and work your way up to the World Cup.', act: () => ctx.open(ctx.host.privateer.on ? 'privateer' : 'career') }]), // it begins with that car
      { name: 'Cups', blurb: 'Win cups, and get new cars.', shields: ctx.host.rxwc.roads.length ? ['rwc', 'rxwc'] : ['rwc'], act: () => ctx.open('cups', true) },
      ...(ctx.host.party ? [{ name: 'Play together', blurb: 'Race a friend at home.', act: () => ctx.open('together') }] : []),
      { name: 'Hill climb', blurb: 'Ride a bike straight up a hill or race the clock on the mountain road.', act: () => ctx.open('hills') },
      { name: 'Drag race', blurb: 'Two lanes and one green light. Change gear when it tells you to!', act: () => ctx.open('strips') },
      { name: 'Random stage', blurb: 'A brand-new road from a few words. Give the code to a friend and race the same one.', act: () => ctx.open('random', true) },
      { name: 'Garage', blurb: 'Choose what to drive, then pick its colours.', act: () => ctx.open('garage', true) },
    ], [pageHead('Main menu / Race')], 'menu', 'Main menu');
  }
}

// ------------------------------------------------------------------------------------------------ pause

/** what it costs to go home in the middle, by the kind of event */
const LOST = {
  trial: 'The car goes back to the dealer. Any damage is still yours to pay for.',
  climb: 'No prize. The club keeps the entry, and the hill keeps its height.', strip: 'No prize. The club keeps the entry, and the other one gets a race for free.', duel: 'No prize. The other one keeps the money, and tells everybody.', gold: 'No prize. The entry stays with the club, and the road stays to be done.', raid: 'No prize. The club keeps the entry. You keep the dents.', test: 'The examiner keeps his fee, and has seen nothing.', rally: 'No prize. The entry stays with the club, and the dents stay with the car.', sprint: 'No prize. The entry stays with the club, and the dents stay with the car.', cross: 'No prize. The entry stays with the club, and the dents stay with the car.', round: 'The van goes back to Mr Frost. No wages, and some brave children.',
} as const;
export class PauseScreen implements Screen {
  readonly el: HTMLElement;
  private list: BigList;
  private prompts: Prompts;
  private where = h('div', 'foc-label where');
  private time = h('div', 't');
  private home: BigItem;
  constructor(private ctx: Ctx, private actions: { hill?: boolean; arena?: boolean; resume: () => void; /** missing in a race of two, which cannot be stopped, and in the career for grown-ups, where a road is driven once */ retry?: () => void; photo?: () => void; quit: () => void; /** the career for grown-ups: what is lost when somebody leaves now; null: nothing yet */ lost?: () => keyof typeof LOST | null }) {
    this.home = actions.arena ? { name: 'Back to the shed', blurb: 'Choose another game or car. This go will not count.', act: actions.quit } : actions.hill ? { name: 'Leave the hill', blurb: 'Choose another hill or bike. This try will not count.', act: actions.quit } : { name: actions.lost ? 'Go home' : 'Leave the stage', blurb: actions.retry ? 'Back to the menu. This run will not count.' : 'Give up. The other player drives on.', act: actions.quit };
    this.list = new BigList(ctx, [
      { name: 'Carry on', blurb: '', act: actions.resume },
      ...(actions.retry ? [{ name: actions.arena ? 'Again' : 'Start again', blurb: actions.arena ? 'Same wheels. Put everything back up.' : actions.hill ? 'Back to the gate. Pick a line and give it the beans.' : 'Back to the start line. The clock starts from nought.', act: actions.retry }] : []),
      ...(actions.photo ? [{ name: 'Photo mode', blurb: 'Stop time and take a picture.', act: actions.photo }] : []),
      { name: 'Options', blurb: '', act: () => ctx.open('options', true) },
      { name: 'How to drive', blurb: '', act: () => ctx.open('howto', true) },
      this.home,
    ], true);
    this.prompts = new Prompts(ctx);
    this.el = h('div', 'foc-screen foc-pause', h('div', 'foc-shade left'),
      h('div', 'foc-safe', pageHead(actions.retry || actions.lost ? 'Paused' : 'The race goes on'),
        h('div', 'body', this.list.el, this.list.blurb),
        h('div', 'clock rise', this.where, this.time),
        this.prompts.el));
    this.refresh();
  }
  setInfo(stageName: string, time: string): void { const e = this.actions.lost && this.ctx.host.privateer.book.event; this.where.textContent = e?.kind === 'raid' ? `${stageOf(e.times.length)} · ${stageName}` : stageName; this.time.textContent = time; }
  refresh(): void { this.prompts.set([{ nav: 'ok', label: 'Choose' }, { nav: 'back', label: 'Carry on' }]); }
  enter(): void { if (this.actions.lost) { const what = this.actions.lost(); toggle(this.el, 'raid', what === 'raid'); this.home.blurb = what ? LOST[what] : 'Back to the desk. The starter waits for you.'; this.home.sure = what ? 'Really go home?' : undefined; } this.list.focus(0, false); }
  nav(input: NavInput): void {
    if (this.list.nav(input)) return;
    if (input === 'back' || input === 'start') { this.ctx.host.sound('back'); this.list.focus(0, false); this.list.nav('ok'); }
  }
}

// ------------------------------------------------------------------------------------------------ options

const QUALITIES: Quality[] = ['low', 'medium', 'high', 'ultra'];
const CAMERAS: CameraMode[] = ['chase', 'far', 'bonnet', 'bumper', 'cockpit'];
const CAMERA_NAME: Record<CameraMode, string> = { chase: 'Behind', far: 'Far behind', bonnet: 'Bonnet', bumper: 'Bumper', cockpit: 'Driver\u2019s seat', replay: 'Television', menu: 'Behind' };
const onOff = (b: boolean) => (b ? 'On' : 'Off');
const pct = (v: number) => Math.round(v * 100) + '%';
const stepUnit = (v: number, dir: number) => Math.min(1, Math.max(0, Math.round((v + dir * 0.1) * 10) / 10));

function changeReader(ctx: Ctx, d: -1 | 1) {
  ctx.change(x => { x.coDriver = cycle([...coDrivers(), 'off'] as const, x.coDriver, d); });
  const who = ctx.settings().coDriver;
  if (who !== 'off') ctx.host.hello?.(who);
}

export class OptionsScreen implements Screen {
  readonly el: HTMLElement;
  private tabs: { name: string; form: Form }[];
  private tabEls: HTMLElement[] = [];
  private holder = h('div', '');
  private prompts: Prompts;
  private tab = 0;
  private armed = false;
  private sample = new Sample();
  /** asked for the grown-up career, and shown a sum */ private grown = false;
  constructor(private ctx: Ctx, private installed?: () => RaceInfo['dials']) {
    const S = () => ctx.settings();
    const set = ctx.change;
    const vol = (key: keyof Settings['volumes'], label: string, help?: string): FormRow => ({
      label, help, value: () => pct(S().volumes[key]), meter: () => S().volumes[key],
      step: d => set(x => { x.volumes[key] = stepUnit(x.volumes[key], d); }),
    });
    const picture: FormRow[] = [
      { label: 'Quality', help: 'How rich the picture is. Lower it if the game feels jerky. Low also suits small graphics cards, from the next start on.', value: () => S().quality, step: d => set(x => { x.quality = cycle(QUALITIES, x.quality, d); }) },
      { label: 'Screen', help: 'The whole screen, or a window of this size. F goes back and forth.', hidden: () => !room(), value: () => { const now = room()?.now() ?? 'full'; return now === 'full' ? 'Whole screen' : `Window ${now.replace('x', ' x ')}`; },
        step: d => { const r = room()!, now = r.now(); r.set(r.choices.includes(now) ? cycle(r.choices, now, d) : r.choices[d > 0 ? 0 : r.choices.length - 1]!); this.tabs[0].form.update(); } },
      { label: 'Full screen', help: 'F does the same at any time.', hidden: () => !canFill(), value: () => onOff(isFull()), step: () => { void toggleFull().then(ok => { if (!ok) ctx.toast('Press F on the keyboard for full screen'); this.tabs[0].form.update(); }); } },
      { label: 'Resolution', help: 'How many dots the game draws. Fewer are quicker, and the picture still fills the screen. Automatic keeps the game smooth for you.', value: () => { const s = S().renderScale, now = s || ctx.host.sharpness?.(), dots = now ? `${Math.round(innerWidth * devicePixelRatio * now)} x ${Math.round(innerHeight * devicePixelRatio * now)}` : ''; return s ? dots : dots ? `Automatic: ${dots}` : 'Automatic'; },
        step: d => set(x => { const list = [0, ...shares(innerHeight * devicePixelRatio)]; x.renderScale = cycle(list, list.reduce((a, b) => (Math.abs(b - x.renderScale) < Math.abs(a - x.renderScale) ? b : a)), d); }) },
      { label: 'Ray tracing', help: 'Truer reflections and shadows. Needs a strong graphics card.', value: () => onOff(S().rayTracing), step: () => set(x => { x.rayTracing = !x.rayTracing; }) },
      { label: 'Motion blur', help: 'The world smears at speed, as it does on film. At 0% nothing smears.', value: () => pct(S().motionBlur), meter: () => S().motionBlur, step: d => set(x => { x.motionBlur = stepUnit(x.motionBlur, d); }) },
      { label: 'Camera shake', help: 'How much the camera is knocked about by bumps and landings.', value: () => pct(S().cameraShake), meter: () => S().cameraShake, step: d => set(x => { x.cameraShake = stepUnit(x.cameraShake, d); }) },
      { label: 'Film grain', help: 'A fine grain over the picture, like 1990s television film.', value: () => onOff(S().grain), step: () => set(x => { x.grain = !x.grain; }) },
    ];
    const drivingHelp: FormRow = {
      label: 'Driving help', value: () => HELP_NAME[S().help], get help() { return HELP_LINE[S().help] + (ctx.host.privateer.on ? ' Not in the grown-up career: there a car helps with what it really has.' : ''); },
      step: d => { set(x => { x.help = helpStep(x.help, d); }); this.tabs[1].form.focus(0, false); },
    };
    const kinds: FormRow = { label: 'Every kind of help', help: 'Brakes, wheelspin, slides, bends: see what each level does, and set them one by one.', act: () => ctx.open('help', true) };
    const partner: FormRow = {
      label: 'Co-driver', value: () => { const who = S().coDriver; return who === 'off' ? 'Nobody' : CO_DRIVER[who].name; },
      get help() { const who = S().coDriver; return who === 'off' ? 'Nobody calls the corners. The signs stay on the screen.' : CO_DRIVER[who].line; },
      step: d => { changeReader(ctx, d); this.tabs[1].form.focus(3, false); },
    };
    const driving: FormRow[] = [
      drivingHelp, kinds,
      { label: 'Gears', help: 'Automatic changes gear for you.', value: () => (S().autoGears ? 'Automatic' : 'By hand'), step: () => set(x => { x.autoGears = !x.autoGears; }) },
      partner,
      { label: 'Speed in', value: () => (S().units === 'mph' ? 'Miles an hour' : 'Kilometres an hour'), step: () => set(x => { x.units = x.units === 'mph' ? 'kmh' : 'mph'; this.sample.show(x, this.installed?.()); }) },
      { label: 'Camera', help: 'Where you watch from while driving.', value: () => CAMERA_NAME[S().camera], step: d => set(x => { x.camera = cycle(CAMERAS, CAMERAS.includes(x.camera) ? x.camera : 'chase', d); }) },
      { label: 'Ghost car', help: 'Your best run drives along, see-through.', value: () => onOff(ghostOn()), step: () => wantGhost(!ghostOn()) },
      { label: 'Instruments', help: 'Choose your clocks. The scale always fits the engine.', value: () => FACES[S().instruments ?? 'car'],
        step: d => set(x => { x.instruments = cycle(INSTRUMENTS, x.instruments ?? 'car', d); this.sample.show(x, this.installed?.()); }) },
      { label: 'Satnav', help: 'Show a map beside the clocks. On a circuit you can see the other cars too.', value: () => SATNAV[S().satnav ?? 'car'],
        step: d => set(x => { x.satnav = cycle(NAVIGATION, x.satnav ?? 'car', d); }) },
      { label: 'Rumble', help: 'The controller shakes with the road.', value: () => onOff(S().rumble), step: () => set(x => { x.rumble = !x.rumble; }) },
    ];
    const sound: FormRow[] = [
      vol('master', 'Everything'), vol('engine', 'Engine'), vol('effects', 'Gravel, wind and rain'), vol('voice', 'Co-driver'), vol('music', 'Music'),
      { label: 'Read aloud', gap: true, help: 'A voice reads out what you point at in the menus, for drivers who are still learning to read.', value: () => onOff(S().aloud), step: () => set(x => { x.aloud = !x.aloud; }) },
    ];
    const garage: FormRow = { label: 'Car and paint', help: 'Your cars, their colours and your start number, in the garage.', act: () => ctx.open('garage', true) };
    const real: FormRow = { label: 'Real cars', help: 'Every car drives like a real one. Some are slow!', value: () => onOff(S().real), step: () => set(x => { x.real = !x.real; }) };
    // children press everything twice: the second question is one for grown-ups
    let sum = [0, 0], guess = 0; const digit = (from: number, n: number) => from + Math.floor(Math.random() * n);
    const ask = (help: string, right: () => void, wrong: string): FormRow => ({ label: `${sum[0]} + ${sum[1]} =`, help, value: () => String(guess), step: d => { guess = Math.min(20, Math.max(0, guess + d)); }, act: () => { if (guess === sum[0]! + sum[1]!) right(); else ctx.toast(wrong); this.grown = false; this.rebuildGame(); } });
    // the way in asks for a sum, the way out does not
    const grown = (): FormRow => this.grown ? ask('A sum first. Then the Career door leads to small ads, bills and rust.', () => { ctx.host.privateer.turn(true); ctx.toast('The Career door leads somewhere else now'); }, 'Not today')
      : { label: 'Grown-up career', help: 'For people who pay for their own petrol: buy an old car, mend it, and keep the receipts. The normal career stays exactly as it is.', value: () => onOff(ctx.host.privateer.on), step: () => flip(), act: () => flip() };
    const flip = () => { if (ctx.host.privateer.on) ctx.host.privateer.turn(false); else { this.grown = true; this.armed = false; sum = [digit(6, 4), digit(7, 3)]; guess = 10; } this.rebuildGame(); };
    const reset = (): FormRow => !this.armed
      ? { label: 'Wipe everything', help: `Clears every time, medal, coin and cup, and the cars that came with them. Your options stay.${ctx.host.privateer.on ? ' So does the grown-up career: it starts over at its own desk.' : ''}`, act: () => { this.armed = true; this.grown = false; sum = [digit(6, 4), digit(7, 3)]; guess = 10; this.rebuildGame(); } }
      : { label: `${sum[0]} + ${sum[1]} =`, help: 'Ask a grown-up! The right number wipes everything.', value: () => String(guess), step: d => { guess = Math.min(20, Math.max(0, guess + d)); },
        act: () => { this.armed = false; const right = guess === sum[0]! + sum[1]!; if (right) ctx.host.resetProgress(); ctx.toast(right ? 'Everything wiped' : 'Nothing has been wiped'); this.rebuildGame(); } };
    // only on the page where new things are tried first
    const lend = (): FormRow => { const { purse, privateer } = ctx.host, got = () => { ctx.host.sound('coin'); this.tabs[3].form.update(); }; return privateer.on
      ? { label: 'Another £5,000', help: 'Only on this test page: for looking at dear cars and parts today. Press again for more.', value: () => `${pounds(privateer.book.money)} now`, act: () => { privateer.book.tin(); got(); } }
      : { label: 'Another 100 coins', help: 'Only on this test page: for driving every car today. Press again for more.', value: () => `${purse.coins} now`, act: () => { purse.lend?.(); got(); } }; };
    const spoil: FormRow = { label: 'The secret cars', help: 'Only on this test page, and it spoils the surprise. In the game itself they have to be won.', value: () => ([...CARS, CROSS_PRIZE].every(id => !WON.has(`car:${id}`) || ctx.host.purse.has(`car:${id}`)) ? 'Yours' : 'Unwrap them'), act: () => { ctx.host.purse.spoil?.(); ctx.host.sound('coin'); this.tabs[3].form.update(); } };
    const controller: FormRow = { label: 'Controller', help: 'See what the game makes of yours, or show it a new one: a steering wheel, for example.', act: () => ctx.open('pad', true) };
    // nobody changes cars in the middle of a run
    this.gameRows = () => [...ctx.racing() ? [] : [garage, real], ...ctx.host.pad ? [controller] : [], ...ctx.racing() ? [] : [grown()], ...ctx.host.purse.lend ? [lend()] : [], ...ctx.host.purse.spoil && !ctx.host.privateer.on && !ctx.racing() ? [spoil] : [], reset()];
    this.tabs = [
      { name: 'Picture', form: new Form(ctx, picture) },
      { name: 'Driving', form: new Form(ctx, driving) },
      { name: 'Sound', form: new Form(ctx, sound) },
      { name: 'Game', form: new Form(ctx, this.gameRows()) },
    ];
    const bar = h('div', 'foc-tabs rise');
    this.tabs.forEach((t, i) => {
      const b = h('button', 'foc-tab', t.name); b.type = 'button';
      b.addEventListener('click', () => this.show(i));
      this.tabEls.push(b); bar.appendChild(b);
    });
    this.prompts = new Prompts(ctx);
    this.el = h('div', 'foc-screen foc-page foc-options', h('div', 'foc-shade left'),
      h('div', 'foc-safe', pageHead('Options'), h('div', 'col', bar, this.holder), this.sample.el, this.prompts.el));
    this.show(0);
    this.refresh();
  }
  private gameRows: () => FormRow[];
  private rebuildGame(): void {
    const idx = this.tabs[3].form.index;
    this.newGame();
    this.tabs[3].form.focus(idx, false);
    this.show(3);
  }
  private newGame(): void { this.tabs[3].form = new Form(this.ctx, this.gameRows()); }
  private show(i: number): void {
    const n = this.tabs.length;
    this.tab = (i + n) % n;
    this.tabEls.forEach((b, k) => toggle(b, 'on', k === this.tab));
    clear(this.holder);
    const f = this.tabs[this.tab].form;
    f.update();
    add(this.holder, [f.el, f.note]);
    toggle(this.el, 'driving', this.tab === 1);
    if (this.tab === 1) this.sample.show(this.ctx.settings(), this.installed?.()); else this.sample.hide();
  }
  leave(): void { this.sample.hide(); }
  refresh(): void {
    this.prompts.set([{ nav: 'left', label: 'Change' }, { nav: 'tabL', label: 'Page' }, { nav: 'tabR', label: 'Page' }, { nav: 'back', label: 'Back' }]);
  }
  enter(): void { this.armed = this.grown = false; this.newGame(); this.show(this.tab); this.tabs.forEach(t => t.form.update()); }
  nav(input: NavInput): void {
    if (input === 'tabL' || input === 'tabR') { this.ctx.host.sound('move'); this.show(this.tab + (input === 'tabL' ? -1 : 1)); return; }
    if (this.tabs[this.tab].form.nav(input)) return;
    if (input === 'back') { this.ctx.host.sound('back'); this.ctx.back(); }
  }
}

// ------------------------------------------------------------------------------------------------ random stage

const WORDS_A = ['misty', 'golden', 'quiet', 'wild', 'frosty', 'dusty', 'mossy', 'bright', 'windy', 'sleepy', 'stormy', 'sunny', 'brave', 'silver', 'amber', 'hidden'];
const WORDS_B = ['fox', 'owl', 'stag', 'hare', 'otter', 'pine', 'birch', 'tarn', 'ridge', 'ford', 'heron', 'badger', 'crest', 'glen', 'moose', 'lynx'];
const LENGTHS = [3000, 5000, 8000, 12000];
const LENGTH_NAME = ['Short', 'Medium', 'Long', 'Very long'];
const DIFFS = [0.1, 0.3, 0.5, 0.7, 0.9];

export function rollCode(): string {
  const r = new Uint32Array(3);
  crypto.getRandomValues(r);
  return `${WORDS_A[r[0] % WORDS_A.length]} ${WORDS_B[r[1] % WORDS_B.length]} ${10 + (r[2] % 90)}`;
}

export class RandomScreen implements Screen {
  readonly el: HTMLElement;
  private form: Form;
  private prompts: Prompts;
  private map: RouteMap;
  private name = h('div', 'name foc-shadow');
  private facts = h('div', 'foc-label');
  private code = rollCode();
  private placeIdx = -1; // -1 = surprise me
  private len = 1;
  private diff = 2;
  private spec: StageSpec | null = null;
  private serial = 0;
  private timer = 0;
  private go: FormRow = { label: 'Drive it', gap: true, act: () => { if (this.spec) this.start(this.spec); } };
  /** `taking`: it is chosen for the lobby, and not driven at once */
  constructor(private ctx: Ctx, private start: (spec: StageSpec) => void, private taking: () => boolean = () => false) {
    const rows: FormRow[] = [
      { label: 'Code', help: 'Any words will do. The same words always make the same road, on any machine.',
        input: { get: () => this.code, set: v => { this.code = v; this.changed(); }, max: 24 } },
      { label: 'Roll a new one', help: 'Let the dice choose the words.', act: () => { this.code = rollCode(); this.changed(); } },
      { label: 'Place', gap: true, value: () => (this.placeIdx < 0 ? 'Surprise me' : PLACE_NAME[RANDOM[this.placeIdx]]),
        step: d => { this.placeIdx = ((this.placeIdx + 1 + d + RANDOM.length + 1) % (RANDOM.length + 1)) - 1; this.changed(); } },
      { label: 'Length', value: () => `${LENGTH_NAME[this.len]} \u00b7 ${distance(LENGTHS[this.len], ctx.settings().units)}`,
        step: d => { this.len = (this.len + d + LENGTHS.length) % LENGTHS.length; this.changed(); } },
      { label: 'Road', help: 'From wide and flowing to narrow, twisty and bumpy.', value: () => difficultyWord(DIFFS[this.diff]),
        step: d => { this.diff = Math.min(DIFFS.length - 1, Math.max(0, this.diff + d)); this.changed(); } },
      this.go,
    ];
    this.form = new Form(ctx, rows);
    this.prompts = new Prompts(ctx);
    this.map = new RouteMap();
    this.el = h('div', 'foc-screen foc-page foc-random', h('div', 'foc-shade wide'),
      h('div', 'foc-safe', pageHead('Race / Random stage'),
        h('div', 'col narrow', h('div', 'foc-h2 title rise', 'Random stage'), this.form.el, this.form.note),
        h('div', 'side rise', this.facts, this.name, this.map.el),
        this.prompts.el));
    this.refresh();
  }
  get typing(): boolean { return this.form.typing; }
  place(): PlaceId | null { return this.spec ? this.spec.place : null; }
  refresh(): void { this.prompts.set([{ nav: 'ok', label: 'Choose' }, { nav: 'left', label: 'Change' }, { nav: 'back', label: 'Back' }]); }
  enter(): void { this.go.label = this.taking() ? 'Take it' : 'Drive it'; this.form.focus(1, false); this.changed(); }
  private changed(): void {
    this.form.update();
    const place = this.placeIdx < 0 ? undefined : RANDOM[this.placeIdx];
    let spec: StageSpec;
    try { spec = this.ctx.host.randomStage(this.code.trim().toLowerCase() || 'flat over crest', place, LENGTHS[this.len], DIFFS[this.diff]); }
    catch { return; }
    this.spec = spec;
    this.name.textContent = spec.name;
    this.facts.textContent = `${PLACE_NAME[spec.place]}  \u00b7  ${distance(spec.length, this.ctx.settings().units)}  \u00b7  ${difficultyWord(spec.difficulty)}`;
    const mine = ++this.serial;
    this.map.clear();
    clearTimeout(this.timer);
    // wait until the player stops changing things before asking for a road
    this.timer = window.setTimeout(() => {
      this.ctx.consider(spec); this.ctx.host.preview(spec).then(p => { if (mine === this.serial) this.map.draw(p, true); }, () => { /* no map is fine */ });
    }, 220);
  }
  nav(input: NavInput): void {
    if (this.form.nav(input)) return;
    if (input === 'back') { this.ctx.host.sound('back'); this.ctx.back(); }
  }
}

// ------------------------------------------------------------------------------------------------ garage

/** Paint that looks right on a rally car: a few strong period colours, off-whites and darks. No real team's scheme. */
const PAINTS = ['#f4f2ec', '#c9cdd1', '#17191c', '#c8231d', '#f0641e', '#f6b500', '#2f9e4a', '#0f4d3a', '#10909c', '#1c4fc0', '#14245c', '#5d2a6e', '#e0608e'];
const SCHEMES: { name: string; primary: string; secondary: string; accent: string }[] = [
  { name: 'Works blue', primary: '#1c4fc0', secondary: '#f4f2ec', accent: '#f6b500' },
  { name: 'Forest', primary: '#0f4d3a', secondary: '#f4f2ec', accent: '#f6b500' },
  { name: 'Pillar box', primary: '#c8231d', secondary: '#f4f2ec', accent: '#17191c' },
  { name: 'Sunflower', primary: '#f6b500', secondary: '#17191c', accent: '#c8231d' },
  { name: 'Polar', primary: '#f4f2ec', secondary: '#1c4fc0', accent: '#c8231d' },
  { name: 'Midnight', primary: '#17191c', secondary: '#c9cdd1', accent: '#f0641e' },
  { name: 'Kingfisher', primary: '#10909c', secondary: '#f4f2ec', accent: '#f0641e' },
  { name: 'Marmalade', primary: '#f0641e', secondary: '#f4f2ec', accent: '#14245c' },
];

/** the three metals of the car that is made of them, drawn as little polished discs */
const METALS = [
  'radial-gradient(circle at 34% 28%, #fff8cf, #f3c343 46%, #9c6410)',
  'radial-gradient(circle at 34% 28%, #ffffff, #c5cacf 46%, #646c73)',
  'radial-gradient(circle at 34% 28%, #ffdcb8, #c9783c 46%, #6a3513)',
];
const METAL_NAME = ['Gold', 'Silver', 'Bronze'];

/** the first two rows */ const FOR = 0, CAR = 1;
export class GarageScreen implements Screen {
  private door: HTMLElement;
  readonly el: HTMLElement;
  private form!: Form;
  private prompts: Prompts;
  private purse: PurseTag;
  private col = h('div', 'col');
  private side = h('div', 'side');
  private shown = '';
  private open = false;
  /** the last car that is really the player's: whoever leaves while looking at another one drives this one */
  private last: CarId = 'vesper';
  private covered = false;
  private cover(on = false): void {
    if (on === this.covered) return;
    this.covered = on;
    this.form.focus(this.form.index, false);
    this.ctx.host.machine?.(on ? 'stilts' : null, on);
  }
  /** what for: a car that may not go to a road is not offered for it */
  private kind: RaceKind = 'rally';
  constructor(private ctx: Ctx) {
    this.prompts = new Prompts(ctx); this.purse = new PurseTag(ctx);
    this.door = shedDoor(ctx);
    this.el = h('div', 'foc-screen foc-page foc-garage', h('div', 'foc-shade left'),
      h('div', 'foc-safe', pageHead('Race / Garage', this.purse.el), this.door, this.col, this.side, this.prompts.el));
    this.refresh();
  }
  private mine(id = this.ctx.settings().car): boolean { return this.ctx.host.purse.has(`car:${id}`); }
  private take(id: CarId): void {
    const { ctx } = this; if (id === ctx.settings().car) return;
    this.cover();
    const kept = this.mine(id) && ctx.bound() !== 'any'; ctx.change(x => { x.car = id; if (kept) x.taken[this.kind] = id; }); // the mountain takes anything, and neither memory is touched
    if (CAR_SPEC[id].paint !== 'colours') ctx.host.sound('medal'); // the golden ones arrive with a little fanfare
    if (this.mine()) this.last = id;
    this.doors(!!CAR_SPEC[id].doors); this.showCar();
  }
  cheat(what: ShedCar | 'all'): void {
    this.cover();
    const { ctx } = this, car = what === 'all' ? SHED.find(id => !this.mine(id)) ?? 'runnerbean' : what;
    const got = !this.mine(car) && ctx.host.shed!.open(what);
    if (what === 'all' && cheatRose(ctx, true)) return;
    ctx.change(x => { x.car = x.taken[this.kind] = car; }); this.last = car;
    ctx.host.sound(got ? 'prize' : 'select'); this.fill(CAR); this.showCar();
    if (got) { this.side.appendChild(trickPic('wink')); ctx.host.reveal?.(car); }
  }
  /** the other kind of race, and the car taken last for it */
  private turn(): void {
    if (this.mine()) this.ctx.change(x => { x.taken[this.kind] = x.car; }); this.kind = this.kind === 'rally' ? 'cross' : 'rally';
    const cars = this.ctx.cars(this.kind), last = this.ctx.settings().taken[this.kind]; this.take(cars.includes(last) && this.mine(last) ? last : cars.find(id => this.mine(id)) ?? cars[0]!); this.fill(FOR); this.showCar();
  }
  private pay(): void {
    const { ctx } = this, { car } = ctx.settings(), { host } = ctx;
    if (!host.purse.buy(`car:${car}`)) { host.sound('penalty'); ctx.toast(`${PRICE.get(`car:${car}`)! - host.purse.coins} more coins`); return; }
    this.last = car; ctx.change(x => { x.taken[this.kind] = car; }); this.purse.update(); host.sound('prize'); this.fill(CAR); this.showCar();
  }
  /** the rows, for what the player has just now */
  private fill(at = this.form?.index ?? CAR): void {
    const self = this, { ctx } = this, L = () => liveryOf(ctx.settings()), own = (x: Settings) => x.cars[x.car], spec = () => CAR_SPEC[ctx.settings().car] ?? CAR_SPEC.vesper;
    const not = (kind: 'colours' | 'metals' | 'gold') => () => this.covered || spec().paint !== kind || !this.mine(), locked = () => !this.mine();
    const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
    const cars = ctx.cars(this.kind), shed = () => !!spec().shed, word = () => machineWord(ctx.settings().car).toLowerCase();
    const works = () => { const { car, cars } = ctx.settings(); return monster(car) ? team(car, cars[car].body) : spec().works; };
    const schemes = () => [{ name: 'Team', ...works() }, ...SCHEMES], schemeIndex = () => schemes().findIndex(p => same(p.primary, L().primary) && same(p.secondary, L().secondary) && same(p.accent, L().accent));
    const metals: readonly string[] = METAL_PAINT.filter((_, i) => ctx.host.purse.has(`paint:${i as 0 | 1 | 2}`)), all: readonly string[] = METAL_PAINT;
    const paint = (label: string, key: 'primary' | 'secondary' | 'accent', help: string): FormRow => ({
      get label() { return key === 'primary' && monster(ctx.settings().car) ? 'Colour' : label; }, help, hidden: not('colours'), swatches: { colours: [...PAINTS, ...metals], look: c => METALS[all.indexOf(c)] ?? c, cls: metals.length ? 'many' : '', current: () => L()[key], pick: c => ctx.change(x => { own(x).paint[key] = c; }) },
    });
    this.form = new Form(ctx, [
      { label: 'For', hidden: () => !!ctx.bound(), get help() { return self.kind === 'cross' ? ctx.host.rxwc.won ? 'Your gold has opened the gate. Rally cars may race here too.' : 'Cars for the circuits. Win the RXWC to bring your rally cars.' : ctx.host.rwc.won ? 'Your gold has opened the gate. Rallycross cars may rally too.' : 'Cars for the rallies. Win the RWC to bring your rallycross cars.'; },
        value: () => (this.kind === 'cross' ? 'Rallycross' : 'Rallies'), step: () => this.turn() },
      { get label() { return machineWord(ctx.settings().car); }, help: 'Take the one you like best.',
        marks: { cls: cars.map(id => (this.mine(id) ? CAR_SPEC[id].paint === 'colours' ? 'dot' : 'star gold' : 'lock') + (inShed(id) ? ' shed' : '')), current: () => cars.indexOf(ctx.settings().car), pick: i => this.take(cars[i]!) },
        step: d => this.take(cycle(cars, ctx.settings().car, d)) },
      { label: 'Co-driver', hidden: () => ctx.settings().car !== 'piggyback' && ctx.settings().car !== 'soletrader' || locked(), help: 'The same person calls the corners in your other cars.',
        value: () => {
          const { coDriver: who, car } = ctx.settings();
          if (car === 'soletrader') return who === 'off' ? 'Quiet' : CO_DRIVER[who].name;
          return who === 'off' ? 'Nobody' : CO_DRIVER[who].name + ', ' + ONESIE[who].animal;
        },
        step: d => { changeReader(ctx, d); if (ctx.settings().car === 'piggyback') this.dress(); } },
      { label: 'Body', hidden: () => !monster(ctx.settings().car) || locked(), get help() { return self.covered ? '' : 'Try another body.'; },
        value: () => this.covered ? 'Under cover' : bodyFor(ctx.settings().car, own(ctx.settings()).body)?.name ?? '',
        step: d => {
          const { car, cars } = ctx.settings(); if (!monster(car)) return;
          const list = rack(car), current = bodyFor(car, this.covered ? 'matador' : cars[car].body)!;
          let next = cycle(list, current, d);
          if (next.id === 'matador' && !ctx.host.purse.has('car:moonster')) {
            if (underCover(ctx.host)) { this.cover(true); this.showCar(); return; }
            next = cycle(list, next, d);
          }
          this.cover();
          const match = schemeIndex() === 0;
          ctx.change(x => { const truck = x.cars[car]; truck.body = next.id; if (match) truck.paint = { ...team(car, next.id) }; });
          this.showCar();
        } },
      { label: 'Cheat', hidden: () => !this.covered && (!shed() || !locked()), help: 'Go on. Nobody is looking.', act: () => this.covered ? cheatRose(ctx, true) : this.cheat(ctx.settings().car as ShedCar) },
      { get label() { return `Buy this ${word()}`; }, hidden: () => shed() || !locked(), get help() { return spec().bike ? 'It is yours for good, on every road and round every circuit.' : isTruck(ctx.settings().car) ? 'It is yours for good, on every rally road and in Dust Run.' : self.where(ctx.settings().car) ? 'Or win it. Every cup brings a new car.' : 'It is yours for good.'; }, value: () => coins(PRICE.get(`car:${ctx.settings().car}`) ?? 0), act: () => this.pay() },
      { get label() { return `Set up the ${word()}`; }, hidden: () => shed() || locked(), help: 'Tyres, springs and gears. A thumbs-up shows what the next stage likes.', value: () => fitWords(own(ctx.settings()).fit), act: () => ctx.open('setup', true) },
      { label: 'Stickers', hidden: () => locked() || !stickers(ctx.settings().car), help: 'Racing stripes, flames, bananas \u2026 and worse.', value: () => wrapWord(own(ctx.settings()).wrap), act: () => ctx.open('stickers', true) },
      { label: 'Paint', gap: true, hidden: not('colours'), help: 'Ready-made paint jobs. Change any colour below to make your own.',
        value: () => schemes()[schemeIndex()]?.name ?? 'Your own',
        step: d => { const all = schemes(), i = schemeIndex(), { primary, secondary, accent } = all[((i < 0 ? Math.min(d, 0) : i + d) + all.length) % all.length]!; ctx.change(x => { own(x).paint = { primary, secondary, accent }; }); } },
      paint('Body', 'primary', 'The main colour.'),
      paint('Stripes', 'secondary', 'The second colour.'),
      paint('Details', 'accent', 'The small flashes of colour.'),
      { label: 'Main metal', gap: true, hidden: not('metals'), help: 'The metal that covers most of the car. The other two share the rest.',
        swatches: { colours: METALS, cls: 'metal', current: () => METALS[ctx.settings().metal] ?? METALS[0], name: () => METAL_NAME[ctx.settings().metal] ?? METAL_NAME[0],
          pick: c => ctx.change(x => { x.metal = Math.max(0, METALS.indexOf(c)) as 0 | 1 | 2; }) } },
      { label: 'Paint', gap: true, hidden: not('gold'), help: 'Gold all over. There is nothing to paint on this one.', value: () => 'Solid gold' },
      { label: 'Doors', hidden: () => !spec().doors, help: 'Up, of course. They close before you drive.', value: () => (this.open ? 'Up' : 'Down'), step: () => this.doors(!this.open) },
      { label: 'Start number', gap: true, hidden: () => locked() || this.covered, get help() { return ctx.settings().car === 'soletrader' ? 'Chiselled into the slab at the back.' : ctx.settings().car === 'piggyback' ? 'On the co-driver’s back.' : motorbike(ctx.settings().car) ? 'On both sides.' : word() === 'car' ? 'Painted on the doors and the roof.' : 'Pick a number from 1 to 99.'; }, value: () => String(L().number),
        step: d => ctx.change(x => { x.number = ((x.number - 1 + d + 99) % 99) + 1; }) },
    ]);
    clear(this.col); add(this.col, [h('div', 'foc-h2 title rise', 'Garage'), this.form.el, this.form.note]); this.form.focus(at, false);
  }
  private face = h('span', 'badge');
  private line = h('p', 'line');
  private dress() {
    const who = this.ctx.settings().coDriver;
    this.face.replaceChildren(trickPic('piggyback', who));
    this.line.textContent = who === 'off' ? 'A very quiet pig.' : ONESIE[who].line;
  }
  /** the name plate beside the car: maker, name and the one line from the contract. The golden cars get gold lettering and a star; under a car still to be won stands how */
  private showCar(): void {
    const { car: id, cars } = this.ctx.settings(), mine = this.mine(), board = mine && id === 'piggyback', body = mine && monster(id) && bodyFor(id, cars[id]?.body);
    if (this.covered) {
      this.shown = '';
      this.side.replaceChildren(h('div', 'show flowers rise', h('div', 'who', h('div', 'foc-label foc-shadow maker', 'Under cover')),
        stems(this.ctx.host)));
      return;
    }
    if (board) this.dress();
    toggle(this.el, 'full', board || !!body || mine && (id === 'soletrader' || !!CAR_SPEC[id].doors && CAR_SPEC[id].paint === 'colours')); const won = mine && !forFun(id) ? this.ctx.host.medals?.count(id) ?? [0, 0, 0] : [0, 0, 0], key = id + mine + won + (body ? body.id : '');
    if (key === this.shown) return;
    this.shown = key; this.refresh();
    const sp = CAR_SPEC[id] ?? CAR_SPEC.vesper, gold = sp.paint !== 'colours', where = this.where(id);
    const el = h('div', 'show rise' + (gold ? ' gold' : board ? ' fun reader' : inShed(id) ? ' fun' : ''),
      h('div', 'who', h('div', 'foc-label foc-shadow maker', sp.maker), gold && h('div', 'tag', icon('star'), 'Golden supercar')), h('div', id === 'candles' || id === 'bog' ? 'name long' : 'name', sp.name), board ? this.face : h('div', 'rule'), board ? this.line : h('p', 'line', body && body.line || sp.line),
      won.some(Boolean) && h('div', 'won', ...(['gold', 'silver', 'bronze'] as const).flatMap((m, i) => won[i] ? [medalDisc(m, undefined, motorbike(id) ? 'bike' : 'car') as unknown as HTMLElement, h('span', '', String(won[i]))] : [])),
      !mine && inShed(id) && h('div', 'get', icon('lock'), deed(id, this.ctx.host.shed!)),
      !mine && where && h('div', 'get', trophy(0), `Win the ${where}`, h('i', '', 'or'), coin(), String(PRICE.get(`car:${id}`))));
    clear(this.side);
    this.side.appendChild(el);
  }
  private doors(open: boolean): void { this.open = open; this.ctx.host.doors?.(open); }
  refresh(): void { showDoor(this.ctx, this.door); this.prompts.set([{ nav: 'left', label: 'Change' }, { nav: 'ok', label: this.ctx.settings().car === 'soletrader' ? 'Run!' : 'Rev it!', hold: { key: 'R', button: 'go', press: on => this.ctx.host.rev?.(on) } }, { nav: 'tabR', label: 'Horn' }, { nav: 'back', label: 'Done' }]); }
  enter(): void { this.cover(); const { car, taken } = this.ctx.settings(), bound = this.ctx.bound(), was = (kind: RaceKind) => taken[kind] === car && this.ctx.cars(kind).includes(car); this.kind = bound && bound !== 'any' ? bound : /* what it was taken for last, if it may go there; when that says nothing, or both, what it was made for */ was('cross') !== was('rally') ? was('cross') ? 'cross' : 'rally' : CAR_SPEC[car].cross ? 'cross' : 'rally'; if (this.mine()) this.last = car; else if (isTruck(car)) this.last = FIRST_TRUCK; /* it was picked on the page of Dust Run */ this.doors(!!CAR_SPEC[this.ctx.settings().car]?.doors); this.purse.update(); this.fill(); this.showCar(); }
  leave(): void { this.cover(); if (!this.mine()) this.ctx.change(x => { x.car = this.last; }); }
  /** in the row of dots nothing is written: the car is what it is about */
  says(): string[] { const { car } = this.ctx.settings(), where = this.where(car); return this.form.index !== CAR ? pointed(this.el) : [machineWord(car), CAR_SPEC[car].name, ...!this.mine() && where ? [`Win the ${where}!`] : []]; }
  /** which cup it comes with */
  private where(id: CarId): string | undefined { const cup = cupOf(id); return cup ? CUP_NAME[cup] : wonIn(id)?.rally.name; }
  nav(input: NavInput): void {
    if (input === 'tabL' && this.door.style.display !== 'none') { this.ctx.host.sound('select'); this.ctx.open('shed', true); return; }
    if (input === 'tabR') { this.ctx.host.honk?.(inShed(this.ctx.settings().car) ? 'own' : undefined); return; }
    if (this.form.nav(input)) return;
    if (input === 'back') { this.ctx.host.sound('back'); this.ctx.back(); }
  }
}

// ------------------------------------------------------------------------------------------------ how to drive

/** what it is, on a controller with these signs, on the keyboard, on the screen. 'plain': somebody has shown the game a controller of their own */
const CONTROLS: [string, (signs: PadSigns) => Child[], string, string][] = [
  ['Steer \u00b7 Look aside', k => [k === 'plain' ? 'As you showed it' : 'Left stick \u00b7 Right stick'], 'Arrow keys or A D', 'Slide your left thumb'],
  ['Go', k => [k === 'plain' ? 'As you showed it' : 'Right trigger'], 'Up arrow or W', 'Right pedal'],
  ['Brake', k => [k === 'plain' ? 'As you showed it' : 'Left trigger'], 'Down arrow or S', 'Left pedal'],
  ['Handbrake', k => [padKey(k, 'hand')], 'Space', 'Handbrake button'],
  ['Gears', k => [padKey(k, 'gearDown'), 'down', padKey(k, 'gearUp'), 'up'], 'Z down \u00b7 X up', 'Automatic'],
  ['Camera \u00b7 Look back', k => [padKey(k, 'camera'), '\u00b7', padKey(k, 'look')], 'C \u00b7 V', 'Camera button'],
  ['Horn', k => [padKey(k, 'horn')], 'B', 'Horn button'],
  ['Back on the road', k => [padKey(k, 'road')], 'R', 'Reset button'],
  ['Pause \u00b7 Photo', k => [padKey(k, 'menu'), k !== 'plain' && '\u00b7 D-pad up'], 'Esc \u00b7 P', 'Pause button'],
  ['Hide display \u00b7 Full screen', () => ['\u2013'], 'H \u00b7 F', '\u2013'],
];
const PEDALS: Record<string, (typeof CONTROLS)[number]> = {
  Go: ['Pedal in turn', k => [padKey(k, 'brake'), 'then', padKey(k, 'go')], 'S then Up arrow', 'Left shoe then right'],
  Brake: ['Brake', () => ['Both triggers'], 'Both keys', 'Both shoes'],
  Handbrake: ['Brake lever', k => [padKey(k, 'hand')], 'Space', 'Brake button'],
  Gears: ['Gears', () => ['Automatic'], 'Automatic', 'Automatic'],
  Horn: ['Cushion', k => ['Hold', padKey(k, 'horn')], 'Hold B or L', 'Hold the horn'],
};
/** instead of the horn alone, for whoever has chosen a car with a spoiler that moves: another row would not fit on a telephone */
const SPOILER: (typeof CONTROLS)[number] = ['Horn \u00b7 Spoiler', k => [padKey(k, 'horn'), k !== 'plain' && '\u00b7 Press left stick'], 'B \u00b7 L', 'Horn button'];
const FAN: (typeof CONTROLS)[number] = ['Horn \u00b7 Fan (hold: off)', SPOILER[1], SPOILER[2], SPOILER[3]];

/** instead of the handbrake, which nobody has on the drag strip */
const NEXT: (typeof CONTROLS)[number] = ['Next gear', k => [padKey(k, 'hand')], 'Space', 'Handbrake button'], CHUTE: (typeof CONTROLS)[number] = ['Next gear \u00b7 Parachute', NEXT[1], NEXT[2], NEXT[3]];

function sample(kind: PaceNote['kind'], dir?: 'L' | 'R', grade?: number, mods: PaceNote['mods'] = []): PaceNote {
  return { s: 0, apex: 0, kind, dir, grade, mods, gap: 0, into: false, text: '', voice: [] };
}

export class HowToScreen implements Screen {
  readonly el: HTMLElement;
  private prompts: Prompts;
  private tab = 0;
  private tabEls: HTMLElement[] = [];
  private pages: HTMLElement[];
  private cols = h('div', 'cols rise');
  constructor(private ctx: Ctx, private riding?: () => CarId | undefined, /** the race that waits is one down the drag strip */ private straight?: () => boolean) {
    const signs = h('div', 'signs');
    const one = (n: PaceNote, name: string, text: string) => signs.appendChild(h('div', 'sign', noteSign(n), h('b', '', name), h('span', '', text)));
    one(sample('corner', 'R', 6), '6', 'Flat out');
    one(sample('corner', 'R', 5), '5', 'Fast');
    one(sample('corner', 'R', 4), '4', 'Lift off');
    one(sample('corner', 'R', 3), '3', 'Brake');
    one(sample('corner', 'R', 2), '2', 'Slow');
    one(sample('corner', 'R', 1), '1', 'Very slow');
    one(sample('corner', 'R', 0), 'Hairpin', 'Nearly stop');
    one(sample('crest'), 'Crest', 'Over a hill');
    one(sample('jump'), 'Jump', 'The car will fly');
    one(sample('dip'), 'Dip', 'Down and up');
    one(sample('water'), 'Water', 'Splash');
    one(sample('corner', 'L', 3, ['tightens']), 'Tightens', 'Gets sharper');
    one(sample('corner', 'L', 4, ['dontcut']), 'Don\u2019t cut', 'Rock inside');
    one(sample('caution'), 'Caution', 'Take care');
    const legend = h('p', 'lede rise', 'The signs at the top of the screen show the road ahead. The more the arrow bends, the slower the corner. ');
    const tone = (c: string, t: string) => { const b = h('b', '', t); b.style.color = c; return b; };
    add(legend, [tone(TONE.go, 'Green'), ' keep going, ', tone(TONE.easy, 'yellow'), ' lift off, ', tone(TONE.slow, 'orange'), ' brake, ', tone(TONE.stop, 'red'), ' brake hard.']);
    this.pages = [h('div', 'sheet', h('div', 'foc-tabs-slot'), legend, signs), h('div', 'sheet', h('div', 'foc-tabs-slot'), this.cols)];
    const bar = h('div', 'foc-tabs rise');
    ['The signs', 'The controls'].forEach((t, i) => {
      const b = h('button', 'foc-tab', t); b.type = 'button';
      b.addEventListener('click', () => this.show(i));
      this.tabEls.push(b); bar.appendChild(b);
    });
    this.bar = bar;
    this.prompts = new Prompts(ctx);
    this.holder = h('div', '');
    this.el = h('div', 'foc-screen foc-page foc-howto', h('div', 'foc-shade full'),
      h('div', 'foc-safe', pageHead('How to drive'), this.holder, this.prompts.el));
    this.show(0);
    this.refresh();
  }
  private bar: HTMLElement;
  private holder: HTMLElement;
  private show(i: number): void {
    this.tab = (i + 2) % 2;
    this.tabEls.forEach((b, k) => toggle(b, 'on', k === this.tab));
    clear(this.holder);
    const page = this.pages[this.tab];
    page.firstElementChild!.appendChild(this.bar);
    this.holder.appendChild(page);
  }
  refresh(): void {
    this.prompts.set([{ nav: 'tabL', label: 'Page' }, { nav: 'tabR', label: 'Page' }, { nav: 'back', label: 'Back' }]);
    const { cols, ctx } = this, car = this.riding?.() ?? ctx.settings().car, { pops, fan } = CAR_SPEC[car];
    const truck = monsterFrame(car), fuel = isDragster(car), word = inShed(car) && !fuel || car === 'moonster' ? trickWord(ctx, car) : '';
    const horn: (typeof CONTROLS)[number] | null = word ? [word, k => [padKey(k, 'horn')], truck ? 'B' : 'B · L', word] : DIAL.includes(car) ? FAN : pops && !fan ? SPOILER : null;
    clear(cols); toggle(cols, 'pedals', car === 'secondwind'); toggle(cols, 'truck', truck);
    const controls = CONTROLS.slice();
    if (truck) controls.splice(1, 0, ['Rear steering', () => ['L3, then right stick'], 'L, then J or K', 'Tap the wheels']);
    for (const head of ['', 'Controller', 'Keyboard', 'Touch']) cols.appendChild(h('div', 'hd foc-label sig', head));
    for (const row of controls) {
      const [what, pad, keys, touch] = car === 'secondwind' ? PEDALS[row[0]] ?? row : row[0] === 'Horn' && horn ? horn : row[0] === 'Handbrake' && fuel ? CHUTE : row[0] === 'Handbrake' && this.straight?.() ? NEXT : row;
      add(cols, [h('div', 'what', what), h('div', 'pad', ...pad(ctx.signs)), h('div', '', keys), h('div', '', touch)]);
    }
  }
  nav(input: NavInput): void {
    if (input === 'tabL' || input === 'tabR' || input === 'left' || input === 'right' || input === 'ok') { this.ctx.host.sound('move'); this.show(this.tab + 1); }
    else if (input === 'back') { this.ctx.host.sound('back'); this.ctx.back(); }
  }
}

export { s, svg };
