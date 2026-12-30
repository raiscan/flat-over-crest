import { expect, test } from 'bun:test';
import { CAR_SPEC } from '../../src/contracts.ts';
import { voiceOf } from '../../src/audio/engine.ts';
import { Field } from '../../src/game/field.ts';
import { meetingRules } from '../../src/game/grid.ts';
import { readMotor } from '../../src/game/privateer.ts';
import { FOES, foeOf } from '../../src/shared/foes.ts';
import { hosts, pack } from '../../src/shared/privateer/calendar.ts';
import { PRIVATE_CARS, apart } from '../../src/shared/privateer/cars.ts';
import { CLASSES, RIVALS, checks, classOf } from '../../src/shared/privateer/events.ts';
import { entries, regulars, trim, WEEKS } from '../../src/shared/privateer/field.ts';
import { GROUPS, steps } from '../../src/shared/privateer/parts.ts';
import { SPEEDS } from '../../src/shared/privateer/speeds.ts';
import { CEILINGS, tuned } from '../../src/sim/workshop.ts';
import { TRACKS, createGround, generateStage } from '../../src/stage/index.ts';

test('each driver keeps the car for the season, with a spare only if you bring the same one', () => {
  const seen = new Set<string>();
  for (const cls of CLASSES) {
    const seed = 153;
    expect(entries(cls, 441, 1)).not.toEqual(entries(cls, seed, 1));
    for (let week = 1; week <= WEEKS * 3; week += WEEKS) {
      const cars = entries(cls, seed, week), next = entries(cls, seed, week + WEEKS);
      expect(entries(cls, seed, week + WEEKS - 1)).toEqual(cars);
      expect(new Set(cars).size).toBe(FOES.length);
      cars.forEach((id, i) => {
        seen.add(id); expect(next[i]).not.toBe(id);
        const others = entries(cls, seed, week, id);
        expect(others).not.toContain(id); expect(new Set(others).size).toBe(FOES.length);
        expect(others.filter((c, j) => c !== cars[j])).toHaveLength(1);
        expect(CAR_SPEC[id].soon).toBeFalsy();
        const parts = trim(cls, id), motor = readMotor({ id, parts })!;
        expect(checks(cls, motor).every(c => c.ok)).toBe(true);
        for (const key of GROUPS) expect(parts[key] ?? 0).toBeLessThanOrEqual(steps(key));
        for (const track of TRACKS.filter(t => hosts(cls, t))) {
          const pace = SPEEDS[track.place]![cls.id + '/' + id]!;
          expect(pace).toHaveLength(4);
          expect(pace.every(p => p > 0 && p <= 10000)).toBe(true);
        }
      });
    }
  }
  expect([...seen].sort()).toEqual(PRIVATE_CARS.filter(id => !apart(id)).sort());
});

test('the invited four bring the cars on the sheet, with their actual weight, voice and colours', async () => {
  const road = await generateStage(TRACKS[0]!), ground = createGround(road), cls = classOf('l'), seed = 122, seen = new Set<string>();
  for (let week = 1; week <= WEEKS * 3; week++) {
    const who = regulars(cls, seed, week, 'vesper'), sheet = entries(cls, seed, week, 'vesper'), invited = pack(seed, week);
    const field = new Field(who, road, ground, { pace: 1, wait: 0, spurt: 1, back: 0, grip: 1 }, true, 4, meetingRules(cls, road.spec, false));
    field.drivers.forEach((f, i) => {
      const j = invited[i]!, id = sheet[j]!, foe = foeOf(RIVALS[j])!, motor = readMotor({ id, parts: trim(cls, id) })!;
      const t = tuned({ ...motor, ceiling: CEILINGS[0] });
      expect(f.who.name).toBe(foe.name); expect(f.frame.id).toBe(id);
      expect(f.frame.livery.primary).toBe(foe.livery.primary); expect(f.frame.hornKind).toBe(foe.horn);
      expect(f.mass).toBe(t.chassis.mass); expect(f.frame.engine?.limit).toBe(t.drive.limit);
      expect(voiceOf(id, f.frame.engine)).toBe(t.drive.diesel && id !== 'passe' ? 'diesel' : id);
      seen.add(id);
    });
  }
  expect(seen.has('bull') && seen.has('dripper')).toBe(true);
}, 30000);
