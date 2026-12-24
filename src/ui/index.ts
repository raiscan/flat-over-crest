/**
 * The interface of Flat Over Crest. `createUI(root, host)` builds everything inside `root` (an empty element lying over
 * the canvas) and returns the handle the game talks to. See types.ts for who does what.
 */

import type { PlaceId, Settings, StageSpec } from '../contracts.ts';
import { fetchBytes } from '../shared/files.ts';
import type { GameUI, HudFrame, InputDevice, NavInput, RaceInfo, ReplayFrame, ResultsData, SplitEvent, UIHost, UIScreen } from './types.ts';
import type { Ctx, Screen } from './core.ts';
import { BACKDROP_CSS, Backdrop } from './backdrop.ts';
import { BASE_CSS } from './css.ts';
import { h, toggle } from './dom.ts';
import { stageTime } from './format.ts';
import { HUD_CSS, Hud } from './hud.ts';
import { GarageScreen, HowToScreen, MENUS_CSS, MainMenu, OptionsScreen, PauseScreen, RandomScreen, TitleScreen, WhoScreen } from './menus.ts';
import { lookOf, Portrait } from './portrait.ts';
import { LoadingScreen, PhotoScreen, RACE_CSS, ReplayScreen, ResultsScreen } from './race.ts';
import { ROUTE_CSS } from './route.ts';
import { STAGES_CSS, StagesScreen, ghostOn } from './stages.ts';
import { TOUCH_CSS, TouchPad } from './touch.ts';

export type * from './types.ts';

const FONTS: [family: string, weight: string, file: string][] = [
  ['FOC Cond', '500', 'ui/BarlowCondensed-Medium.woff2'],
  ['FOC Cond', '600', 'ui/BarlowCondensed-SemiBold.woff2'],
  ['FOC Cond', '700', 'ui/BarlowCondensed-Bold.woff2'],
  ['FOC Text', '400', 'ui/BarlowSemiCondensed-Regular.woff2'],
  ['FOC Text', '500', 'ui/BarlowSemiCondensed-Medium.woff2'],
];

