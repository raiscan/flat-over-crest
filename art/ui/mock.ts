/**
 * A stand-in for the game, so the interface can be built and photographed on its own: a painted still for the 3D picture,
 * a host that remembers settings in memory, made-up roads, and a little car that "drives" a stage by numbers.
 *
 *   bun tools/dev.ts --port 5311      then open  http://127.0.0.1:5311/art/ui/mock.html
 *   ?scene=title|menu|race|stages|random|garage|hills|options|howto|controls|loading|countdown|hud|split|wrong|pause|results|replay|photo|touch
 *   &bg=forest|snow|evening   &device=keyboard|gamepad|mouse|touch   &t=<seconds into the stage>
 *   &units=kmh   &tab=<options page 0..3>   &car=vesper|tarn|trophee|dorata   &metal=0|1|2   (scene=sheet shows every sign)
 * Keys: arrows, Enter, Esc (back or pause), Q and E (pages), P (pause/start).
 */
import { createUI } from '../../src/ui/index.ts';
import type { GameUI, HudFrame, RaceInfo, ReplayFrame, ResultsData, StagePreview, StageRecord, UIHost } from '../../src/ui/types.ts';
import { setFileBase } from '../../src/shared/files.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { Purse } from '../../src/game/purse.ts';
import { TRACKS } from '../../src/stage/stages.ts';
import { CARS, CAR_SPEC, liveryOf, Surface, type CarId, type NoteMod, type PaceNote, type PlaceId, type Settings, type StageSpec } from '../../src/contracts.ts';

setFileBase('/assets/');
const q = new URLSearchParams(location.search);
const scene = q.get('scene') ?? 'title';
const bg = q.get('bg') ?? 'forest';

// ------------------------------------------------------------------ a painted still in place of the 3D picture
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function paint(): void {
  const c = document.getElementById('bg') as HTMLCanvasElement;
  const w = (c.width = innerWidth * devicePixelRatio), h = (c.height = innerHeight * devicePixelRatio);
  const g = c.getContext('2d')!;
  const P = {
    forest: { sky: ['#8d9aa0', '#b9c1c1', '#c9cdc8'], fog: '#b4bcbb', tree: [40, 52, 46], ground: ['#59564b', '#3d3a32'], road: ['#8a8474', '#6e6859'] },
    snow: { sky: ['#cfd9e6', '#eef2f6', '#ffffff'], fog: '#f1f4f7', tree: [70, 86, 92], ground: ['#f4f6f8', '#dfe6ec'], road: ['#f8fafb', '#e6ebef'] },
    evening: { sky: ['#5d6f8c', '#e0a560', '#f6d28a'], fog: '#e9b877', tree: [44, 38, 24], ground: ['#7a6532', '#4d3f1f'], road: ['#c9ab72', '#9c8452'] },
  }[bg as 'forest' | 'snow' | 'evening'] ?? null;
  if (!P) return;
  const sky = g.createLinearGradient(0, 0, 0, h * 0.56);
  sky.addColorStop(0, P.sky[0]); sky.addColorStop(0.7, P.sky[1]); sky.addColorStop(1, P.sky[2]);
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const horizon = h * 0.54, r = rng(7);
  // rows of spruce, nearer rows darker and taller, with a gap where the road goes
  for (let row = 0; row < 7; row++) {
    const depth = row / 6, base = horizon + depth * depth * h * 0.1, size = h * (0.07 + depth * 0.3);
    const fog = 1 - (0.25 + depth * 0.75);
    const fn = parseInt(P.fog.slice(1), 16), f = [(fn >> 16) & 255, (fn >> 8) & 255, fn & 255];
    g.fillStyle = `rgb(${Math.round(P.tree[0] * (1 - fog) + f[0] * fog)},${Math.round(P.tree[1] * (1 - fog) + f[1] * fog)},${Math.round(P.tree[2] * (1 - fog) + f[2] * fog)})`;
    const gap = w * (0.05 + depth * 0.2);
    for (let x = -size; x < w + size; x += size * (0.22 + r() * 0.2)) {
      if (Math.abs(x - w * 0.5) < gap) continue;
      const th = size * (0.7 + r() * 0.6), tw = th * 0.2;
      g.beginPath(); g.moveTo(x, base - th); g.lineTo(x + tw, base + 4); g.lineTo(x - tw, base + 4); g.closePath(); g.fill();
    }
  }
  const gr = g.createLinearGradient(0, horizon, 0, h);
  gr.addColorStop(0, P.ground[0]); gr.addColorStop(1, P.ground[1]);
  g.fillStyle = gr; g.fillRect(0, horizon + h * 0.08, w, h);
  const rd = g.createLinearGradient(0, horizon, 0, h);
  rd.addColorStop(0, P.road[0]); rd.addColorStop(1, P.road[1]);
  g.fillStyle = rd;
  g.beginPath(); g.moveTo(w * 0.47, horizon + h * 0.06); g.lineTo(w * 0.53, horizon + h * 0.06); g.lineTo(w * 0.92, h); g.lineTo(w * 0.08, h); g.closePath(); g.fill();
  // grain, so the still is not suspiciously clean
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
}
paint();
addEventListener('resize', paint);

