import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, El, open, put } from './page.ts';
import { CO_DRIVERS, SHED, type Settings } from '../../src/contracts.ts';
import { CO_DRIVER } from '../../src/shared/codrivers.ts';
import { ONESIE } from '../../src/shared/onesies.ts';
import { Purse } from '../../src/game/purse.ts';
import { DEFAULTS, Records } from '../../src/game/records.ts';
import { Shed } from '../../src/game/shed.ts';
import { monster } from '../../src/shared/monsters.ts';
import { rack } from '../../src/gfx/monsters/rack.ts';
import { stickers } from '../../src/shared/shed.ts';
import { STAGES, TRACKS } from '../../src/stage/index.ts';
import { RearSign } from '../../src/ui/rear.ts';
import type { TouchPad } from '../../src/ui/touch.ts';
import { TrickSign, trickPic } from '../../src/ui/shed.ts';
import type { Ctx } from '../../src/ui/core.ts';
import type { HudFrame, PartyUI } from '../../src/ui/types.ts';
import { createUI, type NavInput, type UIHost } from '../../src/ui/index.ts';

beforeAll(() => { open(); put({ requestAnimationFrame: () => 1 }); }); afterAll(close);

function game(saved?: Shed, car: Settings['car'] = 'vesper', party?: PartyUI) {
  const root = new El('div'), nowhere = () => { throw new Error('closed'); }, shed = saved ?? new Shed(nowhere), purse = new Purse(STAGES, () => null, nowhere, undefined, undefined, shed);
  let settings = structuredClone(DEFAULTS); settings.car = car;
  const hello: string[] = [];
  const host = { party, hello(who: string) { hello.push(who); }, stages: STAGES, tracks: TRACKS, purse, shed, career: { away: null, begun: false, leave() {} }, privateer: { on: false, leave() {} }, dust: { on: null, best: {}, arrived: {}, roads: [], roadsOpen: false }, rwc: { won: 0, roads: [] }, rxwc: { won: 0, roads: [] },
    getSettings: () => settings, setSettings: (s: Settings) => { settings = s; }, record: () => null, preview: () => new Promise(() => {}), sound() {}, firstGesture() {}, screenChanged() {} } as unknown as UIHost;
  const ui = createUI(root as unknown as HTMLElement, host); ui.scenery(null);
  return { root, ui, shed, purse, hello, settings: () => settings, car: () => settings.car, press: (...keys: NavInput[]) => { for (const k of keys) ui.nav(k, 'keyboard'); return ui.screen; } };
}

test('all at the end of the row, with keys instead of prices and no set-up to buy', () => {
  const { root, ui, shed, car, press } = game(); ui.go('garage');
  const marks = () => root.querySelectorAll('.foc-mark').slice(-SHED.length), rows = () => root.querySelectorAll('.foc-row').filter(r => r.style.display !== 'none').map(r => r.querySelector('.k')!.textContent);
  for (let i = 0; i < SHED.length; i++) {
    marks()[i]!.click(); expect(car()).toBe(SHED[i]!); expect(rows().some(r => /^(Buy this|Set up the) /.test(r))).toBe(false);
    expect(rows().includes('Cheat')).toBe(i > 0);
  }
  press('down', 'ok'); expect(shed.has(SHED.at(-1)!)).toBe(true); expect(rows()).toContain('Body'); expect(rows()).toContain('Start number');
  marks()[1]!.click(); press('back'); expect(car()).toBe(SHED.at(-1)!); expect(shed.has('royal')).toBe(false); ui.dispose();
});

test('two short lines on a phone: the arrows reach every mark and the controller keeps the chosen one in sight', () => {
  const { root, ui } = game(); ui.go('garage');
  const marks = root.querySelectorAll('.foc-mark'), next = root.querySelectorAll('.choices .chev')[1]!, seen = new Set<El>();
  for (;;) {
    const page = marks.filter(m => !m.hidden); expect(page.length).toBeGreaterThan(0); expect(page.length).toBeLessThanOrEqual(16);
    if (seen.has(page[0]!)) break;
    for (const m of page) { m.click(); expect(m.classList.contains('on')).toBe(true); seen.add(m); }
    next.click();
  }
  expect(seen.size).toBe(marks.length);
  for (const m of marks.toReversed()) { ui.nav('left', 'gamepad'); expect(m.hidden).toBe(false); expect(m.classList.contains('on')).toBe(true); }
  ui.dispose();
});

