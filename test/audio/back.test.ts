import { expect, test } from 'bun:test';
import { planVoice, roadBanks, VOICE_COMMON, type VoiceSheet } from '../../src/audio/voice.ts';
import { coDrivers } from '../../src/shared/codrivers.ts';
import { journey } from '../../src/shared/dust.ts';
import { EVERY, STAGES, otherWay } from '../../src/stage/index.ts';
import { callsOf } from '../../tools/calls.ts';

test('every co-driver can read the new calls, even after missing a corner', async () => {
  const roads = [...STAGES, ...journey(EVERY)].map(otherWay);
  const stages = await callsOf(roads.map(s => [s.id]), 2);
  expect(stages.map(s => s.id)).toEqual(roads.map(s => s.id));
  const joined: [number, string][] = [];
  for (const who of coDrivers()) {
    const sheet = await Bun.file(`assets/audio/voices/${who}/codriver.json`).json() as VoiceSheet;
    for (const { id, place } of [...roads, ...EVERY]) if (place !== 'nose') { // up there nobody has time for it
      const key = 'welcome_' + place;
      expect(planVoice([key], sheet, [...roadBanks(sheet, id), VOICE_COMMON]).map(p => p.key), who + ' on ' + id).toEqual([key]);
    }
    for (const { id, any } of stages) {
      expect(any.length).toBeGreaterThan(0);
      let count = 0;
      for (const key of any) {
        const pieces = planVoice(key.split('+'), sheet, [...roadBanks(sheet, id), VOICE_COMMON]);
        expect(pieces.map(p => p.key).join('+'), who + ' on ' + id).toBe(key);
        count += pieces.length;
      }
      joined.push([count / any.length, who + ' on ' + id]);
    }
  }
  // Nobody has recorded these roads the other way round. Borrowed calls still have to sound like calls, not like single words.
  for (const [pieces, where] of joined) expect(pieces, where).toBeLessThan(2.6);
  expect(joined.reduce((n, [pieces]) => n + pieces, 0) / joined.length).toBeLessThan(1.75);
}, 240000);