// ------------------------------------------------------------------ made-up stages
const NAMES: Record<PlaceId, [string, string]> = {
  glen: ['Corrie Burn', 'Blackwater Rigg'], jarvi: ['Koivuranta', 'Hirvimäki'], fjell: ['Storsjön', 'Vargberget'],
  col: ['Les Lacets', 'Pas du Loup'], terra: ['Monte Ocra', 'Valle Secca'],
};
const LOOK: Record<PlaceId, [StageSpec['look'], StageSpec['look']]> = {
  glen: ['glen_mist', 'glen_rain'], jarvi: ['jarvi_evening', 'jarvi_day'], fjell: ['fjell_dusk', 'fjell_night'], col: ['col_storm', 'col_clear'], terra: ['terra_low', 'terra_noon'],
};
const stages: StageSpec[] = [];
(['glen', 'jarvi', 'fjell', 'col', 'terra'] as PlaceId[]).forEach((place, i) => {
  for (let k = 0; k < 2; k++) stages.push({ id: `${place}-${k + 1}`, name: NAMES[place][k], place, look: LOOK[place][k], seed: 1000 + i * 17 + k * 5, length: 3800 + ((i * 7 + k * 13) % 9) * 420, difficulty: 0.25 + ((i + k * 2) % 4) * 0.18 });
});

function hash(text: string): number { let x = 2166136261; for (let i = 0; i < text.length; i++) x = Math.imul(x ^ text.charCodeAt(i), 16777619); return x >>> 0; }

function makePreview(spec: StageSpec): StagePreview {
  const r = rng(spec.seed), n = 500, step = spec.length / (n - 1);
  const xz = new Float32Array(n * 2), y = new Float32Array(n);
  let psi = r() * 6.28, k = 0, x = 0, z = 0, target = 0, hold = 0;
  const hill = [r() * 6, r() * 6, r() * 6], col = spec.place === 'col';
  for (let i = 0; i < n; i++) {
    if (hold-- <= 0) { hold = 6 + r() * 26; const sharp = r() < 0.2 + spec.difficulty * 0.3; target = (r() - 0.5) * (sharp ? 0.05 : 0.014) * (0.6 + spec.difficulty); }
    k += (target - k) * 0.2; psi += k * step;
    x += -Math.sin(psi) * step; z += -Math.cos(psi) * step;
    xz[i * 2] = x; xz[i * 2 + 1] = z;
    const t = i / n;
    y[i] = 240 + Math.sin(t * 5 + hill[0]) * 22 + Math.sin(t * 13 + hill[1]) * 9 + Math.sin(t * 31 + hill[2]) * 3 + (col ? t * 260 : 0);
  }
  const base = spec.length / 17.5;
  const surf = { glen: Surface.Gravel, jarvi: Surface.Gravel, fjell: Surface.Snow, col: Surface.WetTarmac, terra: Surface.Dirt }[spec.place];
  return { length: spec.length, xz, y, surfaces: [surf], medals: { gold: base, silver: base * 1.08, bronze: base * 1.2 }, splits: [spec.length * 0.33, spec.length * 0.66] };
}

