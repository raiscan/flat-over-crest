import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, El, open, put } from './page.ts';
import { DRAGSTERS } from '../../src/contracts.ts';
import type { PadHost, PadMove, PadSigns } from '../../src/ui/types.ts';
import { PAD_MOVES } from '../../src/ui/types.ts';
import { keyGlyph, padKey, type Ctx } from '../../src/ui/core.ts';
import { HowToScreen } from '../../src/ui/menus.ts';
import { PadScreen } from '../../src/ui/pad.ts';

let again: (() => void) | null = null;
beforeAll(() => { open(); put({ requestAnimationFrame: (f: () => void) => { again = f; return 1; }, cancelAnimationFrame: () => { again = null; } }); }); afterAll(close);
const frame = () => { const f = again; again = null; f?.(); }, drawn = (el: unknown) => (el as El).querySelectorAll('path').map(p => p.getAttribute('d')).join();

test('every kind of controller is called by what is written on it', () => {
  const words = (signs: PadSigns) => (['hand', 'back', 'gearDown', 'camera', 'look', 'go', 'road', 'menu'] as const).map(b => (padKey(signs, b) as unknown as El).textContent || 'drawn');
  expect(words('letters')).toEqual(['A', 'B', 'X', 'Y', 'LB', 'RT', 'View', 'Menu']);
  expect(words('shapes')).toEqual(['drawn', 'drawn', 'drawn', 'drawn', 'L1', 'R2', 'Create', 'Options']); expect(words('older')[6]).toBe('Share');
  expect(words('turned')).toEqual(['B', 'A', 'Y', 'X', 'L', 'ZR', '\u2212', '+']);
  expect(new Set((['hand', 'back', 'gearDown', 'camera'] as const).map(b => drawn(padKey('shapes', b)))).size).toBe(4); // cross, circle, square, triangle
  const ctx = { device: 'gamepad', signs: 'shapes' } as Ctx; expect(drawn(keyGlyph(ctx, 'ok'))).toBe(drawn(padKey('shapes', 'hand'))); expect((keyGlyph(ctx, 'tabR') as unknown as El).textContent).toBe('R1');
  ctx.device = 'keyboard'; expect((keyGlyph(ctx, 'ok') as unknown as El).textContent).toBe('Enter');
});

test('the spoiler stands among the controls only for whoever drives a car that has one', () => {
  const rows = (car: string, signs: PadSigns = 'letters') => { const page = new HowToScreen({ device: 'gamepad', signs, host: { sound() {} }, settings: () => ({ car }), press() {}, back() {} } as unknown as Ctx); page.nav('right'); return (page.el as unknown as El).querySelector('.cols')!.textContent; };
  expect(rows('teatime')).toContain('Horn \u00b7 SpoilerRB\u00b7 Press left stickB \u00b7 LHorn button'); expect(rows('teatime', 'plain')).toContain('Horn \u00b7 SpoilerB \u00b7 L'); for (const car of ['vesper', 'bock', 'twostep', 'peregrine']) expect(rows(car)).not.toContain('Spoiler');
  for (const car of ['midge', 'gale']) expect(rows(car)).toContain('Horn \u00b7 Fan (hold: off)RB\u00b7 Press left stickB \u00b7 LHorn button'); // one button for one car, two meanings: a tap for more, held for off
});

test('on the drag strip the button of the handbrake changes gear, and the page says so', () => {
  const rows = (car: string, strip: boolean) => { const page = new HowToScreen({ device: 'gamepad', signs: 'letters', host: { sound() {} }, settings: () => ({ car }), press() {}, back() {} } as unknown as Ctx, () => car as never, () => strip); page.nav('right'); return (page.el as unknown as El).querySelector('.cols')!.textContent; };
  expect(rows('vesper', false)).toContain('HandbrakeASpace'); expect(rows('vesper', true)).toContain('Next gearASpace'); expect(rows('vesper', true)).not.toContain('HandbrakeASpace'); expect(rows('secondwind', true)).toContain('Brake lever');
  for (const id of DRAGSTERS) expect(rows(id, true)).toContain('Next gear \u00b7 ParachuteASpace');
});

