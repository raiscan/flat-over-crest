/**
 * The interface of Flat Over Crest. `createUI(root, host)` builds everything inside `root` (an empty element lying over
 * the canvas) and returns the handle the game talks to. See types.ts for who does what.
 */

import { pedalState } from '../shared/secondwind.ts';
import { ROW, TRUCK_ROW, sold } from '../shared/prizes.ts';
import { instead, kindOf, mayGo, mayRace } from '../shared/rwc.ts';
import { CAR_SPEC, CIRCUITS, SHED, isTruck, metalOf, type CarId, type ShedCar, type PlaceId, type Settings, type StageSpec, type TyreId } from '../contracts.ts';
import { fetchBytes } from '../shared/files.ts';
import { suits } from '../shared/fit.ts';
import type { Reward } from '../shared/prizes.ts';
import type { GameUI, HudFrame, InputDevice, NavInput, RaceInfo, ReplayFrame, ResultsData, SplitEvent, UIHost, UIScreen } from './types.ts';
import type { Ctx, Plan, Screen } from './core.ts';
import { Reader } from './aloud.ts';
import { BACKDROP_CSS, Backdrop } from './backdrop.ts';
import { BASE_CSS } from './css.ts';
import { CAREER_CSS, CareerResultsScreen, CareerScreen } from './career.ts';
import type { HillResult } from '../game/climb.ts';
import type { DragCard } from '../game/drag.ts';
import { isStrip, wordFor } from '../shared/strip.ts';
import { altitude, CLIMB_CSS, HillScore, HillsScreen } from './climb.ts';
import { CUPS_CSS, CupsScreen, PrizeScreen } from './cups.ts';
import { h, toggle } from './dom.ts';
import { stageTime } from './format.ts';
import { HELP_CSS, HelpScreen } from './help.ts';
import { ARENA_CSS } from './arena.ts';
import { HUD_CSS, Hud } from './hud.ts';
import { GarageScreen, HowToScreen, MENUS_CSS, MainMenu, OptionsScreen, RaceMenu, PauseScreen, RandomScreen, TitleScreen, WhoScreen } from './menus.ts';
import { PAD_CSS, PadScreen } from './pad.ts';
import { PRESENT_CSS, PresentScreen } from './present.ts';
import { lookOf, Portrait } from './portrait.ts';
import { ClubPause } from './privateer/track.ts';
import { PRIVATEER_CSS, PrivateerResultsScreen, PrivateerScreen } from './privateer/index.ts';
import { READY_CSS, ReadyScreen } from './ready.ts';
import { LoadingScreen, PhotoScreen, RACE_CSS, ReplayScreen, ResultsScreen } from './race.ts';
import { ROUTE_CSS } from './route.ts';
import { DUST_CSS, DustScreen, arrive, dustPlan } from './dust.ts';
import { RWC_CSS, RwcScreen, rwcPlan, unveil } from './rwc.ts';
import { SETUP_CSS, SetupScreen } from './setup.ts';
import { monsterFrame } from '../shared/monsters.ts';
import { RearSign, REAR_CSS } from './rear.ts';
import { inGarage, inShed } from '../shared/shed.ts';
import { cheatRose, ole, ROSE_CSS } from './roses.ts';
import { PASSWORD, SHED_CSS, ShedScreen, TrickSign, Uncover, trickPic } from './shed.ts';
import { SHOP_CSS, ShopScreen } from './shop.ts';
import { STICKERS_CSS, StickersScreen } from './stickers.ts';
import { STAGES_CSS, StagesScreen, ghostOn, rivalry } from './stages.ts';
import { SlipScreen, STRIP_CSS, StripHud, StripsScreen } from './strip.ts';
import { TRACKS_CSS, TracksScreen, heatPlan } from './tracks.ts';
import { TOUCH_CSS, TouchPad } from './touch.ts';
import { LOBBY_CSS, LobbyScreen } from './lobby.ts';
import { TOGETHER_CSS, TogetherScreen } from './together.ts';

