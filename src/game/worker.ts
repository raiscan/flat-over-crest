import type { StageSpec } from '../contracts.ts';
import { turnedRoad } from '../stage/turn.ts';
import { makePlan } from '../stage/plan.ts';
import { knownMedals } from './medals.ts';
import { makePreview } from './rules.ts';

self.onmessage = (message: MessageEvent<StageSpec>) => {
  try {
    const { road } = makePlan(message.data).track, preview = makePreview(message.data.back ? turnedRoad(road) : road, [], knownMedals(message.data) ?? undefined);
    self.postMessage({ preview }, { transfer: [preview.xz.buffer, preview.y.buffer] });
  } catch (error) { self.postMessage({ error: String(error) }); }
};