async function loadFonts(): Promise<void> {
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
    style.textContent = BASE_CSS + ROUTE_CSS + MENUS_CSS + STAGES_CSS + BACKDROP_CSS + RACE_CSS + HUD_CSS + TOUCH_CSS;
    document.head.appendChild(style);
  }
  root.classList.add('foc');

  let screen: UIScreen = 'title';
  let current: Screen | null = null;
  const stack: UIScreen[] = [];
  let race: RaceInfo | null = null;
  let lastTime = 0;
  let hudWanted = true;
  let gestured = false;
  let disposed = false;

  const layer = h('div', '');
  layer.style.cssText = 'position:absolute;inset:0';
  const toastEl = h('div', 'foc-toast');
  let toastTimer = 0;

  const ctx: Ctx = {
    host, root, device: 'keyboard',
    open(next, remember = false) { if (remember) stack.push(screen); show(next); },
    back() { show(stack.pop() ?? 'menu'); },
    settings: () => host.getSettings(),
    change(edit) {
      const cur = host.getSettings();
      const next: Settings = structuredClone(cur);
      edit(next);
      host.setSettings(next);
      hud.setUnits(next.units); hud.setCar(next.car);
    },
    toast(text) {
      toastEl.textContent = text;
      toggle(toastEl, 'is-in', true);
      clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => toggle(toastEl, 'is-in', false), 2600);
    },
    racing: () => stack.includes('pause'),
    press(input) { api.nav(input); },
    portrait: new Portrait(),
  };

  const hud = new Hud(ctx);
  const pad = new TouchPad(ctx, { pause: () => { if (screen === 'drive') { host.sound('select'); show('pause'); } } });
  const backdrop = new Backdrop();
  for (const el of [backdrop.el, backdrop.dip, hud.el, pad.el, layer, backdrop.line, toastEl]) root.appendChild(el);
  hud.setUnits(host.getSettings().units); hud.setCar(host.getSettings().car);

  // wanted is enough: the host lets a ghost drive as soon as there is a run to show
  const startStage = (spec: StageSpec) => host.startStage(spec, { ghost: ghostOn() });

  // screens are built the first time they are needed
  const made: Partial<Record<UIScreen, Screen>> = {};
  const loading = new LoadingScreen(ctx);
  const results = new ResultsScreen(ctx, {
    next: startStage,
    replay: () => host.watchReplay(),
    retry: () => host.retry(),
    quit: () => host.quit(),
  });
  let replayScreen: ReplayScreen | null = null;
  function make(name: UIScreen): Screen | null {
    switch (name) {
      case 'title': return new TitleScreen(ctx);
      case 'who': return new WhoScreen(ctx);
      case 'menu': return new MainMenu(ctx);
      case 'stages': return new StagesScreen(ctx, startStage);
      case 'random': return new RandomScreen(ctx, startStage);
      case 'garage': return new GarageScreen(ctx);
      case 'options': return new OptionsScreen(ctx);
      case 'howto': return new HowToScreen(ctx);
      case 'pause': return new PauseScreen(ctx, {
        resume: () => show('drive'),
        retry: () => host.retry(),
        photo: () => ctx.open('photo', true),
        quit: () => host.quit(),
      });
      case 'photo': return new PhotoScreen(ctx);
      case 'loading': return loading;
      case 'results': return results;
      case 'replay': return (replayScreen = new ReplayScreen(ctx, () => { if (results.data) show('results'); else host.quit(); }));
      default: return null; // 'drive' has no screen: the HUD is its own layer
    }
  }

  function placeNow(): PlaceId | null {
    return current?.place?.() ?? (screen === 'drive' || screen === 'pause' || screen === 'photo' || screen === 'results' || screen === 'replay' || screen === 'loading' ? race?.spec.place ?? null : null);
  }

  function show(next: UIScreen): void {
    const old = current;
    if (old) {
      old.leave?.();
      const el = old.el;
      el.classList.remove('is-in'); el.classList.add('is-out');
      setTimeout(() => { if (current?.el !== el) el.remove(); }, 240);
    }
    screen = next;
    current = made[next] ?? (made[next] = make(next) ?? undefined) ?? null;
    if (next === 'pause' && current instanceof PauseScreen && race) current.setInfo(race.spec.name, stageTime(lastTime));
    if (current) {
      const el = current.el;
      el.classList.remove('is-out', 'is-in');
      layer.appendChild(el);
      void el.offsetWidth; // start the entrance from the hidden state
      el.classList.add('is-in');
      current.refresh?.();
      current.enter?.();
    }
    const driving = next === 'drive';
    toggle(hud.el, 'is-in', driving);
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
  function setDevice(device: InputDevice): void {
    if (device === ctx.device) return;
    root.classList.remove('dev-' + ctx.device);
    ctx.device = device;
    root.classList.add('dev-' + device);
    if (device !== 'touch') pad.state.active = false;
    toggle(root, 'touching', screen === 'drive' && device === 'touch');
    current?.refresh?.();
    hud.drawPrompts();
    if (screen === 'drive') hud.measure();
  }
  root.classList.add('dev-' + ctx.device);
  function gesture(): void { if (!gestured) { gestured = true; host.firstGesture(); } }
  let moved = 0;
  const onPointerDown = (e: PointerEvent) => { gesture(); setDevice(e.pointerType === 'touch' || e.pointerType === 'pen' ? 'touch' : 'mouse'); };
  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || screen === 'drive' || ctx.device === 'mouse') return;
    // a nudge of the desk should not change the prompts: wait for a real movement
    moved += Math.abs(e.movementX) + Math.abs(e.movementY);
    if (moved > 40) { moved = 0; setDevice('mouse'); }
  };
  window.addEventListener('pointerdown', onPointerDown, true);
  window.addEventListener('pointermove', onPointerMove, true);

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
      current?.nav(input);
    },
    setDevice,

    go(next: UIScreen, data?: { spec: StageSpec } | ResultsData) {
      stack.length = 0;
      if (next === 'loading' && data) loading.begin((data as { spec: StageSpec }).spec);
      if (next === 'results' && data) results.show(data as ResultsData);
      show(next);
    },

    photo() { if (screen === 'drive') { host.sound('select'); ctx.open('photo', true); } },

    loadingProgress(done, label) { loading.progress(done, label); },
    scenery(stage, done) { backdrop.show(stage, done); },
    indoors(on) { backdrop.indoors(on); },
    portrait(source, box) { ctx.portrait.take(source, box, lookOf(host.getSettings())); },
    waiting(label) { backdrop.wait(screen === 'garage' ? label : null); },
    stageReady(info: RaceInfo) { race = info; lastTime = 0; loading.setPreview(info.preview); hud.setUnits(host.getSettings().units); hud.setCar(host.getSettings().car); hud.begin(info); },

    hud(frame: HudFrame) { lastTime = frame.time; if (screen === 'drive') hud.frame(frame); },
    split(event: SplitEvent) { hud.showSplit(event); },
    penalty(seconds, reason) { hud.showPenalty(seconds, reason); },
    replay(frame: ReplayFrame) { if (screen === 'replay') replayScreen?.frame(frame); },

    settingsChanged() { hud.setUnits(host.getSettings().units); hud.setCar(host.getSettings().car); current?.enter?.(); },
    setHudVisible(visible) { hudWanted = visible; toggle(hud.el, 'is-hidden', !hudWanted); },
    toast: ctx.toast,

    dispose() {
      disposed = true;
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('pointermove', onPointerMove, true);
      clearTimeout(toastTimer);
      while (root.firstChild) root.removeChild(root.firstChild);
      root.classList.remove('foc', 'compact', 'touching', 'dev-' + ctx.device);
    },
  };
  return api;
}
