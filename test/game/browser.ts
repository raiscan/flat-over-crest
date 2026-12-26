import type { CameraMode, StageData } from '../../src/contracts.ts';
import { startGame } from '../../src/game/index.ts';
import { makePreview } from '../../src/game/rules.ts';
import { Stages } from '../../src/game/stages.ts';
import { World } from '../../src/gfx/world.ts';
import { unpackTree } from '../../src/shared/pack.ts';
import { createGround } from '../../src/stage/index.ts';

const realRaf = window.requestAnimationFrame.bind(window);
const load = Stages.prototype.load, frame = World.prototype.frame;
const drawTimes: number[] = [];
let time = performance.now(), last = time, manual = false, render = true;
let queue: FrameRequestCallback[] = [];
let world: World | undefined, road: StageData['road'] | undefined;
let padOn = false;
const raw = {
  index: 0, connected: true, mapping: '', axes: [0, 0, -1, 0, 0, -1, 0, 0],
  buttons: Array.from({ length: 11 }, () => ({ pressed: false, value: 0, touched: false })),
};
navigator.getGamepads = () => padOn ? [raw as unknown as Gamepad] : [];
const audio = window.AudioContext;
if (audio) {
  // The page still exercises all of its audio state transitions with real, muted browser audio.
  window.AudioContext = class extends audio {
    constructor(options?: AudioContextOptions) {
      super(options);
      const gain = this.createGain();
      gain.gain.value = 0;
      gain.connect(this.destination);
      Object.defineProperty(this, 'destination', { value: gain });
    }
  };
}
document.hasFocus = () => true;
window.requestAnimationFrame = callback => {
  if (manual) { queue.push(callback); return 0; }
  return realRaf(stamp => {
    time += Math.max(0, stamp - Math.max(last, 0)); last = stamp;
    callback(time);
  });
};
World.prototype.frame = function (scene) {
  world = this;
  if (render) frame.call(this, scene);
};
Stages.prototype.load = async function (spec) {
  if (this.current?.stage.spec.id === spec.id) return this.current;
  if (!spec.id.startsWith('glen-')) return load.call(this, spec);
  const response = await fetch('/cache/stages/' + spec.id + '.bin');
  if (!response.ok) return load.call(this, spec);
  const stage = unpackTree<StageData>(await response.arrayBuffer());
  road = stage.road;
  stage.medals = { gold: stage.road.length / 24, silver: stage.road.length / 19, bronze: stage.road.length / 7 + 45 };
  return { stage, ground: createGround(stage), preview: makePreview(stage.road, stage.splits, stage.medals) };
};

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const until = async (condition: () => boolean, message: string, frames = 400) => {
  for (let i = 0; i < frames; i++) {
    if (condition()) return;
    if (window.game?.state.error) throw new Error(window.game.state.error);
    await wait(40);
  }
  throw new Error(message);
};
function check(value: unknown, message: string): void { if (!value) throw new Error(message); }
/** false: the game keeps the key for itself, the browser does nothing with it */
function key(code: string, down = true, repeat = false): boolean {
  return window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, repeat, bubbles: true, cancelable: true }));
}
const chosen = () => document.querySelector('.foc-results .foc-action.is-focus')?.textContent;
function press(page: string, label: RegExp): void {
  const b = Array.from(document.querySelectorAll<HTMLElement>(`${page} button`)).find(el => label.test(el.textContent ?? ''));
  check(b, `No button ${label} on ${page}`); b!.click();
}
function tap(code: string): void { key(code); key(code, false); }
function button(index: number, down: boolean): void {
  raw.buttons[index].pressed = down;
  raw.buttons[index].value = Number(down);
}
function flush(delta: number, frames: number): void {
  for (let i = 0; i < frames; i++) {
    const next = queue; queue = [];
    time += delta;
    const start = performance.now();
    for (const fn of next) fn(time);
    if (next.length && !render) drawTimes.push(performance.now() - start);
  }
}
async function manualFrames<T>(fn: () => T): Promise<T> {
  manual = true;
  await new Promise(resolve => realRaf(resolve));
  try { return fn(); }
  finally {
    manual = false;
    last = performance.now();
    const next = queue; queue = [];
    for (const callback of next) window.requestAnimationFrame(callback);
  }
}
async function send(path: string, payload: BodyInit): Promise<void> {
  await fetch(path, { method: 'POST', body: payload });
}
async function shot(name: string): Promise<void> {
  const image = await world?.snapshot();
  if (image?.size) await send('/capture/' + name, image);
}

