import type { OldPlace } from './places.ts';

/**
 * The one table that ties the forest to the model files. `kind` must be a name from assets/plants/plants.json or
 * assets/rocks/rocks.json. Sizes: `radius` is the solid trunk or stone (0 = the car drives through), `height` its height at scale 1.
 */
export interface Species { kind: string; weight: number; scale: [number, number]; radius: number; height: number; lean: number; /** metres of the unscaled model that leaves and branches go to the side, up to the height of a wall */ reach?: number; /** metres of the unscaled model that stand below the ground or in the snow */ sink?: number; /** the wind has combed it: by the sea all of them lean inland, along +x of the model */ bent?: boolean }
/** metres to the side, up to the height of a wall */
/** The same for the soft plants of the older roads, which are sown before anybody asks for walls: whatever reaches into one is taken away at the end (`Collector.prune`). None of them is solid */
export const SOFT: Readonly<Record<string, number>> = { bracken_rust: 1.27, bracken_rust_02: 1.48, bracken_green_01: 1.42, foxglove_01: 0.50, gorse_01: 0.96, gorse_02: 1.39, sea_daisy_01: 0.43, sea_grass_01: 0.36, thrift_01: 0.28, thrift_02: 0.37, fern_green: 0.57, sasa: 0.75, azalea: 0.95, heather: 0.64, dwarf_pine: 1.41 };
export const reachOf = (s: Species, scale: number) => (s.reach ?? s.radius * 1.3) * scale;
export const sp = (kind: string, weight: number, lo: number, hi: number, radius: number, height: number, lean = 0.02): Species => ({ kind, weight, scale: [lo, hi], radius, height, lean });

export interface PlaceSpecies {
  spruce: Species[]; pine: Species[]; broad: Species[]; young: Species[];
  /** trees that had light on all sides: branches to the ground, broad crowns. Neighbours in this list also stand near each other */
  open: Species[];
  /** two to seven metres high, with branches to the ground: they close the edge of a wood, where light comes in below the crowns */
  skirt: Species[];
  /** knee to head high, at the forest edge and in ditches */
  bush: Species[]; fern: Species[]; heath: Species[];
  stump: Species[]; log: Species[]; stick: Species[];
  rock: Species[];
}

export const inSnow = (s: Species, sink: number): Species => ({ ...s, sink });
export const spruce = [sp('spruce_01', 3, 0.84, 1.15, 0.21, 17.8), sp('spruce_02', 2.4, 0.84, 1.12, 0.24, 21.5), sp('spruce_03', 2.2, 0.84, 1.15, 0.17, 13.8)];
export const pine = [sp('scots_pine_01', 1, 0.84, 1.15, 0.23, 18.9, 0.025), sp('scots_pine_02', 1, 0.8, 1.1, 0.25, 21.2, 0.025)];
/** the forest spruces with their bare foot below the ground: what is left has boughs down to the grass */
export const lowSpruce = (w: number) => [inSnow(sp('spruce_03', 1.5 * w, 0.62, 1.1, 0.15, 13.8), 3.3), inSnow(sp('spruce_01', 1 * w, 0.6, 1.0, 0.18, 17.8), 4.3)];
/** the tree of the open hill: crooked, with flat plates of needles and sky between them. One here and there, or it is no longer special */
export const openPine = (w: number) => sp('scots_pine_open_01', w, 0.62, 1.12, 0.26, 12.6, 0.05);
/** the flat-topped thorn tree of the dry hills */
export const umbrella = (w: number) => sp('olive_umbrella_01', w, 0.6, 1.35, 0.19, 5.2, 0.05);
export const birch = [sp('glen_birch_01', 1, 0.75, 1.15, 0.13, 13.8, 0.07), sp('glen_birch_02', 1.2, 0.7, 1.15, 0.1, 10.5, 0.09)];
export const sapling = [sp('young_spruce_01', 1, 0.7, 1.4, 0, 1.64), sp('young_spruce_02', 1, 0.7, 1.35, 0, 2.63)];
export const thicket = [sp('young_spruce_02', 2, 0.9, 2.3, 0.08, 2.63, 0.04), sp('young_spruce_01', 1.2, 1.1, 2.4, 0.08, 1.64, 0.04)];
export const stump = [sp('stump_01', 1, 0.72, 1.3, 0.3, 0.55), sp('stump_02', 1, 0.72, 1.3, 0.3, 0.5), sp('exposed_roots', 0.4, 0.8, 1.2, 0, 0.13)];
export const log = [sp('fallen_log_01', 1, 0.72, 1.3, 0, 0.4), sp('fallen_log_02', 1, 0.72, 1.3, 0, 0.32)];
export const stick = [sp('dead_branch_01', 1, 0.7, 1.4, 0, 0.3), sp('dead_branch_02', 1.4, 0.7, 1.5, 0, 0.1)];
export const boulder = [sp('boulder_a', 4, 0.5, 1.7, 0.26, 0.45, 0.25), sp('boulder_b', 1.6, 0.4, 1.1, 0.62, 0.7, 0.15), sp('boulder_e', 2.2, 0.4, 1.2, 0.55, 0.6, 0.2), sp('boulder_d', 0.7, 0.4, 1.0, 0.95, 0.83, 0.12), sp('boulder_c', 0.45, 0.45, 1.05, 1.15, 1.3, 0.1)];