export type * from './types.ts';

const FONTS: [family: string, weight: string, file: string][] = [
  ['FOC Cond', '500', 'ui/BarlowCondensed-Medium.woff2'],
  ['FOC Cond', '600', 'ui/BarlowCondensed-SemiBold.woff2'],
  ['FOC Cond', '700', 'ui/BarlowCondensed-Bold.woff2'],
  ['FOC Text', '400', 'ui/BarlowSemiCondensed-Regular.woff2'],
  ['FOC Text', '500', 'ui/BarlowSemiCondensed-Medium.woff2'],
];

export async function loadFonts(): Promise<void> {
  if (typeof FontFace === 'undefined') return;
  await Promise.all(FONTS.map(async ([family, weight, file]) => {
    try {
      const face = new FontFace(family, await fetchBytes(file), { weight, style: 'normal' });
      await face.load();
      document.fonts.add(face);
    } catch { /* the stack falls back to a narrow system face; the game is still playable */ }
  }));
}

const STYLE_ID = 'foc-ui-style';

export function createUI(root: HTMLElement, host: UIHost): GameUI {
  let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = BASE_CSS + ROUTE_CSS + MENUS_CSS + SETUP_CSS + SHOP_CSS + STICKERS_CSS + CUPS_CSS + PRESENT_CSS + STAGES_CSS + TRACKS_CSS + CLIMB_CSS + STRIP_CSS + BACKDROP_CSS + RACE_CSS + CAREER_CSS + HUD_CSS + TOUCH_CSS + LOBBY_CSS + TOGETHER_CSS + PAD_CSS + HELP_CSS + READY_CSS + PRIVATEER_CSS + RWC_CSS + DUST_CSS + SHED_CSS + ARENA_CSS + ROSE_CSS + REAR_CSS;
    document.head.appendChild(style);
  }
  root.classList.add('foc');

  let screen: UIScreen = 'title';
  let current: Screen | null = null;
  const stack: UIScreen[] = [];
  let race: RaceInfo | null = null;
  let lastMark = 0, down = false;
  /** the pause page has no second start */ let once = false; /** with or without a race: the page behind Race was built for this */ let grown = host.privateer.on;
  let hudWanted = true;
  let gestured = false;
  let disposed = false;

  const layer = h('div', '');
  layer.style.cssText = 'position:absolute;inset:0';
  const toastEl = h('div', 'foc-toast');
  let toastTimer = 0;

  let normal: CarId = host.shed?.last ?? 'vesper', parked: CarId | null = null;
  let letters = '', arrows = '';
  let uncover: Uncover | null = null;
  /** takes the loading page away */ let curtain: (() => void) | null = null;
  let plan: Plan | null = null, considered: StageSpec | null = null, insisted: TyreId | null = null;
  const ctx: Ctx = {
    host, root, device: 'keyboard', signs: 'letters',
    mind: () => considered ?? host.stages.find(st => !host.record(st.id)?.medal) ?? host.stages[0]!,
    consider(spec) { considered = spec; host.ahead?.(spec); },
    insist(road) { insisted = road; },
    suit(spec) {
      const { car, cars } = host.getSettings(), { tyres } = cars[car].fit, right = suits(spec).tyres; if (tyres === 'team' || tyres === right || insisted === right) return;
      ctx.change(x => { x.cars[car].fit.tyres = 'team'; }); ctx.toast('The team has put the right tyres on');
    },
    open(next, remember = false) { if (remember) stack.push(screen); show(next); },
    back() { show(stack.pop() ?? (host.career.away !== null ? 'career' : 'menu')); },
    settings: () => host.getSettings(),
    change(edit) {
      const cur = host.getSettings();
      const next: Settings = structuredClone(cur);
      for (const own of Object.values(next.cars)) if (metalOf(own.paint.primary) < 0) own.plain = own.paint.primary;
      edit(next);
      if (!parked && next.car !== cur.car) {
        if (!inShed(cur.car) && !inGarage(cur.car) && !isTruck(cur.car) && host.purse.has(`car:${cur.car}`)) normal = cur.car;
        if (inShed(next.car)) host.shed?.remember(normal);
      }
      host.setSettings(next);
      hud.choose(next);
    },
    toast(text) {
      toastEl.textContent = text;
      toggle(toastEl, 'is-in', true);
      clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => toggle(toastEl, 'is-in', false), 2600);
    },
    look: () => look(),
    racing: () => stack.includes('pause'),
    // on the way to a road only those that may go there; in the garage all of them
    cars: kind => { const to = ctx.bound() ?? kind; return host.career.away ? host.career.cars() : to && to !== 'any' ? garage().filter(id => mayGo(id, to, doors())) : garage(); },
    bound: () => (host.career.away !== null ? 'rally' : stack.includes('ready') && plan ? open(plan.spec) ? 'any' : kindOf(plan.spec) : stack.includes('lobby') ? kindOf(host.party?.view().road ?? ctx.mind()) : null),
    seat: spec => seat(spec),
    ready(next) { prepare(next); ctx.open('ready', true); },
    press(input) { api.nav(input); },
    portrait: new Portrait(),
    arriving: true,
  };
  const doors = () => ({ rwc: host.rwc.won > 0, rxwc: host.rxwc.won > 0 });
  /** the mountain and the drag strip take anything in the garage */
  const open = (spec: StageSpec) => spec.place === 'nose' || isStrip(spec);
  const garage = () => [...ROW, ...TRUCK_ROW].filter(id => (!CAR_SPEC[id].soon || id === host.purse.loan) && (sold(id) || host.purse.has(`car:${id}`) /* what has to be won is a surprise */ || host.purse.offers(id)) && (id !== 'pip' || host.career.begun)).concat(host.shed && !parked ? SHED : []); // the old banger comes with the career

  const reader = new Reader(texts => host.read?.(texts));
  /** nothing is read out before the first scenery is there: the voice would have to be fetched in front of it */
  const look = (fresh = false) => { if (!ctx.arriving) reader.look(current, fresh); };
  const hud = new Hud(ctx);
  let trick: TrickSign | undefined, rear: RearSign | undefined, drag: StripHud | undefined;
  const pad = new TouchPad(ctx, { pause: () => { if (screen === 'drive') { host.sound('select'); show('pause'); } } });
  const backdrop = new Backdrop();
  for (const el of [backdrop.el, backdrop.dip, hud.el, pad.el, layer, backdrop.line, toastEl]) root.appendChild(el);
  hud.choose(host.getSettings());

  // wanted is enough: the host lets a ghost drive as soon as there is a run to show
  const startStage = (spec: StageSpec) => {
    ctx.consider(spec); ctx.suit(spec);
    const against = rivalry.against(spec); host.startStage(spec, against ? { ghost: false, against } : { ghost: ghostOn() });
  };

  /** a car that may go to this road: the chosen one, or the last that was taken on such a road; `fixed`: this one, and no memory is touched */
  const seat = (spec: StageSpec, fixed?: CarId) => {
    if (open(spec)) return;
    const { car: now, taken } = host.getSettings(), kind = kindOf(spec), last = garage().includes(taken[kind]) ? taken[kind] : undefined, car = fixed ?? (mayRace(now, spec, doors()) ? now : instead(last, spec, doors()));
    if (car !== now || !fixed && taken[kind] !== car) ctx.change(x => { x.car = car; if (!fixed) x.taken[kind] = car; });
  };
  /** an event is chosen: its road is on its way while one looks at the car, and left-over tyres are off before they are shown */
  const prepare = (next: Plan) => {
    plan = next;
    if (next.ride) { host.ahead?.(next.spec); return; }
    seat(next.spec, next.car);
    ctx.consider(next.spec); ctx.suit(next.spec);
  };
  const drive = (spec: StageSpec): Plan => ({ spec, go: () => startStage(spec), get against() { return rivalry.against(spec); } });

  // screens are built the first time they are needed
  const made: Partial<Record<UIScreen, Screen>> = {};
  const loading = new LoadingScreen(ctx);
  const hillScore = new HillScore(ctx);
  const slip = new SlipScreen(ctx);
  const results = new ResultsScreen(ctx, {
    next: spec => { prepare(CIRCUITS.includes(spec.place) ? heatPlan(ctx, spec) : drive(spec)); host.quit('ready'); },
    season: q => { const next = rwcPlan(ctx, q); if (next) { prepare(next); host.quit('ready'); } else { unveil(q); host.quit(); } },
    journey: to => { const next = to === 'next' ? dustPlan(ctx) : null; if (next) { prepare(next); host.quit('ready'); } else { if (host.dust.over) arrive(); host.quit(); } },
    final: () => host.final(),
    replay: () => host.watchReplay(),
    retry: () => host.retry(),
    quit: () => host.quit(),
  });
  const career = new CareerResultsScreen(ctx, { next: road => { prepare(road); host.quit('ready'); }, replay: () => host.watchReplay(), retry: () => host.retry(), quit: () => host.quit() });
  const privateer = new PrivateerResultsScreen(ctx, { again: id => { host.quit(); if (current instanceof PrivateerScreen) current.again(id); }, replay: () => host.watchReplay(), quit: () => host.quit() });
  let replayScreen: ReplayScreen | null = null; /** the page that asked for the film */ let filmed: UIScreen | null = null;
  function make(name: UIScreen): Screen | null {
    switch (name) {
      case 'title': return new TitleScreen(ctx);
      case 'who': return new WhoScreen(ctx);
      case 'menu': return new MainMenu(ctx);
      case 'race': return new RaceMenu(ctx);
      case 'tracks': return new TracksScreen(ctx);
      case 'hills': return new HillsScreen(ctx);
      case 'strips': return new StripsScreen(ctx);
      case 'stages': return new StagesScreen(ctx, spec => ctx.ready(drive(spec)));
      case 'random': return new RandomScreen(ctx, spec => { if (stack.includes('lobby')) { host.party!.pick(spec); ctx.back(); } else ctx.ready(drive(spec)); }, () => stack.includes('lobby'));
      case 'ready': return new ReadyScreen(ctx, () => plan ?? drive(ctx.mind()));
      case 'garage': return new GarageScreen(ctx);
      case 'shed': return new ShedScreen(ctx);
      case 'setup': return new SetupScreen(ctx);
      case 'stickers': return new StickersScreen(ctx);
      case 'shop': return new ShopScreen(ctx);
      case 'cups': return new CupsScreen(ctx);
      case 'prize': return new PrizeScreen(ctx);
      case 'career': return new CareerScreen(ctx);
      case 'privateer': return new PrivateerScreen(ctx);
      case 'rwc': return new RwcScreen(ctx);
      case 'rxwc': return new RwcScreen(ctx, 'rxwc');
      case 'dust': return new DustScreen(ctx);
      case 'present': return new PresentScreen(ctx);
      case 'together': return new TogetherScreen(ctx);
      case 'lobby': return new LobbyScreen(ctx);
      case 'options': return new OptionsScreen(ctx, () => ctx.racing() ? race?.dials : undefined);
      case 'howto': return new HowToScreen(ctx, () => ctx.racing() ? race?.dials?.car : undefined, () => ctx.racing() && isStrip(race?.spec));
      case 'help': return new HelpScreen(ctx);
      case 'pad': return host.pad ? new PadScreen(ctx, host.pad) : null;
      case 'pause': return race?.practice ? new ClubPause(ctx, race.practice, () => show('drive')) : new PauseScreen(ctx, {
        hill: !!race?.spec.hill, arena: !!race?.spec.arena,
        resume: () => show('drive'),
        retry: race?.rival || host.privateer.driving ? undefined : () => host.retry(),
        photo: race?.rival ? undefined : () => ctx.open('photo', true),
        quit: () => host.quit(race?.spec.arena ? 'shed' : undefined),
        ...(host.privateer.driving && { lost: () => host.privateer.lost }),
      });
      case 'photo': return new PhotoScreen(ctx);
      case 'loading': return loading;
      case 'results': return results;
      case 'hillScore': return hillScore;
      case 'slip': return slip;
      case 'replay': return (replayScreen = new ReplayScreen(ctx, () => { if (race?.spec.hill && !host.privateer.driving) show('hillScore'); else if (isStrip(race?.spec) && filmed !== 'results') show('slip'); else if (results.data) show('results'); else host.quit(); }));
      default: return null; // 'drive' has no screen: the HUD is its own layer
    }
  }

  function placeNow(): PlaceId | null {
    return current?.place?.() ?? (screen === 'drive' || screen === 'pause' || screen === 'photo' || screen === 'results' || screen === 'hillScore' || screen === 'slip' || screen === 'replay' || screen === 'loading' ? race?.spec.place ?? null : null);
  }

  function show(next: UIScreen): void {
    arrows = letters = '';
    // No machine, no motorbike and no truck in either career's save, even as the car that was left outside.
    const car = ctx.settings().car;
    if ((inShed(car) && next === 'shop') || !(next === 'privateer' && host.privateer.inside) && (inShed(car) || inGarage(car) || isTruck(car)) && (next === 'rwc' || next === 'rxwc' || next === 'career' || next === 'privateer')) {
      parked = car; ctx.change(s => { s.car = host.purse.has(`car:${normal}`) ? normal : 'vesper'; });
    }
    if (next === 'privateer') host.privateer.enter(); else if (next === 'menu' || next === 'race') { host.privateer.leave(); if (grown !== host.privateer.on) { grown = host.privateer.on; delete made.race; } }
    if (next === 'career') host.career.enter(); // the first time there is a car behind the curtain
    if ((next === 'menu' || next === 'race' || next === 'tracks' || next === 'career') && host.purse.fresh.length) next = 'prize'; // a prize is waiting at the door
    if (next === 'menu' && !navigator.webdriver && !host.privateer.on && host.purse.gift?.()) next = 'present'; // and at Christmas a box; not for our own tools, which press their way through the menus, and not for grown-ups
    const old = current; curtain?.();
    if (old) {
      old.leave?.(next);
      const el = old.el, out = () => {
        curtain = null; el.classList.remove('is-in'); el.classList.add('is-out');
        setTimeout(() => { if (current?.el !== el) el.remove(); }, 240);
      };
      if (old === loading && next === 'drive') curtain = out; else out(); // the road is not drawn yet: see `scenery`
    }
    // Let the shop put a borrowed colour back on the car that tried it.
    if (parked && (next === 'cups' || next === 'race' || next === 'menu' || next === 'present')) {
      if (host.career.away) host.career.leave();
      const id = parked; if (host.purse.has(`car:${id}`)) ctx.change(s => { s.car = id; }); parked = null;
    }
    if (next === 'replay') filmed = screen;
    screen = next;
    if (next === 'shed' && host.shed?.pending) uncover = new Uncover(ctx, ['matador'], 'shed');
    current = uncover ? uncover : next === 'results' && results.data?.career ? career : next === 'results' && results.data?.privateer ? privateer : made[next] ?? (made[next] = make(next) ?? undefined) ?? null;
    uncover = null;
    if (next === 'pause' && current instanceof PauseScreen && race) current.setInfo(isStrip(race.spec) ? wordFor(race.spec, ctx.settings().units === 'mph') : race.spec.name, race.spec.hill && !down ? altitude(lastMark, ctx.settings().units) : stageTime(lastMark));
    if (current) {
      const el = current.el;
      el.classList.remove('is-out', 'is-in');
      layer.appendChild(el);
      void el.offsetWidth; // start the entrance from the hidden state
      el.classList.add('is-in');
      current.refresh?.();
      current.enter?.();
      if (screen !== next) return; // entering can send us straight home if the car was sold in another window
    }
    look(true);
    const driving = next === 'drive';
    toggle(hud.el, 'is-in', driving);
    if (!driving) hud.el.querySelector('.foc-ole')?.remove();
    toggle(root, 'touching', driving && ctx.device === 'touch');
    if (!driving) pad.release();
    if (driving) hud.measure();
    host.screenChanged(next, placeNow());
  }

  // ---- size: one unit is one pixel of a 1920 x 1080 picture; small screens get a tighter, larger-type layout
  function resize(): void {
    const w = root.clientWidth || window.innerWidth, hgt = root.clientHeight || window.innerHeight;
    let u = Math.min(w / 1920, hgt / 1080);
    const compact = u < 0.62;
    if (compact) u = Math.min(w / 1340, hgt / 620);
    root.style.setProperty('--u', u.toFixed(4) + 'px');
    toggle(root, 'compact', compact);
    hud.measure();
    replayScreen?.enter();
  }
  const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  observer?.observe(root);
  window.addEventListener('resize', resize);
  resize();

  // ---- which device is in the player's hands
  function setDevice(device: InputDevice, signs = ctx.signs): void {
    if (device === ctx.device && signs === ctx.signs) return;
    root.classList.remove('dev-' + ctx.device);
    ctx.device = device; ctx.signs = signs;
    root.classList.add('dev-' + device);
    if (device !== 'touch') pad.state.active = false;
    toggle(root, 'touching', screen === 'drive' && device === 'touch');
    current?.refresh?.();
    hud.drawPrompts(); trick?.device(); drag?.device(); rear?.device(ctx.device === 'touch');
    if (screen === 'drive') hud.measure();
  }
  root.classList.add('dev-' + ctx.device);
  function gesture(): void { if (!gestured) { gestured = true; host.firstGesture(); } }
  let moved = 0;
  const onPointerDown = (e: PointerEvent) => {
    gesture();
    if (e.pointerType === 'touch' || e.pointerType === 'pen') setDevice('touch');
    else if (screen !== 'drive') setDevice('mouse'); // nobody drives with the mouse: the hints go on naming keys
  };
  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || screen === 'drive' || ctx.device === 'mouse') return;
    // a nudge of the desk should not change the prompts: wait for a real movement
    moved += Math.abs(e.movementX) + Math.abs(e.movementY);
    if (moved > 40) { moved = 0; setDevice('mouse'); }
  };
  // A page that opens under a resting mouse has not been pointed at: whatever slides beneath the pointer waits for the mouse to move
  let spot = '', asleep: EventTarget[] = [];
  const onEnter = (e: PointerEvent) => { if (e.isTrusted && e.pointerType === 'mouse' && (!spot || spot === `${e.clientX} ${e.clientY}`)) { e.stopPropagation(); asleep.push(e.target!); } };
  const onSpot = (e: PointerEvent) => {
    const now = `${e.clientX} ${e.clientY}`, woken = asleep; if (e.pointerType !== 'mouse' || now === spot && e.type === 'pointermove') return; spot = now; asleep = [];
    for (const el of woken) if (e.type === 'pointermove' && (el as Element).matches(':hover')) el.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse', clientX: e.clientX, clientY: e.clientY }));
  };
  root.addEventListener('pointerenter', onEnter, true);
  window.addEventListener('pointerdown', onSpot, true);
  window.addEventListener('pointermove', onSpot, true);
  window.addEventListener('pointerdown', onPointerDown, true);
  window.addEventListener('pointermove', onPointerMove, true);
  // the mouse chooses by pointing: once the page has done what it does about that
  const onChoice = (e: Event) => { if (current && (e.type === 'click' || (e as PointerEvent).pointerType === 'mouse')) setTimeout(look); };
  root.addEventListener('click', onChoice, true);
  root.addEventListener('pointerover', onChoice, true);

  // The last letter belongs to the word, even when P would also take a machine out.
  const cheats = () => host.shed && !parked && !host.career.away && (current instanceof GarageScreen || current instanceof ShedScreen && !current.choosing) ? current : null;
  const type = (e: KeyboardEvent) => {
    const page = cheats(); if (!page || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    letters = e.key?.length === 1 ? (letters + e.key.toLowerCase()).slice(-5) : '';
    if (letters.endsWith('rose') && cheatRose(ctx, page instanceof GarageScreen)) { e.preventDefault(); e.stopImmediatePropagation(); letters = ''; return; }
    const id = SHED.find(c => letters.endsWith(PASSWORD[c]));
    if (id) { e.preventDefault(); e.stopImmediatePropagation(); letters = ''; page.cheat(id); look(); }
  };
  window.addEventListener('keydown', type);
  // the host may already have asked for another screen while the fonts were on their way
  const ready = Promise.race([loadFonts(), new Promise<void>(done => setTimeout(done, 5000))]).then(() => /* a letter that comes late is no reason to wait at the door */ { if (!disposed) { if (!current) show('title'); resize(); } });

  const api: GameUI = {
    ready,
    get screen() { return screen; },
    get typing() { const r = made.random; return screen === 'random' && r instanceof RandomScreen && r.typing; },
    touch: pad.state,

    nav(input: NavInput, device?: 'keyboard' | 'gamepad') {
      gesture();
      if (device) setDevice(device);
      if (screen === 'drive') { if (input === 'start') { host.sound('select'); show('pause'); } return; }
      const page = cheats();
      if (page) {
        arrows = (arrows + (input === 'up' ? 'u' : input === 'down' ? 'd' : '-')).slice(-8);
        if (arrows === 'uudduudd') { arrows = ''; page.cheat('all'); look(); return; }
      }
      current?.nav(input); look();
    },
    setDevice,

    go(next: UIScreen, data?: { spec: StageSpec; against?: string } | ResultsData | HillResult | DragCard | Reward) {
      stack.length = 0;
      if (next === 'stages' || next === 'random') stack.push('race');
      if (next === 'ready') {
        const d = results.data;
        if (d?.shed && d.standing) prepare(heatPlan(ctx, d.spec));
        else if (d?.shed && plan?.spec.id !== d.spec.id) prepare(drive(d.spec));
        stack.push(plan?.from ?? (plan?.spec.id.startsWith('random-') ? 'random' : 'stages'));
      }
      if (next === 'loading' && data) { const { spec, against, heat } = data as { spec: StageSpec; against?: string; heat?: boolean }; loading.begin(spec, against, heat); }
      if (next === 'hillScore' && data) hillScore.show(data as HillResult);
      if (next === 'slip' && data) slip.show(data as DragCard);
      if (next === 'results' && data) { const d = data as ResultsData; results.show(d); if (!d.ring && !d.dodge && host.shed?.pending) uncover = new Uncover(ctx, ['matador', ...d.found ?? []]); else if (d.found?.length) uncover = new Uncover(ctx, d.found); if (d.career) career.show(d, d.career); if (d.privateer) privateer.show(d, d.privateer); }
      if (next === 'lobby' && screen === 'drive' && host.shed?.pending && host.party?.view().me?.time != null) uncover = new Uncover(ctx, ['matador'], 'lobby');
      if (next === 'lobby' && data) (((made.lobby ??= make('lobby')!) as LobbyScreen).brought = data as Reward);
      show(next);
    },

    photo() { if (screen === 'drive') { host.sound('select'); ctx.open('photo', true); } },

    loadingProgress(done, label, leave) { loading.progress(done, label, leave); },
    scenery(stage, done) {
      backdrop.show(stage, done);
      if (!stage) curtain?.();
      if (!stage && ctx.arriving) { ctx.arriving = false; if (screen === 'title') current?.refresh?.(); else look(true); }
    },
    indoors(on) { backdrop.indoors(on); },
    portrait(source, box) { ctx.portrait.take(source, box, lookOf(host.getSettings())); },
    waiting(label) { backdrop.wait(screen === 'garage' ? label : null); },
    stageReady(info: RaceInfo) { if (race?.practice !== info.practice || !!race?.rival !== !!info.rival || !!race?.spec.hill !== !!info.spec.hill || !!race?.spec.arena !== !!info.spec.arena || once !== host.privateer.driving) delete made.pause; once = host.privateer.driving; race = info; lastMark = 0; down = false; loading.setPreview(info.preview); hud.choose(host.getSettings()); hud.begin(info);
      trick?.remove(); rear?.remove(); drag?.el.remove(); const car = info.dials?.car ?? host.getSettings().car, strip = isStrip(info.spec);
      pad.pedals(car === 'secondwind'); pad.camera(info.spec.arena === 'survive'); pad.gears(strip); drag = strip ? new StripHud(ctx, pad.lever) : undefined; if (drag) hud.el.firstElementChild!.append(drag.el);
      rear = monsterFrame(car) && !strip ? new RearSign(hud.trickSeat, pad, car === 'sixpence') : undefined;
      rear?.device(ctx.device === 'touch');
      trick = !info.spec.hill && !strip && (inShed(car) || car === 'moonster') ? new TrickSign(ctx, car, hud.trickSeat, pad.horn, info.body) : undefined;
    },

    hud(frame: HudFrame) { down = !!frame.climb?.down; lastMark = down ? frame.time : frame.climb?.height ?? frame.time; if (screen === 'drive') { hud.frame(frame); drag?.frame(frame); trick?.frame(frame); rear?.frame(frame); if (race?.dials?.car === 'secondwind') pad.crank(pedalState(frame.pose?.shed, frame.climb?.hill.hill)?.[2] ?? 0); } },
    split(event: SplitEvent) { hud.showSplit(event); },
    slipChanged() { slip.update(); },
    penalty(seconds, reason) { hud.showPenalty(seconds, reason); },
    replay(frame: ReplayFrame) { if (screen === 'replay') replayScreen?.frame(frame); },

    settingsChanged() { hud.choose(host.getSettings()); current?.enter?.(); },
    setHudVisible(visible) { hudWanted = visible; toggle(hud.el, 'is-hidden', !hudWanted); },
    partyChanged() { if (made.together instanceof TogetherScreen && screen === 'together') made.together.update(); if (made.lobby instanceof LobbyScreen) made.lobby.update(screen === 'lobby'); },
    shedChanged() { if (current instanceof ShedScreen) current.update(); else if (current instanceof GarageScreen) current.enter(); },
    ole() { if (screen === 'drive') ole(hud.el); },
    found(id) { ctx.toast('Yours now  ·  ' + CAR_SPEC[id].name); toastEl.appendChild(trickPic(id)); },
    toast: ctx.toast,

    dispose() {
      disposed = true; if (current instanceof Uncover) current.leave();
      window.removeEventListener('keydown', type);
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      root.removeEventListener('pointerenter', onEnter, true);
      window.removeEventListener('pointerdown', onSpot, true);
      window.removeEventListener('pointermove', onSpot, true);
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('pointermove', onPointerMove, true);
      root.removeEventListener('click', onChoice, true); root.removeEventListener('pointerover', onChoice, true);
      clearTimeout(toastTimer);
      while (root.firstChild) root.removeChild(root.firstChild);
      root.classList.remove('foc', 'compact', 'touching', 'dev-' + ctx.device);
    },
  };
  return api;
}