test('the garage and the start agree about what was picked, also after going back in', () => {
  const { ui, root, shed, purse, press, car } = game(); shed.open('all'); purse.give('grandad'); purse.give('bull'); ui.go('ready');
  for (const [id, word] of [['conker', 'Bike'], ['grandad', 'Truck'], ['sidekick', 'Sidecar'], ['bull', 'Tractor'], ['fishtank', 'Tank'], ['potato', 'Sofa'], ['vesper', 'Car']] as const) {
    press('right', 'ok');
    for (let n = root.querySelectorAll('.foc-mark').length; n && car() !== id; n--) ui.nav('right', 'gamepad');
    expect(car()).toBe(id); expect(root.querySelector('.choices .k')!.textContent).toBe(word);
    press('back', 'right'); expect(root.querySelectorAll('.foc-card4')[1]!.querySelector('b')!.textContent).toBe(word);
    expect(root.querySelector('.foc-ready .foc-note')!.textContent).toContain('Choose your ' + word.toLowerCase()); press('left');
  }
  ui.dispose();
});

test('the whole shed stands in both rows, for rallies and for rallycross, and each remembers its machine', () => {
  const { ui, car, shed, settings, press } = game(); shed.open('all'); ui.go('garage');
  const row = () => { const seen: string[] = []; while (!seen.includes(car())) { seen.push(car()); press('right'); } return seen; };
  const rally = row(); for (const id of SHED) expect(rally).toContain(id); expect(rally).toContain('vesper'); expect(rally).not.toContain('biscuit');
  press('left'); expect(car()).toBe(SHED.at(-1)!); press('up', 'right', 'down'); expect(car()).toBe('biscuit');
  const cross = row(); for (const id of SHED) expect(cross).toContain(id); expect(cross).not.toContain('vesper');
  press('left', 'left'); expect(settings().taken).toEqual({ rally: SHED.at(-1)!, cross: SHED.at(-2)! });
  const again = new Records(() => ({ getItem: (k: string) => k.endsWith('settings') ? JSON.stringify(settings()) : null, setItem() {} }) as unknown as Storage).settings();
  expect(again.taken).toEqual({ rally: SHED.at(-1)!, cross: SHED.at(-2)! }); ui.dispose();
});

test('the garage comes up for the kind of race the machine was taken for, so a look at the other kind spoils neither', () => {
  const { root, ui, shed, car, settings, press } = game(), taken = { rally: 'runnerbean', cross: 'piggyback' } as const; shed.open('all'); Object.assign(settings(), { car: 'piggyback', taken: { ...taken } });
  const kind = () => root.querySelectorAll('.foc-row').findLast(r => r.style.display !== 'none' && r.querySelector('.k')?.textContent === 'For')!.querySelector('.txt')!.textContent;
  ui.go('garage'); expect(kind()).toBe('Rallycross'); press('up', 'right'); expect([kind(), car()]).toEqual(['Rallies', 'runnerbean']); expect(settings().taken).toEqual(taken);
  press('back'); ui.go('garage'); expect(kind()).toBe('Rallies'); press('right'); /* it still points at that row */ expect([kind(), car()]).toEqual(['Rallycross', 'piggyback']); expect(settings().taken).toEqual(taken); ui.dispose();
});

