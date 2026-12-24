/** Title, main menu, pause, options, random stage, garage, how to drive. */

import { CAR_SPEC, GARAGE, PLACES, liveryOf, type AssistLevel, type CameraMode, type CarId, type PaceNote, type PlaceId, type Quality, type Settings, type StageSpec } from '../contracts.ts';
import type { NavInput } from './types.ts';
import { BigList, Form, Prompts, cycle, pageHead, type Ctx, type FormRow, type Screen } from './core.ts';
import { css } from './css.ts';
import { add, clear, h, s, svg, toggle } from './dom.ts';
import { HELP_LINE, HELP_NAME, PLACE_NAME, difficultyWord, distance, helpStep } from './format.ts';
import { canFill, isFull, toggleFull } from './fullscreen.ts';
import { TONE, icon, logotype, noteSign, noteWords } from './glyphs.ts';
import { RouteMap } from './route.ts';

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
.foc-menu .body { position: absolute; left: 0; top: 50%; transform: translateY(-46%); }
.foc-menu .mine { position: absolute; right: 0; bottom: 0; text-align: right; pointer-events: auto; padding: 14u 0 0 40u; }
.foc-menu .mine .name { font: 600 84u/1 'FOC Cond', sans-serif; letter-spacing: .012em; text-transform: uppercase; margin-top: 8u; transition: color .2s; }
.foc-menu .mine:hover .name { color: var(--sig); }
.foc-menu .mine.gold .name { background: linear-gradient(100deg, #b97a1b, #f3c64f 34%, #fff8d2 52%, #e2a53a 78%); -webkit-background-clip: text; background-clip: text; color: transparent; text-shadow: none; }
.foc-menu .share { position: absolute; right: 0; top: 0; --claude-color: #f3f0e8; --claude-background: rgba(10,12,13,.72); --claude-radius: 4px; --claude-height: 40px; }
.foc-who .ask { margin: 0 0 26u 40u; font: 600 40u/1 'FOC Cond', sans-serif; letter-spacing: .16em; text-transform: uppercase; color: var(--sig); }
.foc-who .foc-blurb { margin-bottom: 0; min-height: 0; max-width: 1100u; color: var(--ink); }
.foc-who .later { margin: 12u 0 0 40u; color: var(--dim); font-size: 25u; }
.foc-pause .body { position: absolute; left: 0; top: 150u; }
.foc-pause .clock { position: absolute; right: 0; top: 150u; text-align: right; }
.foc-pause .clock .t { font: 600 120u/1 'FOC Cond', sans-serif; margin-top: 12u; }

/* ---------- options, random, garage */
.foc-page .col { position: absolute; left: 0; top: 112u; width: 900u; }
.foc-page .col.narrow { width: 780u; }
.foc-page .title { margin: 6u 0 30u; }
.foc-page .side { position: absolute; left: 1010u; right: 0; top: 150u; bottom: 90u; }
.foc-garage .side { pointer-events: none; top: 104u; }
.foc-garage .show .who { display: flex; align-items: center; gap: 26u; height: 46u; }
.foc-garage .show .maker { color: var(--ink); font-size: 28u; text-shadow: 0 0 10u rgba(0,0,0,.8), 0 1u 3u rgba(0,0,0,.7); }
.foc-garage .show .name { font: 700 156u/.92 'FOC Cond', sans-serif; text-transform: uppercase; letter-spacing: .01em; margin: 8u 0 0 -5u; text-shadow: 0 3u 26u rgba(0,0,0,.5); white-space: nowrap; }
.foc-garage .show .rule { width: 130u; height: 7u; background: var(--sig); margin: 18u 0 18u; transform-origin: 0 50%; animation: foc-draw .55s var(--ease) both .2s; }
.foc-garage .show .line { font: 400 31u/1.3 'FOC Text', sans-serif; max-width: 720u; margin: 0; text-wrap: balance; text-shadow: 0 1u 12u rgba(0,0,0,.7); }
.foc-garage .show .tag { display: inline-flex; align-items: center; gap: 12u; padding: 10u 18u 10u 14u; background: rgba(8,10,11,.72); font: 600 25u/1 'FOC Cond', sans-serif; letter-spacing: .16em; text-transform: uppercase; color: var(--gold); }
.foc-garage .show .tag .foc-ico { width: 26u; height: 26u; }
.foc-garage .show.gold .name {
  background: linear-gradient(100deg, #dba233 0%, #f6cf5e 11%, #fff8d2 21%, #f1bf45 33%, #b87a1c 47%, #f3c64f 60%, #fff8d2 74%, #f3c64f 86%, #dba233 100%); background-size: 300% 100%;
  -webkit-background-clip: text; background-clip: text; color: transparent; text-shadow: none;
  filter: drop-shadow(0 3u 12u rgba(0,0,0,.55)); animation: foc-gleam 1.7s var(--ease) both .1s;
}
.foc-garage .show.gold .rule { width: 230u; background: linear-gradient(90deg, #f3c64f, #fff8d2 45%, #b97a1b); }
@keyframes foc-gleam { from { background-position: 100% 0; } to { background-position: 0% 0; } }
@keyframes foc-draw { from { transform: scaleX(0); } to { transform: scaleX(1); } }
.foc.compact .foc-garage .col { width: 640u; }
.foc.compact .foc-garage .foc-swatches:not(.metal) { gap: 6u; }
.foc.compact .foc-garage .foc-swatches:not(.metal) .foc-swatch { width: 30u; height: 30u; }
.foc.compact .foc-garage .foc-swatches:not(.metal) .foc-swatch.on::after { inset: -6u; }
.foc.compact .foc-garage .show .name { font-size: 104u; }
.foc.compact .foc-garage .show .line { font-size: 27u; max-width: 560u; }
.foc.compact .foc-garage .show .rule { margin: 14u 0; }
.foc-random .side .name { font: 600 64u/1 'FOC Cond', sans-serif; text-transform: uppercase; letter-spacing: .02em; margin: 12u 0 8u; }
.foc-random .side .foc-map { position: absolute; left: 0; right: 0; top: 150u; bottom: 0; }
.foc-plate { display: inline-flex; align-items: center; justify-content: center; min-width: 74u; height: 52u; padding: 0 12u; background: var(--ink); color: #111; font: 700 40u/1 'FOC Cond', sans-serif; letter-spacing: .02em; }

/* ---------- how to drive */
.foc-howto .cols { display: grid; grid-template-columns: 1.1fr 1fr 1fr 1fr; column-gap: 34u; }
.foc-howto .cols > div { height: 60u; display: flex; align-items: center; border-bottom: var(--hairline) solid var(--faint); font-size: 27u; }
.foc-howto .cols > .hd { height: 46u; border-bottom-color: var(--hair); }
.foc-howto .cols > .what { font: 500 29u/1 'FOC Cond', sans-serif; letter-spacing: .09em; text-transform: uppercase; color: var(--dim); }
.foc-howto .wide { position: absolute; left: 0; right: 0; top: 112u; }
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
.foc.compact .foc-howto .cols > .hd { height: 30u; }
.foc.compact .foc-howto .cols > .what { font-size: 24u; }
.foc.compact .foc-page .col { top: 62u; }
.foc.compact .foc-howto .wide { top: 62u; }
.foc.compact .foc-page .side { left: 700u; top: 70u; bottom: 70u; }
.foc.compact .foc-page .col.narrow { width: 640u; }
.foc.compact .foc-random .side .name { font-size: 46u; }
.foc.compact .foc-random .side .foc-map { top: 96u; }
.foc.compact .foc-row.gap { margin-top: 12u; }
.foc.compact .foc-page .title { display: none; }
.foc.compact .foc-row { height: 54u; }
.foc.compact .foc-note { margin-top: 12u; min-height: 0; }
.foc.compact .foc-menu .mini { width: 300u; }
.foc.compact .foc-list:not(.small) .foc-item { height: 80u; }
.foc.compact .foc-list:not(.small) .foc-item .name { font-size: 62u; line-height: 80u; }
.foc.compact .foc-list.small .foc-item { height: 64u; }
.foc.compact .foc-list.small .foc-item .name { font-size: 48u; line-height: 64u; }
.foc.compact .foc-blurb { margin-top: 12u; min-height: 0; }
.foc.compact .foc-menu:not(.foc-who) .foc-blurb { display: none; }
.foc.compact .foc-who .ask { margin-bottom: 10u; font-size: 32u; }
.foc.compact .foc-menu .body { top: 74u; transform: none; }
.foc.compact .foc-menu .mine { bottom: 30u; }
.foc.compact .foc-menu .mine .name { font-size: 70u; margin-top: 4u; }
.foc.compact .foc-pause .body { top: 62u; }
.foc.compact .foc-pause .clock { top: 70u; }
.foc.compact .foc-pause .foc-blurb { display: none; }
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
  /** inside somebody else's page the keys go to that page until ours has been clicked */
  private ask = (): void => { this.call.textContent = document.hasFocus() ? 'Press any button' : 'Click here to start'; };
  enter(): void { this.ask(); }
  private go(): void { this.ctx.host.sound('select'); this.ctx.open(this.ctx.settings().asked ? 'menu' : 'who'); }
  nav(input: NavInput): void { if (input !== 'back') this.go(); }
}

// ------------------------------------------------------------------------------------------------ who is driving: asked once, before the first menu

export class WhoScreen implements Screen {
  readonly el: HTMLElement;
  private list: BigList;
  private prompts: Prompts;
  constructor(private ctx: Ctx) {
    const pick = (assist: AssistLevel) => () => { ctx.change(x => { x.assist = assist; x.asked = true; }); ctx.open('menu'); };
    this.list = new BigList(ctx, [
      { name: 'A young driver', blurb: 'The car slows for the corners and steers along. Just keep the power on.', act: pick(3) },
      { name: 'An everyday driver', blurb: 'The car catches most slides, and brakes if you come in far too fast.', act: pick(2) },
      { name: 'A rally driver', blurb: 'The car is steadied a little. The rest is up to you.', act: pick(1) },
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
  nav(input: NavInput): void {
    if (this.list.nav(input)) return;
    if (input === 'back') { this.ctx.host.sound('back'); this.ctx.open('title'); }
  }
}

// ------------------------------------------------------------------------------------------------ main menu

export class MainMenu implements Screen {
  readonly el: HTMLElement;
  private list: BigList;
  private prompts: Prompts;
  /** the car that stands there, by name */
  private mine = h('button', 'mine rise');
  constructor(private ctx: Ctx) {
    this.list = new BigList(ctx, [
      { name: 'Rally', blurb: 'Ten stages in five places. Pick one and beat the clock.', act: () => ctx.open('stages', true) },
      { name: 'Random stage', blurb: 'A brand-new road from a few words. Give the code to a friend and race the same one.', act: () => ctx.open('random', true) },
      { name: 'Garage', blurb: 'Choose your car, its paint and your number.', act: () => ctx.open('garage', true) },
      { name: 'Options', blurb: 'Picture, driving help, sound.', act: () => ctx.open('options', true) },
      { name: 'How to drive', blurb: 'The controls, and what the co-driver\u2019s signs mean.', act: () => ctx.open('howto', true) },
    ]);
    this.prompts = new Prompts(ctx);
    const share = document.createElement('claude-share'); share.className = 'share'; // only shows itself on a page hosted by Claude
    this.el = h('div', 'foc-screen foc-menu', h('div', 'foc-shade left'),
      h('div', 'foc-safe', h('div', 'mini rise', logotype()), h('div', 'body', this.list.el, this.list.blurb), share, this.mine, this.prompts.el));
    this.mine.type = 'button'; this.mine.style.setProperty('--i', '6'); this.mine.addEventListener('click', () => { ctx.host.sound('select'); ctx.open('garage', true); });
    this.refresh();
  }
  enter(): void {
    const { car, number } = this.ctx.settings(), spec = CAR_SPEC[car] ?? CAR_SPEC.vesper; toggle(this.mine, 'gold', spec.paint !== 'colours');
    clear(this.mine); add(this.mine, [h('div', 'foc-label foc-shadow', `Your car  \u00b7  number ${number}`), h('div', 'name foc-shadow', spec.name)]);
  }
  refresh(): void { this.prompts.set([{ nav: 'ok', label: 'Choose' }, { nav: 'back', label: 'Title' }]); }
  nav(input: NavInput): void {
    if (this.list.nav(input)) return;
    if (input === 'back') { this.ctx.host.sound('back'); this.ctx.open('title'); }
  }
}

// ------------------------------------------------------------------------------------------------ pause

export class PauseScreen implements Screen {
  readonly el: HTMLElement;
  private list: BigList;
  private prompts: Prompts;
  private where = h('div', 'foc-label where');
  private time = h('div', 't');
  constructor(private ctx: Ctx, actions: { resume: () => void; retry: () => void; photo: () => void; quit: () => void }) {
    this.list = new BigList(ctx, [
      { name: 'Carry on', blurb: '', act: actions.resume },
      { name: 'Start again', blurb: 'Back to the start line. The clock starts from nought.', act: actions.retry },
      { name: 'Photo mode', blurb: 'Stop time and take a picture.', act: actions.photo },
      { name: 'Options', blurb: '', act: () => ctx.open('options', true) },
      { name: 'How to drive', blurb: '', act: () => ctx.open('howto', true) },
      { name: 'Leave the stage', blurb: 'Back to the menu. This run will not count.', act: actions.quit },
    ], true);
    this.prompts = new Prompts(ctx);
    this.el = h('div', 'foc-screen foc-pause', h('div', 'foc-shade left'),
      h('div', 'foc-safe', pageHead('Paused'),
        h('div', 'body', this.list.el, this.list.blurb),
        h('div', 'clock rise', this.where, this.time),
        this.prompts.el));
    this.refresh();
  }
  setInfo(stageName: string, time: string): void { this.where.textContent = stageName; this.time.textContent = time; }
  refresh(): void { this.prompts.set([{ nav: 'ok', label: 'Choose' }, { nav: 'back', label: 'Carry on' }]); }
  enter(): void { this.list.focus(0, false); }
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

export class OptionsScreen implements Screen {
  readonly el: HTMLElement;
  private tabs: { name: string; form: Form }[];
  private tabEls: HTMLElement[] = [];
  private holder = h('div', '');
  private prompts: Prompts;
  private tab = 0;
  private armed = false;
  constructor(private ctx: Ctx) {
    const S = () => ctx.settings();
    const set = ctx.change;
    const vol = (key: keyof Settings['volumes'], label: string, help?: string): FormRow => ({
      label, help, value: () => pct(S().volumes[key]), meter: () => S().volumes[key],
      step: d => set(x => { x.volumes[key] = stepUnit(x.volumes[key], d); }),
    });
    const picture: FormRow[] = [
      { label: 'Quality', help: 'How rich the picture is. Lower it if the game feels jerky. Low also suits small graphics cards, from the next start on.', value: () => S().quality, step: d => set(x => { x.quality = cycle(QUALITIES, x.quality, d); }) },
      { label: 'Sharpness', help: 'How many dots are drawn. Automatic keeps the game smooth for you.', value: () => (S().renderScale === 0 ? 'Automatic' : pct(S().renderScale)),
        step: d => set(x => { const list = [0, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]; x.renderScale = cycle(list, list.reduce((a, b) => (Math.abs(b - x.renderScale) < Math.abs(a - x.renderScale) ? b : a)), d); }) },
      { label: 'Full screen', help: 'F does the same at any time.', hidden: () => !canFill(), value: () => onOff(isFull()), step: () => { void toggleFull().then(ok => { if (!ok) ctx.toast('Press F on the keyboard for full screen'); this.tabs[0].form.update(); }); } },
      { label: 'Ray tracing', help: 'Truer reflections and shadows. Needs a strong graphics card.', value: () => onOff(S().rayTracing), step: () => set(x => { x.rayTracing = !x.rayTracing; }) },
      { label: 'Motion blur', help: 'The world smears a little at speed, as it does on film.', value: () => pct(S().motionBlur), meter: () => S().motionBlur, step: d => set(x => { x.motionBlur = stepUnit(x.motionBlur, d); }) },
      { label: 'Camera shake', help: 'How much the camera is knocked about by bumps and landings.', value: () => pct(S().cameraShake), meter: () => S().cameraShake, step: d => set(x => { x.cameraShake = stepUnit(x.cameraShake, d); }) },
      { label: 'Film grain', help: 'A fine grain over the picture, like 1990s television film.', value: () => onOff(S().grain), step: () => set(x => { x.grain = !x.grain; }) },
    ];
    const drivingHelp: FormRow = {
      label: 'Driving help', value: () => HELP_NAME[S().assist], get help() { return HELP_LINE[S().assist]; },
      step: d => { set(x => { x.assist = helpStep(x.assist, d); }); this.tabs[1].form.focus(0, false); },
    };
    const driving: FormRow[] = [
      drivingHelp,
      { label: 'Gears', help: 'Automatic changes gear for you.', value: () => (S().autoGears ? 'Automatic' : 'By hand'), step: () => set(x => { x.autoGears = !x.autoGears; }) },
      { label: 'Co-driver', help: 'The voice that calls the corners. The signs stay on screen either way.', value: () => onOff(S().coDriver), step: () => set(x => { x.coDriver = !x.coDriver; }) },
      { label: 'Speed in', value: () => (S().units === 'mph' ? 'Miles an hour' : 'Kilometres an hour'), step: () => set(x => { x.units = x.units === 'mph' ? 'kmh' : 'mph'; }) },
      { label: 'Camera', help: 'Where you watch from while driving.', value: () => CAMERA_NAME[S().camera], step: d => set(x => { x.camera = cycle(CAMERAS, CAMERAS.includes(x.camera) ? x.camera : 'chase', d); }) },
      { label: 'Rumble', help: 'The controller shakes with the road.', value: () => onOff(S().rumble), step: () => set(x => { x.rumble = !x.rumble; }) },
    ];
    const sound: FormRow[] = [
      vol('master', 'Everything'), vol('engine', 'Engine'), vol('effects', 'Gravel, wind and rain'), vol('voice', 'Co-driver'), vol('music', 'Music'),
    ];
    const reset: FormRow = {
      label: 'Wipe all times and medals', help: 'Clears every best time, medal and ghost. Your options and paint stay.',
      act: () => {
        if (!this.armed) { this.armed = true; reset.label = 'Press again to wipe everything'; this.rebuildGame(); return; }
        this.armed = false; reset.label = 'Wipe all times and medals'; ctx.host.resetProgress(); ctx.toast('All times wiped'); this.rebuildGame();
      },
    };
    const game: FormRow[] = [
      { label: 'Car and paint', help: 'Four cars, their colours and your start number, in the garage.', act: () => ctx.open('garage', true) },
      reset,
    ];
    this.gameRows = game;
    this.tabs = [
      { name: 'Picture', form: new Form(ctx, picture) },
      { name: 'Driving', form: new Form(ctx, driving) },
      { name: 'Sound', form: new Form(ctx, sound) },
      { name: 'Game', form: new Form(ctx, game) },
    ];
    const bar = h('div', 'foc-tabs rise');
    this.tabs.forEach((t, i) => {
      const b = h('button', 'foc-tab', t.name); b.type = 'button';
      b.addEventListener('click', () => this.show(i));
      this.tabEls.push(b); bar.appendChild(b);
    });
    this.prompts = new Prompts(ctx);
    this.el = h('div', 'foc-screen foc-page foc-options', h('div', 'foc-shade left'),
      h('div', 'foc-safe', pageHead('Options'), h('div', 'col', bar, this.holder), this.prompts.el));
    this.show(0);
    this.refresh();
  }
  private gameRows: FormRow[];
  private rebuildGame(): void {
    const idx = this.tabs[3].form.index;
    this.newGame();
    this.tabs[3].form.focus(idx, false);
    this.show(3);
  }
  /** nobody changes cars in the middle of a run */
  private newGame(): void { this.tabs[3].form = new Form(this.ctx, this.ctx.racing() ? this.gameRows.slice(1) : this.gameRows); }
  private show(i: number): void {
    const n = this.tabs.length;
    this.tab = (i + n) % n;
    this.tabEls.forEach((b, k) => toggle(b, 'on', k === this.tab));
    clear(this.holder);
    const f = this.tabs[this.tab].form;
    f.update();
    add(this.holder, [f.el, f.note]);
  }
  refresh(): void {
    this.prompts.set([{ nav: 'left', label: 'Change' }, { nav: 'tabL', label: 'Page' }, { nav: 'tabR', label: 'Page' }, { nav: 'back', label: 'Back' }]);
  }
  enter(): void { this.armed = false; this.newGame(); this.show(this.tab); this.tabs.forEach(t => t.form.update()); }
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
  constructor(private ctx: Ctx, private start: (spec: StageSpec) => void) {
    const rows: FormRow[] = [
      { label: 'Code', help: 'Any words will do. The same words always make the same road, on any machine.',
        input: { get: () => this.code, set: v => { this.code = v; this.changed(); }, max: 24 } },
      { label: 'Roll a new one', help: 'Let the dice choose the words.', act: () => { this.code = rollCode(); this.changed(); } },
      { label: 'Place', gap: true, value: () => (this.placeIdx < 0 ? 'Surprise me' : PLACE_NAME[PLACES[this.placeIdx]]),
        step: d => { this.placeIdx = ((this.placeIdx + 1 + d + PLACES.length + 1) % (PLACES.length + 1)) - 1; this.changed(); } },
      { label: 'Length', value: () => `${LENGTH_NAME[this.len]} \u00b7 ${distance(LENGTHS[this.len], ctx.settings().units)}`,
        step: d => { this.len = (this.len + d + LENGTHS.length) % LENGTHS.length; this.changed(); } },
      { label: 'Road', help: 'From wide and flowing to narrow, twisty and bumpy.', value: () => difficultyWord(DIFFS[this.diff]),
        step: d => { this.diff = Math.min(DIFFS.length - 1, Math.max(0, this.diff + d)); this.changed(); } },
      { label: 'Drive it', gap: true, act: () => { if (this.spec) this.start(this.spec); } },
    ];
    this.form = new Form(ctx, rows);
    this.prompts = new Prompts(ctx);
    this.map = new RouteMap();
    this.el = h('div', 'foc-screen foc-page foc-random', h('div', 'foc-shade wide'),
      h('div', 'foc-safe', pageHead('Main menu / Random stage'),
        h('div', 'col narrow', h('div', 'foc-h2 title rise', 'Random stage'), this.form.el, this.form.note),
        h('div', 'side rise', this.facts, this.name, this.map.el),
        this.prompts.el));
    this.refresh();
  }
  get typing(): boolean { return this.form.typing; }
  place(): PlaceId | null { return this.spec ? this.spec.place : null; }
  refresh(): void { this.prompts.set([{ nav: 'ok', label: 'Choose' }, { nav: 'left', label: 'Change' }, { nav: 'back', label: 'Back' }]); }
  enter(): void { this.form.focus(1, false); this.changed(); }
  private changed(): void {
    this.form.update();
    const place = this.placeIdx < 0 ? undefined : PLACES[this.placeIdx];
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
      this.ctx.host.preview(spec).then(p => { if (mine === this.serial) this.map.draw(p, true); }, () => { /* no map is fine */ });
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

export class GarageScreen implements Screen {
  readonly el: HTMLElement;
  private form: Form;
  private prompts: Prompts;
  private side = h('div', 'side');
  private shown: CarId | null = null;
  private open = false;
  constructor(private ctx: Ctx) {
    const L = () => liveryOf(ctx.settings()), own = (x: Settings) => x.cars[x.car];
    const spec = () => CAR_SPEC[ctx.settings().car] ?? CAR_SPEC.vesper;
    const not = (kind: 'colours' | 'metals' | 'gold') => () => spec().paint !== kind;
    const setCar = (id: CarId) => {
      if (id === ctx.settings().car) return;
      ctx.change(x => { x.car = id; });
      if (CAR_SPEC[id].paint !== 'colours') ctx.host.sound('medal'); // the golden ones arrive with a little fanfare
      this.doors(!!CAR_SPEC[id].doors);
      this.showCar();
    };
    const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
    const schemeIndex = () => SCHEMES.findIndex(p => same(p.primary, L().primary) && same(p.secondary, L().secondary) && same(p.accent, L().accent));
    const paint = (label: string, key: 'primary' | 'secondary' | 'accent', help: string): FormRow => ({
      label, help, hidden: not('colours'), swatches: { colours: PAINTS, current: () => L()[key], pick: c => ctx.change(x => { own(x).paint[key] = c; }) },
    });
    const car: FormRow = {
      label: 'Car', help: 'Four cars are waiting. Take the one you like best.',
      marks: { cls: GARAGE.map(id => (CAR_SPEC[id].paint === 'colours' ? 'dot' : 'star gold')), current: () => GARAGE.indexOf(ctx.settings().car), pick: i => setCar(GARAGE[i]) },
      step: d => setCar(cycle(GARAGE, ctx.settings().car, d)),
    };
    const rows: FormRow[] = [
      car,
      { label: 'Scheme', gap: true, hidden: not('colours'), help: 'Ready-made paint jobs. Change any colour below to make your own.',
        value: () => { const i = schemeIndex(); return i < 0 ? 'Your own' : SCHEMES[i].name; },
        step: d => { const i = schemeIndex(); const p = SCHEMES[((i < 0 ? (d > 0 ? -1 : 0) : i) + d + SCHEMES.length) % SCHEMES.length]; ctx.change(x => { own(x).paint = { primary: p.primary, secondary: p.secondary, accent: p.accent }; }); } },
      paint('Body', 'primary', 'The main colour of the car.'),
      paint('Stripes', 'secondary', 'Stripes, roof and door panels.'),
      paint('Details', 'accent', 'Mud flaps, mirrors and the small flashes of colour.'),
      { label: 'Main metal', gap: true, hidden: not('metals'), help: 'The metal that covers most of the car. The other two share the rest.',
        swatches: { colours: METALS, cls: 'metal', current: () => METALS[ctx.settings().metal] ?? METALS[0], name: () => METAL_NAME[ctx.settings().metal] ?? METAL_NAME[0],
          pick: c => ctx.change(x => { x.metal = Math.max(0, METALS.indexOf(c)) as 0 | 1 | 2; }) } },
      { label: 'Paint', gap: true, hidden: not('gold'), help: 'Gold all over. There is nothing to paint on this one.', value: () => 'Solid gold' },
      { label: 'Doors', hidden: () => !spec().doors, help: 'Up, of course. They close before you drive.', value: () => (this.open ? 'Up' : 'Down'), step: () => this.doors(!this.open) },
      { label: 'Start number', gap: true, help: 'Painted on the doors and the roof.', value: () => String(L().number),
        step: d => ctx.change(x => { x.number = ((x.number - 1 + d + 99) % 99) + 1; }) },
    ];
    this.form = new Form(ctx, rows);
    this.prompts = new Prompts(ctx);
    this.el = h('div', 'foc-screen foc-page foc-garage', h('div', 'foc-shade left'),
      h('div', 'foc-safe', pageHead('Main menu / Garage'),
        h('div', 'col', h('div', 'foc-h2 title rise', 'Garage'), this.form.el, this.form.note),
        this.side, this.prompts.el));
    this.refresh();
  }
  /** the name plate beside the car: maker, name and the one line from the contract. The golden cars get gold lettering and a star */
  private showCar(): void {
    const id = this.ctx.settings().car;
    if (id === this.shown) return;
    this.shown = id;
    const sp = CAR_SPEC[id] ?? CAR_SPEC.vesper, gold = sp.paint !== 'colours';
    const el = h('div', 'show rise' + (gold ? ' gold' : ''),
      h('div', 'who', h('div', 'foc-label foc-shadow maker', sp.maker), gold && h('div', 'tag', icon('star'), 'Golden supercar')), h('div', 'name', sp.name), h('div', 'rule'), h('p', 'line', sp.line));
    clear(this.side);
    this.side.appendChild(el);
  }
  private doors(open: boolean): void { this.open = open; this.ctx.host.doors?.(open); }
  refresh(): void { this.prompts.set([{ nav: 'left', label: 'Change' }, { nav: 'tabR', label: 'Horn' }, { nav: 'back', label: 'Done' }]); }
  enter(): void { this.doors(!!CAR_SPEC[this.ctx.settings().car]?.doors); this.showCar(); this.form.focus(this.form.index, false); }
  nav(input: NavInput): void {
    if (input === 'tabR') { this.ctx.host.honk?.(); return; }
    if (this.form.nav(input)) return;
    if (input === 'back') { this.ctx.host.sound('back'); this.ctx.back(); }
  }
}

// ------------------------------------------------------------------------------------------------ how to drive

const CONTROLS: [string, string, string, string][] = [
  ['Steer', 'Left stick', 'Arrow keys or A D', 'Slide your left thumb'],
  ['Go', 'Right trigger', 'Up arrow or W', 'Right pedal'],
  ['Brake', 'Left trigger', 'Down arrow or S', 'Left pedal'],
  ['Handbrake', 'A', 'Space', 'Handbrake button'],
  ['Gears', 'X down \u00b7 B up', 'Z down \u00b7 X up', 'Automatic'],
  ['Camera \u00b7 Look back', 'Y \u00b7 LB', 'C \u00b7 V', 'Camera button'],
  ['Horn', 'RB', 'B', 'Horn button'],
  ['Back on the road', 'View button', 'R', 'Reset button'],
  ['Pause \u00b7 Photo', 'Menu \u00b7 D-pad up', 'Esc \u00b7 P', 'Pause button'],
  ['Hide display \u00b7 Full screen', '\u2013', 'H \u00b7 F', '\u2013'],
];

function sample(kind: PaceNote['kind'], dir?: 'L' | 'R', grade?: number, mods: PaceNote['mods'] = []): PaceNote {
  return { s: 0, apex: 0, kind, dir, grade, mods, gap: 0, into: false, text: '', voice: [] };
}

export class HowToScreen implements Screen {
  readonly el: HTMLElement;
  private prompts: Prompts;
  private tab = 0;
  private tabEls: HTMLElement[] = [];
  private pages: HTMLElement[];
  constructor(private ctx: Ctx) {
    const cols = h('div', 'cols rise');
    for (const head of ['', 'Controller', 'Keyboard', 'Touch']) cols.appendChild(h('div', 'hd foc-label sig', head));
    for (const row of CONTROLS) row.forEach((cell, i) => cols.appendChild(h('div', i === 0 ? 'what' : '', cell)));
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
    this.pages = [h('div', 'wide', h('div', 'foc-tabs-slot'), legend, signs), h('div', 'wide', h('div', 'foc-tabs-slot'), cols)];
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
  refresh(): void { this.prompts.set([{ nav: 'tabL', label: 'Page' }, { nav: 'tabR', label: 'Page' }, { nav: 'back', label: 'Back' }]); }
  nav(input: NavInput): void {
    if (input === 'tabL' || input === 'tabR' || input === 'left' || input === 'right' || input === 'ok') { this.ctx.host.sound('move'); this.show(this.tab + 1); }
    else if (input === 'back') { this.ctx.host.sound('back'); this.ctx.back(); }
  }
}

export { s, svg };
