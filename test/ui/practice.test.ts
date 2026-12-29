import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import { Practice } from '../../src/game/practice.ts';
import { makePreview } from '../../src/game/rules.ts';
import { testOf } from '../../src/shared/career.ts';
import { printPaper } from '../../src/shared/privateer/paper.ts';
import { LOOPS, SPARE_MILE } from '../../src/shared/privateer/track.ts';
import { practiceRoad } from '../../src/stage/practice.ts';
import type { Ctx } from '../../src/ui/core.ts';
import { Hud } from '../../src/ui/hud.ts';
import type { HudFrame, RaceInfo } from '../../src/ui/types.ts';

beforeAll(open); afterAll(close);

test('the instructor on snow, in both units, leaves the stage clock to its own roads', () => {
  const hud = new Hud({ device: 'gamepad', signs: 'letters', host: { sound() {}, resetCar() {} } } as unknown as Ctx);
  const p = new Practice(printPaper(3, 1, 5000)[1].motor, testOf('i3'));
  const frame: HudFrame = { speed: 0, gear: 1, rpm: 1300, rpmRedline: 0, rpmMax: 0, shiftLight: false, time: 0, countdown: -10,
    s: 0, penalty: 0, wrongWay: false, resetPrompt: false, photoHint: false, ghostGap: NaN, ghostS: NaN };
  const info: RaceInfo = { spec: SPARE_MILE, practice: p, notes: [], record: null, ghost: false, preview: makePreview(practiceRoad()) };
  hud.begin(info); hud.setUnits('kmh'); hud.frame(frame);
  const el = hud.el as unknown as El, note = el.querySelector('.mile-note')!;
  expect(el.querySelector('.mile-clock')!.textContent).toContain('Snow');
  expect(note.textContent).toContain('50–60 km/h'); expect(note.textContent).toContain('0 / 2'); expect(note.textContent).toContain('handbrake for a second');
  p.reason = 'slow'; p.speed = 8; hud.frame(frame); expect(note.textContent).toContain('Too slow · 29 km/h');
  p.speed = 10; hud.frame(frame); expect(note.textContent).toContain('36 km/h');
  hud.setUnits('mph'); hud.frame(frame); expect(note.textContent).toContain('22 mph');
  p.angle = .26; p.reason = 'early'; hud.frame(frame); expect(note.textContent).toContain('Handbrake too early'); expect(note.textContent).toContain('15° of 22°');
  expect(note.textContent).toContain('Wait a blink before the handbrake.');
  p.angle = .379; p.reason = 'angle'; hud.frame(frame);
  expect(note.textContent).toContain('21.7° of 22°'); // a near miss mustn't read as a pass
  p.reason = 'count'; p.value = 1; hud.frame(frame); expect(note.textContent).toContain('That counts!'); expect(note.textContent).toContain('1 / 2');
  p.reset(LOOPS[1]); hud.frame(frame); expect(note.textContent).toContain('Back to snow');
  hud.begin({ ...info, spec: testOf('i3')!.road, practice: undefined }); hud.frame(frame);
  expect(el.querySelector('.mile-clock')).toBeNull(); expect(el.querySelector('.mile-note')).toBeNull();
});