test('a car picked in the lobby is one for the road there, and the garage remembers it like any other for such roads', () => {
  const me = { name: 'Muddy Badger', me: true, host: true, car: 'vesper', here: true, ready: false, time: null, out: false, wins: 0 }, view = { line: 'on', hosting: true, me, others: [], seats: 2, road: STAGES[0], real: false, phase: 'lobby', won: null, name: me.name, build: '', theirBuild: '', games: [] }, did: string[] = [];
  const party = { view: () => view, look() {}, newName() {}, host() {}, join() {}, leave() { did.push('leave'); }, ready() {}, pick() {}, rest() {} } as unknown as PartyUI;
  const { root, ui, car, settings, press } = game(undefined, 'biscuit', party); settings().taken = { rally: 'fubuki', cross: 'biscuit' };
  const kind = () => root.querySelectorAll('.foc-row').findLast(r => r.style.display !== 'none' && r.querySelector('.k')?.textContent === 'For')?.querySelector('.txt')!.textContent;
  // the circuit car may not go to a rally, and that rally car is not theirs: they get the one everybody has
  ui.go('lobby'); expect(car()).toBe('vesper'); press('down', 'down', 'down', 'ok'); expect([ui.screen, kind()]).toEqual(['garage', undefined]); const seen = new Set<string>(); for (let i = 0; i < 80 && !seen.has(car()); i++) { seen.add(car()); press('right'); } expect(seen.has('biscuit')).toBe(false);
  for (let i = 0; i < 80 && car() !== 'tarn'; i++) press('right'); expect(car()).toBe('tarn'); press('back'); expect(ui.screen).toBe('lobby'); expect(settings().taken).toEqual({ rally: 'tarn', cross: 'biscuit' });
  press('back'); expect(ui.screen).toBe('together'); expect(did).toEqual(['leave']); press('back'); expect(ui.screen).toBe('race'); ui.go('garage'); expect([kind(), car()]).toEqual(['Rallies', 'tarn']); ui.dispose();
});

test('the unlocked board offers every co-driver and a silent pig, all through the ordinary voice setting', () => {
  const { root, ui, shed, press, settings, hello } = game();
  const row = () => root.querySelectorAll('.foc-row').find(r => r.style.display !== 'none' && r.querySelector('.k')?.textContent === 'Co-driver');
  ui.go('garage'); expect(row()).toBeUndefined();
  root.querySelectorAll('.foc-mark').slice(-SHED.length)[SHED.indexOf('piggyback')]!.click(); expect(row()).toBeUndefined();
  press('down', 'ok', 'down'); expect(shed.has('piggyback')).toBe(true);
  for (const who of CO_DRIVERS) {
    expect(settings().coDriver).toBe(who); expect(row()!.querySelector('.txt')!.textContent).toBe(CO_DRIVER[who].name + ', ' + ONESIE[who].animal);
    expect(root.querySelector('.reader .line')!.textContent).toBe(ONESIE[who].line); press('right');
  }
  expect(settings().coDriver).toBe('off'); expect(row()!.textContent).toContain('Nobody'); expect(hello).toEqual(CO_DRIVERS.slice(1));
  press('right', 'left', 'left'); expect(settings().coDriver).toBe('nigel'); expect(hello.at(-1)).toBe('nigel');
  press('up', 'left'); expect(row()).toBeUndefined(); expect(settings().coDriver).toBe('nigel');
  ui.dispose();
});

test('the Fly button follows changes in Options on the road and carries the same face over to touch', () => {
  const seat = new El('div'), horn = new El('button'), settings = structuredClone(DEFAULTS);
  const ctx = { settings: () => settings, host: {}, device: 'keyboard' } as Ctx;
  const sign = new TrickSign(ctx, 'piggyback', seat as unknown as HTMLElement, horn as unknown as HTMLElement);
  const face = (where: El) => JSON.stringify(where.querySelector('.foc-trick-pic')!.kids.map(e => [...e.attrs]));
  const first = face(seat), faces = new Set<string>();
  for (const who of CO_DRIVERS) {
    settings.coDriver = who; sign.frame({} as HudFrame); faces.add(face(seat));
  }
  expect(faces.size).toBe(CO_DRIVERS.length); expect(faces.has('[]')).toBe(false);
  const last = face(seat); ctx.device = 'touch'; sign.device(); expect(face(horn)).toBe(last);
  settings.coDriver = 'off'; sign.frame({} as HudFrame); expect(face(horn)).toBe(first);
  expect(horn.querySelectorAll('.ring').length).toBe(1); sign.remove();
});

