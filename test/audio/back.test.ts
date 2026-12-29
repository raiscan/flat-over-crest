import { expect, test } from 'bun:test';
import { planVoice, stageBank, VOICE_COMMON, type VoiceSheet } from '../../src/audio/voice.ts';
import { coDrivers } from '../../src/shared/codrivers.ts';
import { journey } from '../../src/shared/dust.ts';
import { EVERY, STAGES, otherWay } from '../../src/stage/index.ts';
import { callsOf } from '../../tools/calls.ts';

test('every co-driver can read the new calls, even after missing a corner', async () => {
  const roads = [...STAGES, ...journey(EVERY)].map(otherWay);
  const stages = await callsOf(roads.map(s => [s.id]), 2);
  expect(stages.map(s => s.id)).toEqual(roads.map(s => s.id));
  for (const who of coDrivers()) {
    const sheet = await Bun.file(`assets/audio/voices/${who}/codriver.json`).json() as VoiceSheet;
    for (const { id, any, place } of stages) {
      if (STAGES.some(s => s.place === place)) {
        const key = 'welcome_' + place;
        expect(planVoice([key], sheet, [stageBank(sheet, id), VOICE_COMMON]).map(p => p.key)).toEqual([key]);
      }
      expect(any.length).toBeGreaterThan(0);
      for (const key of any) {
        const pieces = planVoice(key.split('+'), sheet, [stageBank(sheet, id), VOICE_COMMON]);
        expect(pieces.map(p => p.key).join('+'), who + ' on ' + id).toBe(key);
      }
    }
  }
}, 240000);