/** wall pieces, each two metres long (along x) and 1.1 m high */
export const WALL_KINDS = ['wall_a', 'wall_b', 'wall_c'];

/** the first five places; the later ones keep theirs in ./place */
export const EARLY: Record<OldPlace, PlaceSpecies> = {
  glen: {
    spruce, pine, broad: birch, young: sapling, skirt: thicket, open: [...birch, ...lowSpruce(0.8), openPine(0.95)],
    bush: [sp('bramble', 2, 0.8, 1.4, 0, 0.68), sp('young_spruce_01', 0.6, 0.5, 0.9, 0, 1.64)], fern: [inSnow(sp('bracken_rust', 2.4, 0.75, 1.35, 0, 0.6, 0.12), 0.09), inSnow(sp('bracken_rust_02', 1.8, 0.7, 1.35, 0, 0.5, 0.12), 0.08), inSnow(sp('fern_green', 1, 0.8, 1.4, 0, 0.41, 0.12), 0.07)],
    heath: [sp('heather', 1.4, 0.8, 1.5, 0, 0.53, 0.05), sp('bilberry', 1, 0.8, 1.5, 0, 0.43, 0.05)], stump, log, stick, rock: boulder,
  },
  jarvi: {
    spruce, pine: [sp('scots_pine_01', 1, 0.95, 1.25, 0.23, 19.2, 0.02), sp('scots_pine_02', 1, 0.9, 1.2, 0.25, 21.3, 0.02)],
    broad: [sp('jarvi_birch_01', 1.2, 0.84, 1.2, 0.12, 14.6, 0.04), sp('jarvi_birch_02', 1, 0.84, 1.15, 0.14, 17.5, 0.03), sp('jarvi_birch_03', 1, 0.78, 1.15, 0.1, 13, 0.06)], young: sapling, open: [sp('jarvi_birch_01', 0.8, 0.6, 1.1, 0.12, 14.6, 0.05), sp('jarvi_birch_03', 1.4, 0.55, 1.1, 0.1, 13, 0.08), openPine(1.1), ...lowSpruce(0.6)], skirt: [...thicket, sp('jarvi_birch_03', 1.2, 0.25, 0.5, 0.1, 13, 0.08)],
    bush: [sp('juniper', 1.4, 0.8, 1.6, 0, 0.97, 0.04), sp('young_spruce_01', 0.7, 0.5, 1, 0, 1.64)], fern: [sp('blueberry', 1, 0.8, 1.4, 0, 0.36)], heath: [sp('blueberry', 1, 0.8, 1.5, 0, 0.36), sp('juniper', 0.5, 0.7, 1.2, 0, 0.97)], stump, log, stick,
    rock: [sp('boulder_b', 1.4, 0.35, 1.1, 0.62, 0.7, 0.15), sp('boulder_e', 2.2, 0.35, 1.2, 0.55, 0.6, 0.2), sp('boulder_c', 0.5, 0.45, 1.05, 1.15, 1.3, 0.1)],
  },
  fjell: {
    spruce: [inSnow(sp('snow_spruce_01', 5, 0.84, 1.2, 0.16, 13.2), 1.1), inSnow(sp('snow_spruce_02', 5, 0.84, 1.12, 0.23, 19.4), 1.5), ...spruce.map(s => inSnow(s, 0.8))], pine: [sp('snow_spruce_01', 1, 0.7, 1.1, 0.16, 13.2), sp('bare_birch', 1, 0.8, 1.1, 0.11, 12, 0.05)],
    broad: [sp('bare_birch', 1, 0.72, 1.15, 0.11, 12, 0.05)], young: [inSnow(sp('snow_spruce_01', 1, 0.14, 0.33, 0, 13.2, 0.03), 3)], open: [inSnow(sp('snow_spruce_01', 1, 0.6, 1.1, 0.16, 13.2), 1.3)], skirt: [inSnow(sp('snow_spruce_01', 1, 0.2, 0.62, 0.16, 13.2, 0.03), 3)], bush: [sp('snow_bush', 1, 0.8, 1.6, 0, 0.63), inSnow(sp('snow_spruce_01', 0.5, 0.09, 0.19, 0, 13.2, 0.03), 3)], fern: [], heath: [sp('snow_bush', 1, 0.7, 1.3, 0, 0.63)], stump, log, stick: [],
    rock: [sp('boulder_alpine_01', 1, 0.4, 1, 1.1, 1.4, 0.2), sp('boulder_alpine_03', 1, 0.5, 1.2, 0.65, 0.41, 0.2)],
  },
  col: {
    spruce: [sp('larch_01', 2.4, 0.8, 1.2, 0.19, 16.4, 0.03), sp('larch_02', 2, 0.8, 1.15, 0.23, 20.1, 0.03), sp('spruce_01', 1, 0.75, 1.1, 0.21, 17.8), sp('spruce_03', 1, 0.75, 1.1, 0.17, 13.8)], pine, broad: [sp('larch_01', 1, 0.6, 1, 0.19, 16.4, 0.04)], young: sapling, open: [inSnow(sp('larch_01', 2, 0.55, 1.05, 0.17, 16.4, 0.05), 3.2), ...lowSpruce(0.7), openPine(0.55)], skirt: [...thicket, sp('larch_01', 1.6, 0.18, 0.42, 0.19, 16.4, 0.05)],
    bush: [sp('dwarf_pine', 1, 0.7, 1.5, 0, 1.44, 0.05)], fern: [], heath: [sp('dwarf_pine', 1, 0.5, 1.1, 0, 1.44, 0.05), sp('heather', 1, 0.7, 1.2, 0, 0.53)], stump, log, stick,
    rock: [sp('boulder_alpine_01', 0.8, 0.35, 1.1, 1.1, 1.4, 0.2), sp('boulder_alpine_02', 1.2, 0.5, 1.5, 0.48, 0.57, 0.25), sp('boulder_alpine_03', 1.2, 0.5, 1.5, 0.65, 0.41, 0.25)],
  },
  terra: {
    spruce: [umbrella(3), sp('olive_01', 1, 0.55, 1.2, 0.24, 6.2, 0.05), sp('olive_02', 1, 0.6, 1.2, 0.28, 7.8, 0.05)], pine: [umbrella(2.4), sp('dead_tree', 0.35, 0.6, 1.05, 0.21, 6.8, 0.06), sp('olive_01', 1, 0.5, 0.95, 0.24, 6.2, 0.06)],
    broad: [sp('olive_01', 1, 0.66, 1.15, 0.24, 6.2, 0.05), sp('olive_02', 1, 0.7, 1.15, 0.28, 7.8, 0.05)], young: [sp('thorn_scrub_03', 1, 0.9, 1.7, 0, 1.29, 0.05)], open: [], skirt: [],
    bush: [sp('thorn_scrub_01', 1.2, 0.8, 1.6, 0, 0.69, 0.06), sp('thorn_scrub_02', 1.2, 0.8, 1.6, 0, 0.98, 0.06), sp('thorn_scrub_03', 1, 0.8, 1.6, 0, 1.29, 0.06)], fern: [sp('thorn_scrub_01', 1, 0.6, 1.2, 0, 0.69, 0.06)],
    heath: [sp('thorn_scrub_01', 2, 0.6, 1.3, 0, 0.69, 0.06), sp('thorn_scrub_02', 1, 0.6, 1.3, 0, 0.98, 0.06), sp('agave', 0.35, 0.8, 1.5, 0, 0.7, 0.05)], stump: [], log: [], stick: [sp('dead_branch_01', 1, 0.7, 1.3, 0, 0.3)],
    rock: [sp('boulder_ochre_01', 1.2, 0.4, 1.3, 0.55, 0.53, 0.25), sp('boulder_ochre_02', 0.7, 0.35, 1.1, 1.05, 1.14, 0.2), sp('boulder_ochre_03', 2, 0.5, 1.6, 0.28, 0.3, 0.3), sp('boulder_ochre_04', 0.4, 0.4, 1.1, 1.1, 1.5, 0.12)],
  },
};