test('one door from Ready, one press beside a deed, a second press to take the car', () => {
  const { ui, root, car, shed, press } = game(); ui.go('ready');
  root.querySelector('.foc-shed-door')!.click(); expect(ui.screen).toBe('shed');
  root.querySelectorAll('.tile')[3]!.click();
  expect(car()).toBe('vesper'); expect(root.querySelector('.clue')!.textContent).toContain('Fences count');
  const take = root.querySelector('.foc-take')!; expect(take.textContent).toBe('Cheat'); take.click();
  expect(shed.has('fishtank')).toBe(true); expect(shed.has('potato')).toBe(false); expect(take.textContent).toBe('Take it');
  take.click(); expect(car()).toBe('fishtank'); expect(ui.screen).toBe('ready');
  expect(root.querySelectorAll('.foc-card4')[2]!.textContent).toContain('The shed');
  expect(press('right', 'right', 'ok')).toBe('shed'); press('right', 'back'); expect(car()).toBe('fishtank');
  ui.dispose();
});

test('the last owned ordinary car still stands in at the shop after closing the game', () => {
  const first = game(new Shed(), 'tarn'); first.ui.go('ready'); first.press('tabL', 'ok');
  expect(first.car()).toBe('runnerbean'); first.ui.dispose();
  const again = game(new Shed(), first.car()); again.ui.go('shop'); expect(again.car()).toBe('tarn');
  again.ui.go('menu'); expect(again.car()).toBe('runnerbean'); again.shed.reset(); again.ui.dispose();
});

test('button or directions for all of them, also when sitting on a paint row', () => {
  for (const door of ['shed', 'garage'] as const) {
    const { ui, shed, root } = game(); ui.go(door);
    if (door === 'shed') root.querySelector('.all')!.click();
    else for (const key of ['down', 'down', 'down', 'up', 'up', 'down', 'down', 'up', 'up', 'down', 'down'] as const) ui.nav(key, 'gamepad');
    expect(SHED.every(id => shed.has(id))).toBe(true); ui.dispose();
  }
});

test('one step to the right takes you from the push bike to the Sole Trader', () => {
  const { ui, root, press } = game(); ui.go('shed');
  const bike = SHED.indexOf('secondwind');
  expect(bike % 4).toBeLessThan(3);
  root.querySelectorAll('.shelf .tile')[bike]!.click(); press('right');
  expect(root.querySelector('.shelf .is-focus')!.dataset.car).toBe('soletrader');
  press('left'); expect(root.querySelector('.shelf .is-focus')!.dataset.car).toBe('secondwind');
  ui.dispose();
});

test('the last tile takes them all, then up and down stay in their column', () => {
  const { ui, root, shed, press } = game(); ui.go('shed');
  const focus = () => root.querySelector('.shelf .is-focus')!, across = 4, lowest = (column: number) => SHED.findLast((_, i) => i % across === column)!;
  press('left'); expect(focus().textContent).toContain('Cheat: all of them'); press('left'); expect(focus().dataset.car).toBe(SHED.at(-1)!);
  press('right', 'right'); expect(focus().dataset.car).toBe('runnerbean'); press('right', 'right', 'right', 'up'); expect(focus().textContent).toContain('Cheat: all of them');
  press('up'); expect(focus().dataset.car).toBe(lowest(3)); press('down', 'down'); expect(focus().dataset.car).toBe('fishtank');
  press('up', 'ok'); expect(SHED.every(id => shed.has(id))).toBe(true); expect(focus().dataset.car).toBe('royal');
  for (const column of [1, 2, 3, 0]) {
    while (SHED.indexOf(focus().dataset.car as never) !== column) press('right');
    press('up'); expect(focus().dataset.car).toBe(lowest(column)); press('down'); expect(focus().dataset.car).toBe(SHED[column]!);
    for (let i = column; i < SHED.length; i += across) { expect(focus().dataset.car).toBe(SHED[i]!); press('down'); }
    expect(focus().dataset.car).toBe(SHED[column]!);
  }
  ui.dispose();
});

