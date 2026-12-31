import type { PlaceId, StageSpec } from '../contracts.ts';
import { EARLY, WALL_KINDS, sp, type PlaceSpecies, type Species } from './kinds.ts';
import { LATER, PLACE, type Later } from './places.ts';
export type { PlaceSpecies, Species } from './kinds.ts';

export const SPECIES: Record<PlaceId, PlaceSpecies> = { ...EARLY, noel: LATER.noel.species, sakura: LATER.sakura.species, savanna: LATER.savanna.species, coast: LATER.coast.species, lava: LATER.lava.species, outback: LATER.outback.species, island: LATER.island.species, soggy: LATER.soggy.species, moose: LATER.moose.species, croc: LATER.croc.species, turnip: LATER.turnip.species, globe: LATER.globe.species, kettle: LATER.kettle.species, chateau: LATER.chateau.species, pass: LATER.pass.species, ferry: LATER.ferry.species, gorge: LATER.gorge.species, medina: LATER.medina.species, dunes: LATER.dunes.species, salt: LATER.salt.species, storm: LATER.storm.species, nose: LATER.nose.species, strip: LATER.strip.species };
/** the names of everything in this place's woods that is a tree and no bush: taller than two people */
export const treesOf = (p: PlaceId): Set<string> => { const w = SPECIES[p]; return new Set([...w.spruce, ...w.pine, ...w.broad, ...w.open, ...w.skirt].filter(s => s.height > 4).map(s => s.kind)); };
/** faces of rock without a back, for banks at least as tall: the face looks along +z. Width, height and depth in metres */
export const CLIFFS: (Species & { wide: number; deep: number })[] = [{ ...sp('cliff_grey_01', 1, 1, 1, 0, 7.8), wide: 10.8, deep: 8.3 }, { ...sp('cliff_grey_02', 1, 1, 1, 0, 7.85), wide: 8.6, deep: 6.5 }];
/** every name the generator can use, for checking against the asset lists */
export const allKinds = (p: PlaceId) => [...new Set(Object.values(SPECIES[p]).flat().map((s: Species) => s.kind))];
export { WALL_KINDS };
/** The club borrows the circuit's sunshine, but has snow spruces and alpine rocks of its own. */
export type Wood = PlaceId | 'practice';
export const woodOf = (s: StageSpec): Wood => s.practice ? 'practice' : s.place;
const club = () => {
  const { jarvi: warm, fjell: cold } = EARLY;
  return [...new Set([warm.spruce, warm.pine, warm.broad, warm.bush, warm.rock, cold.spruce, cold.bush, cold.rock].flat().map(s => s.kind))];
};
/** what stands on a stage of this place, known before the stage is made: its files can set off at once */
export const kindsOf = (p: Wood): string[] => p === 'practice' ? club() : [...allKinds(p), ...(PLACE[p].like === 'glen' ? WALL_KINDS : PLACE[p].like === 'col' ? CLIFFS.map(c => c.kind) : []), ...((LATER[p as keyof typeof LATER] as Later | undefined)?.kinds ?? [])];
