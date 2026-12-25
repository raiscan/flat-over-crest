import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { FOES } from '../../src/shared/foes.ts';
import { STAGES } from '../../src/stage/stages.ts';
import type { Ctx } from '../../src/ui/core.ts';
import { ResultsScreen } from '../../src/ui/race.ts';
import { MainMenu } from '../../src/ui/menus.ts';
import { StagesScreen, rivalry } from '../../src/ui/stages.ts';
import type { ResultsData } from '../../src/ui/types.ts';

beforeAll(open); afterAll(close);

const s = structuredClone(DEFAULTS), heard: string[] = [], started: string[] = [];
const host = { sound: (x: string) => { heard.push(x); }, screenChanged() {}, stages: STAGES, record: () => null, preview: () => new Promise(() => {}), purse: { coins: 12, cups: {}, fresh: [], has: () => true }, career: { away: null }, privateer: { on: false } };
const ctx = { device: 'keyboard', signs: 'letters', root: { classList: { contains: () => false } }, host, settings: () => s, change: (edit: (x: typeof s) => void) => edit(s), mind: () => STAGES[0], consider() {}, toast() {}, open() {}, back() {}, look() {}, portrait: { look: '', el: null } } as unknown as Ctx;
const told = (page: { el: HTMLElement }) => (page.el as unknown as El).textContent;

test('the page of a race says against whom, and somebody else can be asked for', () => {
  const page = new StagesScreen(ctx, spec => { started.push(`${spec.id} ${rivalry.on ? rivalry.who.name : 'clock'}`); });
  rivalry.on = false; page.refresh(); page.enter(); expect(told(page)).toContain('Ghost car'); expect(told(page)).toContain('Driving help'); page.nav('ok');
  rivalry.on = true; page.refresh(); page.enter(); expect(told(page)).toContain('Race!'); expect(told(page)).toContain('You againstDusty Road'); expect(told(page)).not.toContain('Ghost car'); expect(page.says()).toContain('Dusty Road'); page.nav('ok');
  const was = s.help; page.nav('tabR'); expect(s.help).toBe(was); expect(told(page)).toContain('Lotta Speed'); expect(page.says()).toContain('Lotta Speed'); page.nav('ok');
  for (let i = 1; i < FOES.length; i++) page.nav('tabR'); expect(rivalry.who.name).toBe('Dusty Road'); expect(started).toEqual(['glen-1 clock', 'glen-1 Dusty Road', 'glen-1 Lotta Speed']);
});

test('whoever has only looked at the race drives for medals the next time', () => {
  const menu = new MainMenu({ ...ctx, host: { ...host, career: { away: null, leave() {} } } } as unknown as Ctx); rivalry.on = true; menu.enter(); expect(rivalry.on).toBe(false); menu.nav('down'); menu.nav('ok'); expect(rivalry.on).toBe(true); menu.enter(); expect(rivalry.on).toBe(false);
});

test('whoever is beaten makes way for the next one, and whoever was quicker is there again', () => {
  const page = new ResultsScreen(ctx, { next() {}, replay() {}, retry() { started.push('again'); }, quit() {} });
  const run: ResultsData = { spec: STAGES[0]!, time: 200, penalty: 0, medal: 'bronze', medals: { gold: 150, silver: 170, bronze: 210 }, splits: [{ time: 200, delta: NaN }], against: 'none', previousBest: null, record: true, topSpeed: 30, longestJump: 0, next: STAGES[1]!, reward: { run: 2, best: 1, cups: [] } };
  page.show({ ...run, rival: { name: 'Dusty Road', won: false, by: 1.24 } }); expect(told(page)).toContain('Dusty Road was 1.2 s quicker'); expect(page.says()[0]).toBe('Dusty Road was quicker'); expect(rivalry.who.name).toBe('Dusty Road');
  page.show({ ...run, rival: { name: 'Dusty Road', won: true, by: 3 } }); expect(told(page)).toContain('You won the race!'); expect(told(page)).toContain('You beat Dusty Road!'); expect(page.says()[0]).toBe('You beat Dusty Road!'); expect(rivalry.who.name).toBe('Lotta Speed');
  page.show({ ...run, rival: { name: 'Dusty Road', won: true, by: 3 } }); expect(rivalry.who.name).toBe('Lotta Speed'); // beaten twice: the next one is still the next one
  page.show(run); expect(told(page)).toContain('Stage complete'); expect(told(page)).not.toContain('Road');
});

test('two medals at the finish: one for the road and one for the car, each with its own way to go', () => {
  const page = new ResultsScreen(ctx, { next() {}, replay() {}, retry() {}, quit() {} }), run: ResultsData = { spec: STAGES[0]!, time: 200, penalty: 0, medal: 'bronze', medals: { gold: 150, silver: 170, bronze: 210 }, splits: [{ time: 200, delta: NaN }], against: 'none', previousBest: null, record: false, topSpeed: 30, longestJump: 0, next: STAGES[1]!, reward: { run: 2, best: 0, car: 2, cups: [] },
    car: { car: 'errand', medal: 'silver', best: 'silver', medals: { gold: 190, silver: 220, bronze: 400 }, coins: 2, golden: false } };
  page.show(run); const both = (page.el as unknown as El).querySelector('.both')!.textContent; expect(both).toContain('RoadBronze30.00 s from silver'); expect(both).toContain('CarSilver10.00 s from gold'); expect(told(page)).not.toContain('golden sticker');
  page.show({ ...run, car: { ...run.car!, medal: 'gold', best: 'gold', golden: true } }); expect(told(page)).toContain('A golden sticker');
});
