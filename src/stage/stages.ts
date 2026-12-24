import type { LookId, PlaceId, StageSpec } from '../contracts.ts';
import { PLACES } from '../contracts.ts';
import { Rng, seedFromText } from '../shared/rng.ts';

const stage = (id: string, name: string, place: PlaceId, look: LookId, seed: number, length: number, difficulty: number): StageSpec => ({ id, name, place, look, seed, length, difficulty });

/** the fixed stages; seeds chosen by looking at many */
export const STAGES: StageSpec[] = [
  stage('glen-1', 'Glen Corrie', 'glen', 'glen_break', 8, 2600, 0.3),
  stage('glen-2', 'Black Water', 'glen', 'glen_rain', 23, 3600, 0.65),
  stage('jarvi-1', 'Järvilinna', 'jarvi', 'jarvi_evening', 13, 2700, 0.25),
  stage('jarvi-2', 'Kultaharju', 'jarvi', 'jarvi_day', 3, 3900, 0.55),
  stage('fjell-1', 'Norrfjäll', 'fjell', 'fjell_dusk', 13, 2500, 0.3),
  stage('fjell-2', 'Vintermyra', 'fjell', 'fjell_night', 3, 3500, 0.6),
  stage('col-1', 'Col des Aigles', 'col', 'col_clear', 16, 2600, 0.35),
  stage('col-2', "Pas de l'Orage", 'col', 'col_storm', 23, 3800, 0.65),
  stage('terra-1', 'Terra Rossa', 'terra', 'terra_low', 23, 2600, 0.3),
  stage('terra-2', 'Serra do Pó', 'terra', 'terra_noon', 26, 3700, 0.65),
];

const LOOKS_OF: Record<PlaceId, LookId[]> = { glen: ['glen_mist', 'glen_rain', 'glen_break'], jarvi: ['jarvi_evening', 'jarvi_day'], fjell: ['fjell_dusk', 'fjell_night'], col: ['col_storm', 'col_clear'], terra: ['terra_low', 'terra_noon'] };
const NAMES: Record<PlaceId, [string[], string[]]> = {
  glen: [['Corrie', 'Birken', 'Heather', 'Raven', 'Stag', 'Whin', 'Peat', 'Mossy', 'Larch', 'Misty'], ['Glen', 'Brae', 'Burn', 'Moor', 'Knowe', 'Forest', 'Hill', 'Water']],
  jarvi: [['Koivu', 'Hopea', 'Kulta', 'Hauki', 'Mänty', 'Karhu', 'Joutsen', 'Ranta'], ['järvi', 'harju', 'niemi', 'mäki', 'lampi', 'ranta', 'kangas']],
  fjell: [['Vinter', 'Björk', 'Ren', 'Ström', 'Frost', 'Gran', 'Räv', 'Storm'], ['myra', 'fjäll', 'dalen', 'sjön', 'berget', 'skogen']],
  col: [['Col', 'Pas', 'Montée', 'Combe'], [' du Mélèze', ' des Marmottes', ' de la Brume', ' du Vieux Pont', ' des Chamois', ' de la Cascade']],
  terra: [['Serra', 'Vale', 'Monte', 'Ribeira'], [' Vermelha', ' do Sol', ' das Oliveiras', ' Seca', ' do Vento', ' da Raposa']],
};

/** any text gives a stage; the same text always gives the same one */
export function randomStage(seedText: string, place?: PlaceId, length?: number, difficulty?: number): StageSpec {
  const seed = seedFromText(seedText.trim().toLowerCase()), rng = new Rng(seed, 9), p = place ?? rng.pick(PLACES), [a, b] = NAMES[p], first = rng.pick(a), second = rng.pick(b), gap = p === 'glen' ? ' ' : '';
  const name = first.toLowerCase() === second.trim().toLowerCase() ? first : first + gap + second, look = rng.pick(LOOKS_OF[p]), len = Math.round(rng.range(22, 42)) * 100, diff = Math.round(rng.range(0.15, 0.85) * 20) / 20;
  return { id: `random-${p}-${seed}`, name, place: p, look, seed, length: length ?? len, difficulty: difficulty ?? diff };
}