async function run(): Promise<Record<string, unknown>> {
  startGame();
  const g = window.game!;
  await until(() => !!document.querySelector('.foc-title.is-in'), 'Title did not appear');
  const titleMs = Math.round(performance.now());
  await until(() => g.state.ready, 'Menu came up without its film', 1800);
  check(g.state.stage?.id === 'glen-1', 'Title did not load Glen Corrie');
  tap('Enter');
  await until(() => g.state.screen === 'who', 'The first start did not ask who is driving');
  tap('ArrowDown'); tap('Enter');
  await until(() => ['menu', 'present'].includes(g.state.screen), 'Keyboard did not answer the first question');
  if (g.state.screen === 'present') { // at Christmas something lies there first
    tap('Escape'); await until(() => !!document.querySelector('.foc-present.open'), 'The present did not open'); tap('Escape');
    await until(() => g.state.screen === 'menu', 'The present did not lead to the menu');
  }
  check(JSON.parse(localStorage.getItem('foc.v1.settings')!).help === 'light', 'The answer about the driver was not kept');
  tap('Enter'); check(g.state.screen === 'stages', 'Rally did not open the stages');
  tap('Enter'); check(g.state.screen === 'ready', 'The page before the road did not come up');
  tap('Enter'); await until(() => g.state.screen === 'drive', 'Go! did not start the stage');
  check(g.state.phase === 'intro' && g.state.stage?.id === 'glen-1', 'Expected fly-by');
  render = false;
  await manualFrames(() => {
    tap('ArrowUp'); flush(1000 / 120, 1);
    check(g.state.phase === 'countdown', 'Keyboard did not skip fly-by');
    key('ArrowUp'); flush(1000 / 120, 20);
    check(g.state.car!.speed === 0 && g.state.car!.rpm > 1300, 'Count-down failed to hold the revving car');
    flush(1000 / 120, 590);
    check(g.state.phase === 'running', 'Five-second countdown did not release the car');
    flush(1000 / 120, 112); key('ArrowUp', false);
    check(g.state.car!.speed > 4, 'Keyboard did not drive');
    tap('KeyC'); flush(1000 / 120, 2);
    check(g.state.scene.camera.mode === 'far', 'Keyboard did not switch camera');
    tap('Escape'); flush(1000 / 120, 1);
    check(g.state.screen === 'pause', 'Escape did not pause');
    const pausedTime = g.now();
    flush(100, 15);
    check(g.now() === pausedTime, 'Pause advanced simulation');
    tap('Escape'); flush(1000 / 120, 1);
    check(g.state.screen === 'drive', 'Escape did not resume');
    const beforeBlur = g.now();
    window.dispatchEvent(new Event('blur')); flush(100, 5);
    check(g.now() === beforeBlur, 'Lost window focus advanced the stage');
    window.dispatchEvent(new Event('focus')); flush(1000 / 120, 1);
    padOn = true; raw.axes[5] = 1; flush(1000 / 120, 65);
    check(g.state.car!.throttle > 0.5, 'Raw Firefox Xbox trigger did not drive');
    button(3, true); flush(1000 / 120, 2); button(3, false);
    check(g.state.scene.camera.mode === 'bonnet', 'Controller did not switch camera');
    padOn = false; flush(1000 / 120, 2);
    check(g.state.screen === 'pause', 'Controller removal did not pause');
    tap('Escape');
    check(!key('Tab') && g.state.screen === 'drive', 'Tab left the game while driving'); key('Tab', false);
    tap('KeyP'); check(g.state.screen === 'photo', 'P did not open photo mode');
    tap('Escape'); check(g.state.screen === 'drive', 'Photo mode did not return to the wheel');
  });
  window.dispatchEvent(new Event('blur')); await wait(300);
  check(g.state.screen === 'pause', 'The run did not wait on the pause page while the window was elsewhere');
  window.dispatchEvent(new Event('focus'));

  tap('Escape'); press('.foc-pause', /start|again|retry/i);
  await until(() => g.state.screen === 'drive' && g.state.phase === 'intro', 'The pause page did not start the stage again');
  g.skipCountdown(); g.drive('bot'); key('ArrowUp'); // a foot stays on the pedal all the way
  const modes: CameraMode[] = ['chase', 'far', 'bonnet', 'bumper', 'cockpit'];
  const crossings: number[] = [];
  const strip = new URLSearchParams(location.search).has('pictures');
  const r = road!;
  let bend = 300, crest = 670;
  for (let i = Math.round(-r.s0 + 180); i < r.length + r.s0 - 150; i++) {
    if (Math.abs(r.k[i]) > Math.abs(r.k[bend - r.s0])) bend = i + r.s0;
    if (r.grade[i - 8] - r.grade[i + 8] > r.grade[crest - r.s0 - 8] - r.grade[crest - r.s0 + 8]) crest = i + r.s0;
  }
  const distances = [bend, crest].sort((a, b) => a - b);
  let attempts = 0, previousCamera = -1;
  while (g.state.phase === 'running' && attempts++ < 160) {
    await manualFrames(() => {
      const camera = Math.min(modes.length - 1, Math.floor(g.state.car!.s / (r.length / modes.length)));
      if (camera >= 0 && previousCamera !== camera) { previousCamera = camera; g.setCamera(modes[camera]); crossings.push(g.state.car!.s); }
      const step = attempts % 2 ? 1000 / 120 : 1000 / 144;
      if (strip && distances.length && g.state.car!.s > distances[0] - 65) {
        for (let i = 0; i < 288 && g.state.phase === 'running' && g.state.car!.s < distances[0]; i++) flush(step, 1);
      } else flush(step, Math.floor(2000 / step));
    });
    if (strip && distances.length && g.state.car!.s >= distances[0]) {
      const tag = distances.shift() === bend ? 'corner' : 'crest';
      render = true;
      for (const mode of modes) {
        g.setCamera(mode);
        await manualFrames(() => flush(1000 / 120, 2));
        await shot(tag + '-' + mode);
      }
      render = false;
    }
  }
  check(g.state.screen === 'results', 'Bot did not finish the full stage through the fixed loop');
  const raceTime = g.now();
  check(raceTime > 50 && raceTime < 240, 'Unexpected stage time ' + raceTime);
  check(crossings.length === 5, 'Bot did not use every driving camera');
  const first = chosen(); check(first, 'The results offer nothing');
  key('ArrowUp', true, true); tap('Space'); tap('ArrowRight');
  check(g.state.screen === 'results' && chosen() === first, 'Fingers that were still driving chose something on the results page');
  await wait(1200); key('ArrowUp', true, true);
  check(chosen() === first, 'A pedal held over the line moved through the results');
  key('ArrowUp', false); tap('ArrowRight');
  check(chosen() !== first, 'The results do not answer the keys');
  press('.foc-results', /replay/i);
  check(g.state.screen === 'replay', 'Replay could not be opened from results');
  await manualFrames(() => {
    flush(1000 / 60, 60); tap('Enter'); flush(1000 / 60, 1);
    const paused = g.state.replay.time; flush(1000 / 60, 20);
    check(g.state.replay.time === paused, 'Paused replay advanced');
    tap('ArrowUp'); tap('ArrowLeft'); tap('KeyE'); flush(1000 / 60, 4);
    check(g.state.replay.time > paused + 8 && g.state.replay.speed < 1 && g.state.replay.cameraName === 'Chase', 'Replay seek, slow motion or camera failed');
    tap('Escape'); flush(1000 / 60, 2);
  });
  check(g.state.screen === 'results', 'Back failed to exit replay');
  press('.foc-results', /again/i); await until(() => g.state.screen === 'drive', 'Try again did not start the stage');
  g.skipCountdown(); await manualFrames(() => flush(1000 / 60, 3));
  check(!!g.state.scene.ghost, 'The first run did not come back as a ghost');
  await manualFrames(() => flush(1000 / 60, 60)); // this run is the next ghost, and has to be longer than the look at it below
  g.finish(); check(g.state.screen === 'results', 'The run did not end');
  press('.foc-results', /next/i);
  await until(() => g.state.screen === 'ready', 'Next stage did not lead to the page before the road');
  check(document.querySelector('.foc-ready .name')?.textContent === 'Black Water', 'The page before the road does not name the next one');
  tap('Enter');
  await until(() => g.state.stage?.id === 'glen-2' && g.state.screen === 'drive', 'Go! did not start the next stage', 1500);
  await g.start('glen-1');
  const mem = () => (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize;
  const collect = (window as Window & { testCollect?: () => Promise<void> }).testCollect;
  await collect?.();
  const heaps = [mem()];
  for (let i = 0; i < 10; i++) {
    await g.start('glen-1'); g.skipCountdown(); await manualFrames(() => flush(1000 / 60, 3));
    check(g.state.screen === 'drive' && g.state.phase === 'running', 'Restart ' + (i + 1) + ' failed');
    check(!!g.state.scene.ghost, 'Best-run ghost did not appear after restart');
    heaps.push(mem());
  }
  await collect?.();
  heaps.push(mem());
  if (strip) {
    render = true;
    g.teleport(bend); tap('Escape'); tap('ArrowDown'); tap('ArrowDown'); tap('Enter');
    await manualFrames(() => flush(1000 / 60, 2));
    if (g.state.screen === 'photo') await shot('photo');
    render = false;
  }
  await g.start('headless-verification');
  check(g.state.stage?.id.startsWith('random-'), 'Random stage failed');
  const measured = drawTimes.slice(30).sort((a, b) => a - b);
  return { titleMs, raceTime, crossings, heaps, gameFrameMedian: measured[Math.floor(measured.length * 0.5)],
    gameFrameP95: measured[Math.floor(measured.length * 0.95)], samples: measured.length, next: 'glen-2', random: g.state.stage?.id };
}
/** Firefox leaves the message out of the stack */ const told = (e: any) => { const what = String(e), way = String(e?.stack ?? ''); return way.includes(what) ? way : `${what}\n${way}`; };
window.addEventListener('error', e => void send('/progress', told(e.error ?? e.message)));
void run().then(result => send('/result', JSON.stringify({ ok: true, ...result })), error =>
  send('/result', JSON.stringify({ ok: false, error: told(error), at: { screen: window.game?.state.screen, phase: window.game?.state.phase, ready: window.game?.state.ready, stage: window.game?.state.stage?.id, seconds: Math.round(performance.now() / 1000) } })));