test('the page about the controller: nothing there, a new one, a lesson, and one it knows', () => {
  let time = 0; put({ performance: { now: () => time } });
  const now = { state: 'none', name: '', detail: [] as string[], signs: 'letters', own: false, wheel: false, steer: 0, go: 0, brake: 0, asks: null as PadMove | null, heard: false, taken: null as PadMove | null }, learned = new Set<PadMove>(); let pressed: PadMove | null = null; const did: string[] = [], said: string[] = [];
  const host = { view: () => ({ ...now, making: (m: PadMove) => m === 'horn' || m === pressed, knows: (m: PadMove) => (now.asks ? learned.has(m) : true) }), teach: (on: boolean) => { did.push('teach ' + on); now.asks = on ? 'left' : null; }, skip: () => { did.push('skip'); now.asks = PAD_MOVES[PAD_MOVES.indexOf(now.asks!) + 1] ?? null; }, forget: () => { did.push('forget'); now.own = false; }, signs: (s: PadSigns) => { did.push(s); now.signs = s; now.own = true; }, wheel: () => did.push('wheel') } as unknown as PadHost;
  const ctx = { device: 'keyboard', signs: 'letters', host: { sound: (s: string) => said.push(s) }, back: () => did.push('back'), toast: (t: string) => said.push(t), press() {} } as unknown as Ctx;
  const page = new PadScreen(ctx, host), el = page.el as unknown as El, of = (css: string) => el.querySelector(css)!, text = (css: string) => of(css).textContent, focus = () => text('.is-focus');
  page.enter(); expect(el.classList.contains('empty')).toBe(true); expect(text('.name')).toBe('No controller yet'); page.nav('ok'); page.nav('down'); expect(did).toEqual([]);
  Object.assign(now, { state: 'new', name: 'Old joystick', detail: ['one', 'two'] }); frame(); expect(el.classList.contains('empty')).toBe(false); expect(text('.name')).toBe('Old joystick'); expect(text('.fine')).toBe('one\ntwo'); expect(focus()).toBe('Show it to the game');
  page.nav('ok'); expect(did).toEqual(['teach true']); expect(el.classList.contains('teaching')).toBe(true); expect(text('.word')).toBe('Steer left'); expect(text('.lesson')).toContain('1 of 15');
  now.heard = true; frame(); expect(text('.ear')).toContain('back to the middle'); Object.assign(now, { heard: false, asks: 'right', taken: 'left' }); learned.add('left'); frame(); expect(text('.ear')).toBe('That is Steer left already'); expect(said.at(-1)).toBe('penalty');
  page.nav('ok'); expect(did.at(-1)).toBe('skip'); expect(text('.word')).toBe('Go'); page.nav('back'); expect(did.at(-1)).toBe('teach false'); expect(el.classList.contains('teaching')).toBe(false); expect(said).not.toContain('medal');
  page.nav('ok'); Object.assign(now, { asks: null, state: 'known', signs: 'plain', own: true }); frame(); expect(said).toContain('medal'); expect(focus()).toStartWith('Try it out');
  expect(el.querySelectorAll('.lit').map(e => e.textContent)).toEqual(['Horn']); page.nav('down'); page.nav('down'); expect(focus()).toStartWith('On the buttons'); page.nav('right'); expect(did.at(-1)).toBe('letters'); frame(); expect(el.querySelectorAll('.chip')[0]!.textContent).toBe('AHandbrake');
  // the lesson cannot begin with the controller itself, whose buttons could not say "stop"
  ctx.device = 'gamepad'; const many = did.length; page.nav('up'); page.nav('ok'); expect(did.length).toBe(many); expect(said.at(-1)).toContain('keyboard');
  // nor can it change by accident whether it is a wheel, or have the game forget it
  const kept = did.length; page.nav('up'); page.nav('up'); expect(focus()).toBe('Forget all that'); page.nav('ok'); page.nav('up'); expect(focus()).toStartWith('Steer with'); page.nav('right'); expect(did.length).toBe(kept);
  ctx.device = 'keyboard'; page.nav('right'); expect(did.at(-1)).toBe('wheel'); page.nav('down'); page.nav('ok'); expect(did.at(-1)).toBe('forget'); expect(focus()).toStartWith('Try it out');
  // whoever tries everything out goes nowhere by it, until Back is held for a moment
  ctx.device = 'gamepad'; page.nav('ok'); expect(text('.say')).toStartWith('Press everything'); page.nav('down'); page.nav('back'); pressed = 'back'; for (time = 100; time < 800; time += 16) frame(); pressed = null; frame();
  expect(focus()).toBe('Try it out'); expect(did.at(-1)).toBe('forget'); expect(text('.foc-prompts')).toContain('Hold to end'); pressed = 'back'; for (; time < 1900; time += 16) frame(); pressed = null; expect(text('.say')).not.toContain('Press'); expect(did.at(-1)).toBe('forget');
  page.nav('back'); expect(did.at(-1)).toBe('back'); page.leave(); expect(again).toBeNull();
});