function makeNotes(spec: StageSpec): PaceNote[] {
  const r = rng(spec.seed ^ 0x55aa), notes: PaceNote[] = [];
  const mods: NoteMod[][] = [[], [], [], ['tightens'], ['long'], ['dontcut'], ['opens'], ['overcrest'], ['narrows'], ['cut'], ['short']];
  let s = 60;
  // the first few are chosen to show the range of signs in the screenshots
  const opening: Partial<PaceNote>[] = [
    { kind: 'corner', dir: 'R', grade: 5 }, { kind: 'corner', dir: 'L', grade: 3, mods: ['tightens'] }, { kind: 'crest' }, { kind: 'corner', dir: 'R', grade: 0 },
    { kind: 'jump' }, { kind: 'corner', dir: 'L', grade: 6 }, { kind: 'corner', dir: 'R', grade: 2, mods: ['dontcut'] }, { kind: 'water' }, { kind: 'corner', dir: 'L', grade: 4, mods: ['long'] },
    { kind: 'caution' }, { kind: 'corner', dir: 'R', grade: 1 }, { kind: 'bridge' }, { kind: 'dip' },
  ];
  let i = 0;
  while (s < spec.length - 120) {
    const o = opening[i++];
    const roll = r();
    const kind: PaceNote['kind'] = o?.kind ?? (roll < 0.68 ? 'corner' : roll < 0.78 ? 'crest' : roll < 0.84 ? 'jump' : roll < 0.88 ? 'dip' : roll < 0.92 ? 'water' : roll < 0.95 ? 'bridge' : 'caution');
    const len = 30 + r() * 60, gap = Math.round((40 + r() * 140) / 10) * 10;
    const n: PaceNote = { s, apex: s + len / 2, kind, mods: o?.mods ?? (kind === 'corner' ? mods[Math.floor(r() * mods.length)] : []), gap, into: gap < 60, text: '', voice: [] };
    if (kind === 'corner') { n.dir = o?.dir ?? (r() < 0.5 ? 'L' : 'R'); n.grade = o?.grade ?? Math.floor(r() * 7); }
    notes.push(n);
    s += len + gap;
  }
  notes.push({ s: spec.length - 40, apex: spec.length, kind: 'finish', mods: [], gap: 0, into: false, text: 'Finish', voice: [] });
  return notes;
}

// ------------------------------------------------------------------ the host
let settings: Settings = {
  ...structuredClone(DEFAULTS), asked: true, rayTracing: false, number: 7, units: q.get('units') === 'kmh' ? 'kmh' : 'mph',
  car: (CARS as readonly string[]).includes(q.get('car') ?? '') ? q.get('car') as CarId : 'vesper', metal: (Number(q.get('metal') ?? 0) % 3) as 0 | 1 | 2,
};
const records = new Map<string, StageRecord>([
  ['glen-1', { best: 233.41, medal: 'silver', splits: [78.2, 155.9, 233.41] }],
  ['glen-2', { best: 251.07, medal: 'gold', splits: [84.0, 170.1, 251.07] }],
  ['jarvi-1', { best: 301.5, medal: 'bronze', splits: [100, 201, 301.5] }],
]);
const log = (...a: unknown[]) => console.log('[host]', ...a);

let ui!: GameUI;
let run: { spec: StageSpec; info: RaceInfo; t0: number; paused: number } | null = null;
let replayOn = false;
const frame: HudFrame = { speed: 0, gear: 0, rpm: 900, rpmRedline: 0, rpmMax: 0, shiftLight: false, time: 0, countdown: 6, s: 0, penalty: 0, wrongWay: false, resetPrompt: false, photoHint: false, ghostGap: NaN, ghostS: NaN };
const rframe: ReplayFrame = { time: 0, duration: 233, playing: true, speed: 1, cameraName: 'Trackside' };