test('the solo bikes, quads and board have numbers and paint, and no stickers', () => {
  const { root, ui, shed } = game(); shed.open('all'); ui.go('garage');
  for (const [i, dot] of root.querySelectorAll('.foc-mark').slice(-SHED.length).entries()) {
    dot.click(); const rows = root.querySelectorAll('.foc-row').filter(r => r.style.display !== 'none').map(r => r.querySelector('.k')!.textContent);
    expect(rows.includes('Stickers')).toBe(stickers(SHED[i]!)); expect(rows).toContain('Start number'); expect(rows).toContain('Paint');
  }
  ui.dispose();
});

test('the Sole Trader can change who writes on the slate and keep both runners when the voice is off', () => {
  const { root, ui, shed, press, settings } = game();
  shed.open('soletrader'); ui.go('garage');
  root.querySelectorAll('.foc-mark').slice(-SHED.length)[SHED.indexOf('soletrader')]!.click(); press('down');
  const prompt = () => root.querySelector('.foc-garage .foc-prompts')!.textContent;
  expect(prompt()).toContain('Run!');
  const name = () => root.querySelectorAll('.foc-row').find(r => r.style.display !== 'none' && r.querySelector('.k')?.textContent === 'Co-driver')!.querySelector('.txt')!.textContent;
  for (const who of CO_DRIVERS) { expect(settings().coDriver).toBe(who); expect(name()).toBe(CO_DRIVER[who].name); press('right'); }
  expect(settings().coDriver).toBe('off'); expect(name()).toBe('Quiet');
  press('up', 'left'); expect(prompt()).toContain('Rev it!'); ui.dispose();
});

test('the rear steering sign points with both axles and doubles as a switch on a phone', () => {
  const seat = new El('div'), el = new El('div'), state = { rearTap: false, active: false };
  const sign = new RearSign(seat as unknown as HTMLElement, { el, state } as unknown as TouchPad);
  sign.device(false);
  const icon = seat.querySelector('.foc-rear')!;
  expect(icon.classList.contains('working')).toBeFalse();
  sign.frame({ rear: true, pose: { wheels: [{ steer: .52 }, {}, { steer: -.19 }] } } as unknown as HudFrame);
  expect(icon.classList.contains('working')).toBeTrue();
  expect(icon.querySelector('.front')!.firstElementChild!.attrs.get('transform')).toBe('rotate(-30)');
  expect(icon.querySelector('.back')!.firstElementChild!.attrs.get('transform')).toBe('rotate(22)');
  sign.device(true); expect(el.querySelector('.foc-rear')).toBe(icon); expect(seat.kids).toHaveLength(0);
  el.querySelector('.rear')!.fire('pointerdown'); expect(state).toEqual({ rearTap: true, active: true });
  sign.frame({ rear: false } as HudFrame); expect(icon.classList.contains('working')).toBeFalse();
  sign.remove(); expect(el.kids).toHaveLength(0);
});

test('the pickup comes first, the new body brings its colours and it leaves a home paint job alone', () => {
  const { root, ui, shed, settings, press } = game(undefined, 'pogo'); shed.open('all'); ui.go('garage');
  const truck = () => settings().cars.pogo, rows = () => root.querySelectorAll('.foc-row').filter(r => r.style.display !== 'none');
  const row = (name: string) => rows().find(r => r.querySelector('.k')?.textContent === name)!;
  expect(row('Body').textContent).toContain('Pickup'); expect(row('Colour')).toBeDefined();
  press('down', 'right');
  expect(row('Body').textContent).toContain('TWICE A DAY'); expect(root.textContent).toContain('wobbly since Tuesday');
  expect(truck().body).toBe('overbite'); expect(truck().paint.primary).toBe('#ef4e80');
  press('left'); expect(truck().body).toBe('pickup'); expect(truck().paint).toEqual(DEFAULTS.cars.pogo.paint);
  truck().paint.primary = '#fefefd'; press('right'); expect(truck().body).toBe('overbite'); expect(truck().paint.primary).toBe('#fefefd');
  press('up', 'left'); expect(row('Body').textContent).toContain('Pickup');
  press('down', 'right'); expect(row('Body').textContent).toContain('TRUCK & SON & SON');
  press('up', 'right'); expect(row('Body').textContent).toContain('TWICE A DAY'); expect(settings().cars.stilts.body).toBe('triple');
  ui.dispose();
});