test('a lesson goes on when only the window changes, and a controller that is pulled out has learned nothing', () => {
  let asks: PadMove | null = null, state = 'known'; const said: string[] = [], did: string[] = [];
  const host = { view: () => ({ state, name: 'Pad', detail: [], signs: 'letters', own: false, wheel: false, steer: 0, go: 0, brake: 0, asks, heard: false, taken: null, making: () => false, knows: () => true }), teach: (on: boolean) => { did.push('teach ' + on); asks = on ? 'go' : null; } } as unknown as PadHost;
  const page = new PadScreen({ device: 'keyboard', signs: 'letters', host: { sound: (s: string) => said.push(s) }, back() {}, toast: (t: string) => said.push(t), press() {} } as unknown as Ctx, host), el = page.el as unknown as El;
  page.enter(); page.nav('down'); page.nav('ok'); expect(did).toEqual(['teach true']); page.enter(); expect(did).toEqual(['teach true']); expect(el.classList.contains('teaching')).toBe(true);
  asks = null; state = 'none'; frame(); expect(said).not.toContain('medal'); expect(el.classList.contains('empty')).toBe(true); page.leave(); expect(again).toBeNull();
});

test('the same controls page follows the rider onto a push bike and back into a car', () => {
  let car = 'vesper';
  const page = new HowToScreen({ device: 'gamepad', signs: 'letters', host: { sound() {} }, settings: () => ({ car }), press() {}, back() {} } as unknown as Ctx);
  page.nav('right');
  const text = () => (page.el as unknown as El).querySelector('.cols')!.textContent;
  expect(text()).toContain('Z down');
  car = 'secondwind'; page.refresh();
  expect(text()).toContain('Pedal in turnLTthenRTS then Up arrowLeft shoe then right');
  expect(text()).toContain('BrakeBoth triggersBoth keysBoth shoes');
  expect(text()).toContain('Brake leverASpaceBrake button');
  expect(text()).toContain('GearsAutomaticAutomaticAutomatic');
  expect(text()).toContain('CushionHoldRBHold B or LHold the horn');
  expect(text()).not.toContain('Z down');
  car = 'teatime'; page.refresh();
  expect(text()).toContain('Z down'); expect(text()).toContain('Spoiler'); expect(text()).not.toContain('Cushion');
});

test('the steering row and the two jet buttons follow a change of truck, body or bike', () => {
  let car = 'stilts', body = 'pickup';
  const page = new HowToScreen({ device: 'gamepad', signs: 'letters', host: { sound() {} }, settings: () => ({ car, cars: { stilts: { body } } }), press() {}, back() {} } as unknown as Ctx);
  page.nav('right');
  const text = () => { page.refresh(); return (page.el as unknown as El).querySelector('.cols')!.textContent; };
  expect(text()).toContain('Rear steeringL3, then right stickL, then J or KTap the wheels');
  expect(text()).toContain('HopRBBHop');
  body = 'matador'; expect(text()).toContain('Hold for jetRBBHold for jet');
  car = 'moonster'; expect(text()).toContain('JetRBBJet'); expect(text().split('Rear steering')).toHaveLength(2);
  car = 'secondwind'; expect(text()).toContain('Pedal in turn'); expect(text()).not.toContain('Rear steering');
});