function results(spec: StageSpec): ResultsData {
  const p = makePreview(spec), rec = records.get(spec.id) ?? null;
  const time = p.medals.gold * 1.045;
  const i = stages.findIndex(s => s.id === spec.id);
  return {
    spec, time, penalty: 5, medal: 'silver', medals: p.medals,
    splits: [{ time: time * 0.33, delta: -0.84 }, { time: time * 0.665, delta: 0.37 }, { time, delta: rec ? time - rec.best : NaN }],
    against: rec ? 'best' : 'none', previousBest: rec ? rec.best : null, record: !rec || time < rec.best, topSpeed: 44.2, longestJump: 23, next: stages[i + 1] ?? null,
  };
}

function begin(spec: StageSpec, ghost: boolean, quick = false): void {
  ui.go('loading', { spec });
  const labels = ['Laying the road', 'Shaping the hills', 'Planting the forest', 'Placing the marshals', 'Warming the engine'];
  let done = quick ? 1 : 0;
  const tick = () => {
    done = Math.min(1, done + 0.02);
    ui.loadingProgress(done, labels[Math.min(labels.length - 1, Math.floor(done * labels.length))]);
    if (done < 1) { setTimeout(tick, 50); return; }
    const info: RaceInfo = { spec, preview: makePreview(spec), notes: makeNotes(spec), record: records.get(spec.id) ?? null, ghost };
    ui.stageReady(info);
    run = { spec, info, t0: performance.now() + 6000, paused: 0 };
    ui.go('drive');
  };
  if (!quick) tick();
  else { const info: RaceInfo = { spec, preview: makePreview(spec), notes: makeNotes(spec), record: records.get(spec.id) ?? null, ghost }; ui.stageReady(info); run = { spec, info, t0: performance.now() + 6000, paused: 0 }; }
}

// The mock has its own coins and cars. Pictures of the garage must never change the player's purse.
let saved = JSON.stringify({ coins: 240, things: ['car:trophee', 'car:dorata', 'paint:1', 'paint:2'] });
const purse = new Purse(stages, id => records.get(id)?.medal, () => ({ getItem: () => saved, setItem: (_, value) => { saved = value; } }));
purse.fresh.length = 0; // the medals in the mock have already paid out
purse.gift = () => 0; // go to the chosen screen even at Christmas
const host: UIHost = {
  stages, tracks: TRACKS, purse,
  career: { away: null, begun: false, leave() {} }, privateer: { on: false, leave() {} },
  dust: { on: null, best: {}, arrived: {}, roads: [], roadsOpen: false },
  rwc: { on: null, won: 0, roads: stages }, rxwc: { on: null, won: 0, roads: [] },
  getSettings: () => settings,
  setSettings(next) { settings = next; log('settings', next.car, next.metal, JSON.stringify(liveryOf(next)), next.quality); },
  randomStage(seedText, place, length = 5000, difficulty = 0.5) {
    const seed = hash(seedText + (place ?? '') + length + difficulty);
    const pl = place ?? (['glen', 'jarvi', 'fjell', 'col', 'terra'] as PlaceId[])[seed % 5];
    const a = ['Upper', 'Lower', 'Old', 'Long', 'High', 'Far'][seed % 6], b = ['Moss', 'Birch', 'Raven', 'Otter', 'Heather', 'Stone'][(seed >>> 4) % 6], c = ['Road', 'Loop', 'Rigg', 'Pass', 'Track', 'Lane'][(seed >>> 8) % 6];
    return { id: `random-${pl}-${seed}`, name: `${a} ${b} ${c}`, place: pl, look: LOOK[pl][seed % 2], seed, length, difficulty };
  },
  preview: spec => new Promise(done => setTimeout(() => done(makePreview(spec)), 120)),
  record: id => records.get(id) ?? null,
  resetProgress() { records.clear(); log('progress wiped'); },
  startStage(spec, o) { log('start', spec.id, o); begin(spec, o.ghost); },
  retry() { log('retry'); if (run) begin(run.spec, run.info.ghost); },
  quit() { log('quit'); run = null; replayOn = false; ui.go('menu'); },
  watchReplay() { log('replay'); replayOn = true; rframe.time = 0; ui.go('replay'); },
  replay(c) {
    log('replay', JSON.stringify(c));
    if (c.type === 'toggle') rframe.playing = !rframe.playing; else if (c.type === 'speed') rframe.speed = c.value; else if (c.type === 'seek') rframe.time = c.time;
    else if (c.type === 'step') rframe.time = Math.max(0, rframe.time + c.seconds); else if (c.type === 'camera') rframe.cameraName = rframe.cameraName === 'Trackside' ? 'Helicopter' : 'Trackside'; else replayOn = false;
  },
  resetCar() { log('reset car'); ui.penalty(5, 'Car reset'); },
  nextCamera() { log('camera'); },
  photo(p) { log('photo', JSON.stringify(p)); },
  photoShoot() { log('shoot'); ui.toast('Picture saved'); },
  screenChanged(s, place) { log('screen', s, place); },
  sound(name) { log('sound', name); /* written down, never played: it is the middle of the night */ },
  firstGesture() { log('first gesture'); },
};

