import { expect, test } from 'bun:test';
import { referenceTime } from '../../src/sim/index.ts';
import { TEAM, tuningFor } from '../../src/sim/tuning.ts';
import { createGround, generateStage, stageById } from '../../src/stage/index.ts';

test('the landing on the way down from the lighthouse leaves room for the bend', async () => {
  const stage = await generateStage(stageById('coast-1-back')!), ground = createGround(stage);
  for (const real of [false, true]) expect(referenceTime(stage, ground, 1, 'vesper', tuningFor('vesper', TEAM, real))).toBeFinite();
}, 60000);