test('all the coats on a rack can be tried on in turn and the pickup comes round again', () => {
  for (const [id, extra] of [['stilts', 'triple'], ['pogo', 'lamb'], ['sixpence', 'ducks']] as const) {
    const { root, ui, shed, purse, settings, press } = game(undefined, id); shed.open('all'); purse.give('moonster'); ui.go('garage');
    const list = rack(id);
    expect(list.map(b => b.id)).toContain(extra);
    press('down');
    for (const body of [...list.slice(1), list[0]]) {
      press('right');
      expect(settings().cars[id].body).toBe(body.id);
      expect(root.textContent).toContain(body.name);
      expect(settings().cars[id].paint.primary).toBe(body.paint?.[0] ?? DEFAULTS.cars[id].paint.primary);
    }
    ui.dispose();
  }
});

test('nothing on the rack gives the surprise away before the first rose', () => {
  const { root, ui, shed, settings, press } = game(undefined, 'stilts');
  shed.open('all'); ui.go('garage');
  press('down', 'left');
  expect(settings().cars.stilts.body).toBe('nobumping');
  expect(root.textContent).not.toMatch(/under cover|rose|matador/i);
  press('right'); expect(settings().cars.stilts.body).toBe('pickup');
  shed.catchRose('pogo', 'pickup'); press('left');
  expect(root.querySelectorAll('.foc-stems .bloom')).toHaveLength(1);
  expect(root.querySelectorAll('.foc-stems .bud')).toHaveLength(2);
  expect(root.textContent).not.toMatch(/matador|honk in|different truck|try another body/i);
  expect(settings().cars.stilts.body).toBe('pickup');
  press('left'); expect(settings().cars.stilts.body).toBe('nobumping');
  expect(root.textContent).toContain('Try another body.');
  shed.catchRose('sixpence', 'pickup'); press('right');
  expect(root.querySelectorAll('.foc-stems .bloom')).toHaveLength(2);
  expect(root.querySelectorAll('.foc-stems .bud')).toHaveLength(1);
  press('right'); expect(settings().cars.stilts.body).toBe('pickup');
  press('left', 'back'); expect(settings().cars.stilts.body).toBe('pickup');
  ui.dispose();
});

test('a coat that is still under a sheet cannot slip in through an old selection', () => {
  const { ui, settings, purse } = game(undefined, 'stilts');
  const old = settings(); old.cars.stilts.body = 'matador';
  expect(purse.allowed(old).cars.stilts.body).toBe('pickup');
  expect(old.cars.stilts.body).toBe('matador');
  purse.give('moonster'); expect(purse.allowed(old).cars.stilts.body).toBe('matador');
  ui.dispose();
});

test('the red sheet has its own Cheat only after a rose, including in a full shed', () => {
  for (const all of [false, true]) {
    const { root, ui, shed, purse, press, car } = game();
    if (all) shed.open('all');
    ui.go('shed'); expect(root.textContent).not.toMatch(/under cover|roses|matador/i);
    shed.catchRose('sixpence', 'pickup'); ui.shedChanged!();
    press('left'); if (!all) press('left');
    expect(root.querySelector('.shelf .is-focus')?.textContent).toBe('Under cover');
    expect(root.querySelectorAll('.foc-machine .bloom')).toHaveLength(1);
    expect(root.querySelectorAll('.foc-machine .bud')).toHaveLength(2);
    expect(root.textContent).not.toMatch(/honk in|different truck/i);
    expect(root.querySelector('.foc-take')?.textContent).toBe('Cheat');
    expect(car()).toBe('vesper'); expect(purse.has('car:moonster')).toBeFalse();
    press('ok'); expect(purse.has('car:moonster')).toBeTrue();
    expect(root.querySelector('.foc-uncover')).toBeTruthy();
    press('ok'); expect(shed.pending).toBeFalse(); expect(ui.screen).toBe('shed');
    expect(car()).toBe('vesper'); expect(shed.has('stilts')).toBeTrue();
    ui.dispose();
  }
});