ui = createUI(document.getElementById('ui')!, host);

// ------------------------------------------------------------------ the pretend car
const fixedT = q.has('t') ? Number(q.get('t')) : NaN;
let last = performance.now(), sentSplit = 0;
function loop(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (run && ui.screen === 'drive') {
    const t = Number.isNaN(fixedT) ? (now - run.t0) / 1000 : fixedT;
    frame.countdown = Number.isNaN(fixedT) ? -t : (scene === 'countdown' ? 2.4 : -20);
    const time = Math.max(0, t);
    frame.time = time;
    const v = time <= 0 ? 0 : 24 + Math.sin(time * 0.7) * 10 + Math.sin(time * 0.23) * 6;
    frame.speed = v; frame.s = time * 24.5;
    frame.gear = time <= 0 ? 1 : Math.min(6, 1 + Math.floor(v / 8));
    const lim = CAR_SPEC[settings.car].limit;
    frame.rpm = time <= 0 ? lim * 0.42 + Math.sin(now / 90) * 900 : lim * (0.4 + ((v % 8) / 8) * 0.57);
    frame.shiftLight = frame.rpm > lim * 0.87;
    frame.ghostS = run.info.ghost ? frame.s + 60 + Math.sin(time * 0.1) * 80 : NaN;
    frame.ghostGap = run.info.ghost && time > 0 ? Math.sin(time * 0.31) * 1.7 : NaN;
    frame.wrongWay = scene === 'wrong'; frame.resetPrompt = scene === 'wrong'; frame.photoHint = scene === 'hud' || scene === 'touch';
    const sp = run.info.preview.splits;
    if (sentSplit < sp.length && frame.s > sp[sentSplit]) { ui.split({ index: sentSplit, finish: false, time, delta: sentSplit ? 0.42 : -1.24, against: 'best' }); sentSplit++; }
    if (frame.s >= run.spec.length) { ui.go('results', results(run.spec)); }
    ui.hud(frame);
  } else if (run && ui.screen === 'pause') run.t0 += dt * 1000;
  if (replayOn && ui.screen === 'replay') { if (rframe.playing) rframe.time = (rframe.time + dt * rframe.speed) % rframe.duration; ui.replay(rframe); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

const KEYS: Record<string, Parameters<GameUI['nav']>[0]> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', Escape: 'back', q: 'tabL', e: 'tabR', p: 'start' };
addEventListener('keydown', ev => {
  if (ui.typing) return;
  let n = KEYS[ev.key];
  if (!n) return;
  if (n === 'back' && ui.screen === 'drive') n = 'start';
  ev.preventDefault();
  ui.nav(n, 'keyboard');
});

// ------------------------------------------------------------------ jump straight to a scene, for screenshots
ui.ready.then(async () => {
  ui.scenery(null);
  const dev = q.get('device');
  if (dev) ui.setDevice(dev as 'keyboard');
  const glen = stages[0];
  const press = (...keys: Parameters<GameUI['nav']>[0][]) => keys.forEach(k => ui.nav(k));
  switch (scene) {
    case 'title': break;
    case 'sheet': {
      // every sign at the size of the HUD, on a bright and a dark ground: the page to be harsh about
      const { noteSign, noteWords } = await import('../../src/ui/glyphs.ts');
      const root = document.getElementById('ui')!;
      root.replaceChildren();
      root.style.cssText = 'display:grid;grid-template-columns:repeat(12,1fr);gap:10px;padding:24px;align-content:start;pointer-events:auto;overflow:auto;background:linear-gradient(90deg,#eef2f6 0 50%,#1b2422 50% 100%)';
      const N = (kind: PaceNote['kind'], dir?: 'L' | 'R', grade?: number, mods: NoteMod[] = []): PaceNote => ({ s: 0, apex: 0, kind, dir, grade, mods, gap: 80, into: false, text: '', voice: [] });
      const list: PaceNote[] = [];
      for (const dir of ['L', 'R'] as const) for (let g = 6; g >= 0; g--) list.push(N('corner', dir, g));
      for (const m of ['tightens', 'opens', 'long', 'short', 'dontcut', 'cut', 'overcrest', 'intodip', 'narrows', 'maybe', 'late'] as NoteMod[]) list.push(N('corner', m.length % 2 ? 'L' : 'R', 2 + (m.length % 4), [m]));
      list.push(N('corner', 'R', 1, ['tightens']), N('corner', 'L', 5, ['tightens']), N('corner', 'R', 6, ['long']), N('corner', 'L', 0, ['dontcut']));
      for (const k of ['crest', 'jump', 'dip', 'bridge', 'water', 'caution', 'straight', 'finish'] as const) list.push(N(k));
      for (const size of [150, 84]) for (const n of list) {
        const cell = document.createElement('div');
        cell.style.cssText = `background:rgba(8,10,11,.8);padding:8px;display:flex;flex-direction:column;align-items:center;color:#f3f0e8;font:600 ${size > 100 ? 20 : 13}px 'FOC Cond';text-transform:uppercase;letter-spacing:.08em;position:relative`;
        const sv = noteSign(n); sv.style.width = sv.style.height = size + 'px';
        cell.appendChild(sv);
        const w = noteWords(n);
        cell.appendChild(document.createTextNode(w.main + (w.extra ? ' / ' + w.extra : '')));
        root.appendChild(cell);
      }
      break;
    }
    case 'menu': press('ok'); break;
    case 'race': press('ok', 'ok'); break;
    case 'hills': {
      press('ok', 'ok');
      const rows = [...document.querySelectorAll('.foc-menu.is-in .foc-item .name')];
      const at = rows.findIndex(row => row.textContent === 'Hill climb');
      if (at < 0) throw new Error('Hill climb is missing from Race');
      for (let i = 0; i < at; i++) press('down');
      press('ok'); break;
    }
    case 'stages': press('ok', 'ok', 'ok'); break;
    case 'random': press('ok', 'ok', 'up', 'up', 'ok'); break;
    case 'garage': press('ok', 'ok', 'up', 'ok'); break;
    case 'options': press('ok', 'down', 'down', 'ok'); if (q.get('tab')) for (let i = 0; i < Number(q.get('tab')); i++) press('tabR'); break;
    case 'howto': press('ok', 'up', 'ok'); break;
    case 'controls': press('ok', 'up', 'ok', 'tabR'); break;
    case 'loading': ui.go('loading', { spec: glen }); setTimeout(() => ui.loadingProgress(0.62, 'Planting the forest'), 300); break;
    case 'countdown': case 'hud': case 'split': case 'wrong': case 'touch': case 'pause': case 'photo':
      begin(glen, true, true); ui.go('drive');
      if (scene === 'split') { setTimeout(() => { ui.split({ index: 0, finish: false, time: 78.02, delta: -1.24, against: 'best' }); ui.penalty(5, 'Car reset'); }, 200); }
      if (scene === 'pause') setTimeout(() => ui.nav('start'), 200);
      if (scene === 'photo') setTimeout(() => { ui.nav('start'); press('down', 'down', 'ok'); }, 200);
      break;
    case 'results': begin(glen, true, true); ui.go('results', results(glen)); break;
    case 'replay': begin(glen, true, true); ui.go('results', results(glen)); replayOn = true; rframe.time = 81; ui.go('replay'); break;
  }
  if (dev) ui.setDevice(dev as 'keyboard');
  (window as unknown as { __ready: boolean }).__ready = true;
});
(window as unknown as { ui: GameUI }).ui = ui;
