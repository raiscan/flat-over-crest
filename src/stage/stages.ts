import type { LookId, PlaceId, StageSpec } from '../contracts.ts';
import { CIRCUITS, OPEN, RANDOM, UNFINISHED } from '../contracts.ts';
import { NOSE } from '../shared/nose.ts';
import { STRIPS, isStrip } from '../shared/strip.ts';
import { factsOf } from '../shared/places.ts';
import { Rng, seedFromText } from '../shared/rng.ts';
import { LATER, type OldPlace } from './places.ts';

const stage = (id: string, name: string, place: PlaceId, look: LookId, seed: number, length: number, difficulty: number): StageSpec => ({ id, name, place, look, seed, length, difficulty });

/** every fixed rally, circuit and Dust Run stage, also those of a place that is still being built; seeds chosen by looking at many */
export const EVERY: StageSpec[] = [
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
  ...(Object.keys(LATER) as (keyof typeof LATER)[]).flatMap(p => LATER[p].roads.map(r => stage(r.id, r.name, p, r.look, r.seed, r.length, r.difficulty))),
];
/** the ones a player can choose */
export const STAGES: StageSpec[] = EVERY.filter(s => OPEN.includes(s.place));
/** the rallycross circuits, in the order in which they are driven */
export const TRACKS: StageSpec[] = CIRCUITS.filter(p => !UNFINISHED.includes(p)).flatMap(p => EVERY.filter(s => s.place === p));
/** those whose times the computer works out, for the road and for every car (tools/medals.ts): all but a lap, whose times somebody has thought of */
export const MEASURED: StageSpec[] = STAGES.filter(s => !factsOf(s.place)?.lap);
/** Keep the lists used by cups, careers and championships one way only. */
export const otherWay = (s: StageSpec): StageSpec => s.place === 'nose' ? NOSE : isStrip(s) ? s : ({ ...s, id: s.id + '-back', back: true });
const BACK = EVERY.map(otherWay);
export const stageById = (id: string | undefined): StageSpec | undefined => id === NOSE.id ? NOSE : EVERY.find(s => s.id === id) ?? BACK.find(s => s.id === id) ?? STRIPS.find(s => s.id === id);

const LOOKS_OF: Record<OldPlace, LookId[]> = { glen: ['glen_mist', 'glen_rain', 'glen_break'], jarvi: ['jarvi_evening', 'jarvi_day'], fjell: ['fjell_dusk', 'fjell_night'], col: ['col_storm', 'col_clear'], terra: ['terra_low', 'terra_noon'] };
const NAMES: Record<OldPlace, [string[], string[]]> = {
  glen: [['Corrie', 'Birken', 'Heather', 'Raven', 'Stag', 'Whin', 'Peat', 'Mossy', 'Larch', 'Misty'], ['Glen', 'Brae', 'Burn', 'Moor', 'Knowe', 'Forest', 'Hill', 'Water']],
  jarvi: [['Koivu', 'Hopea', 'Kulta', 'Hauki', 'Mänty', 'Karhu', 'Joutsen', 'Ranta'], ['järvi', 'harju', 'niemi', 'mäki', 'lampi', 'ranta', 'kangas']],
  fjell: [['Vinter', 'Björk', 'Ren', 'Ström', 'Frost', 'Gran', 'Räv', 'Storm'], ['myra', 'fjäll', 'dalen', 'sjön', 'berget', 'skogen']],
  col: [['Col', 'Pas', 'Montée', 'Combe'], [' du Mélèze', ' des Marmottes', ' de la Brume', ' du Vieux Pont', ' des Chamois', ' de la Cascade']],
  terra: [['Serra', 'Vale', 'Monte', 'Ribeira'], [' Vermelha', ' do Sol', ' das Oliveiras', ' Seca', ' do Vento', ' da Raposa']],
};

/** any text gives a stage; the same text always gives the same one */
export const randomStage = (seedText: string, place?: PlaceId, length?: number, difficulty?: number): StageSpec => randomFrom(seedFromText(seedText.trim().toLowerCase()), place, length, difficulty);
/** the same from the number that the text comes to. Without a place the dice choose one, and all that they say afterwards is different */
export function randomFrom(seed: number, place?: PlaceId, length?: number, difficulty?: number): StageSpec {
  const rng = new Rng(seed, 9), p = place ?? rng.pick(RANDOM), later = p in LATER ? LATER[p as keyof typeof LATER] : null, [a, b] = later?.names ?? NAMES[p as OldPlace], first = rng.pick(a), second = rng.pick(b), gap = later ? later.gap ?? '' : p === 'glen' ? ' ' : '';
  const name = first.toLowerCase() === second.trim().toLowerCase() ? first : first + gap + second, look = rng.pick(later?.looks ?? LOOKS_OF[p as OldPlace]), len = Math.round(rng.range(22, 42)) * 100, diff = Math.round(rng.range(0.15, 0.85) * 20) / 20;
  return { id: `random-${p}-${seed}`, name, place: p, look, seed, length: length ?? len, difficulty: difficulty ?? diff };
}
