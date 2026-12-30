/** The road on the hills page. Names mark the beginning of each part. */
import type { StageSpec } from '../contracts.ts';

export const NOSE: StageSpec = { id: 'nose-1', place: 'nose', name: 'The Nosebleed', look: 'nose_cloud', seed: 923, length: 6727, difficulty: .76 };
export const NOSE_PARTS: [number, string][] = [[0, 'The quay'], [470, 'The vines'], [1300, 'Beech Wood'], [1880, 'The gallery'], [2625, 'The dam'],
  [3100, 'High Pasture'], [3910, 'The ladder'], [4940, 'Knife Edge'], [5640, 'The tarn'], [6350, 'Last pitch']];
/** Where the stream has frozen across the road, one in eight uphill. */
export const ICE = [5970, 6015] as const;

export const noseKey = (id: string) => NOSE.id + '.' + id;