test('all of them includes a red sheet only once somebody has found it', () => {
  for (const earned of [false, true]) {
    const { root, ui, shed, purse, press } = game();
    if (earned) shed.catchRose('pogo', 'pickup');
    ui.go('shed'); root.querySelector('.all')!.click();
    expect(purse.has('car:moonster')).toBe(earned); expect(SHED.every(id => shed.has(id))).toBeTrue();
    if (earned) press('back');
    expect(shed.pending).toBeFalse(); ui.dispose();
  }
});

test('the stage and ready pages show the trick of the body fitted to Stilts', () => {
  const { root, ui, shed, settings, purse, press } = game(undefined, 'stilts');
  purse.give('moonster'); shed.open('stilts');
  const face = (svg: El) => JSON.stringify(svg.kids.map(e => [...e.attrs]));
  for (const body of ['matador', 'pickup']) {
    settings().cars.stilts.body = body;
    const sign = face(trickPic(body === 'matador' ? 'jet' : 'stilts') as unknown as El);
    ui.go('stages'); press('down');
    const stages = face(root.querySelector('.foc-stages .foc-trick-pic')!);
    ui.go('ready');
    const ready = face(root.querySelectorAll('.foc-card4')[2]!.querySelector('.foc-trick-pic')!);
    expect([stages, ready]).toEqual([sign, sign]);
  }
  ui.dispose();
});

test('the horn on Stilts shows what that body will do, including on the touch button', () => {
  const settings = structuredClone(DEFAULTS);
  function finger(body: string) {
    settings.cars.stilts.body = body;
    const seat = new El('div'), horn = new El('button');
    const ctx = { settings: () => settings, host: {}, device: 'keyboard' } as Ctx;
    const sign = new TrickSign(ctx, 'stilts', seat as unknown as HTMLElement, horn as unknown as HTMLElement);
    const face = (where: El) => JSON.stringify(where.querySelector('.foc-trick-pic')!.kids.map(e => [...e.attrs]));
    const pic = face(seat);
    expect(seat.textContent).toContain(body === 'matador' ? 'Hold for jet' : 'Hop');
    ctx.device = 'touch'; sign.device(); expect(face(horn)).toBe(pic); sign.remove();
    return pic;
  }
  expect(finger('matador')).not.toBe(finger('pickup'));
});

test('the Matador in the garage wears its own body and paint, and the horn is for a single shot', () => {
  const { root, ui, purse, settings, car } = game(undefined, 'moonster');
  purse.give('moonster'); settings().cars.moonster.wrap = 'stars';
  ui.go('garage');
  expect(car()).toBe('moonster'); expect(root.textContent).toContain('Matador');
  const rows = root.querySelectorAll('.foc-row').filter(r => r.style.display !== 'none').map(r => r.querySelector('.k')!.textContent);
  expect(rows).toContain('Paint'); expect(rows).toContain('Start number');
  expect(rows.indexOf('Body')).toBe(rows.indexOf('Paint') + 1); expect(rows).not.toContain('Stickers');
  expect(settings().cars.moonster.wrap).toBe('stars');
  const seat = new El('div'), horn = new El('button'), ctx = { settings, host: {}, device: 'keyboard' } as Ctx;
  const sign = new TrickSign(ctx, 'moonster', seat as unknown as HTMLElement, horn as unknown as HTMLElement);
  expect(seat.textContent).toContain('Jet'); expect(seat.textContent).not.toContain('Hold');
  ctx.device = 'touch'; sign.device(); expect(horn.querySelector('.foc-trick-pic')).toBeTruthy();
  const face = horn.querySelector('.face')!;
  for (const charge of [1, .04, .99, 1]) {
    sign.frame({ pose: { shed: [charge, 0, 0, 1 - charge] } } as HudFrame);
    expect(face.classList.contains('ready')).toBe(charge === 1);
  }
  sign.remove(); ui.dispose();
});
