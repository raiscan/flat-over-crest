import type { LookId } from '../../contracts.ts';
import type { Extra } from '../place/index.ts';
import type { Renderer } from '../renderer.ts';
import { Ash } from './ash.ts';
import { Eruption } from './eruption.ts';
import { Fall, Panes } from './fall.ts';
import { Glints } from './glints.ts';
import { River } from './river.ts';
import { Vapours } from './vapours.ts';

/** how much ash comes down, and how many of its flakes still glow */
const ASH: Partial<Record<LookId, [number, number]>> = { lava_dusk: [0.16, 0.10], lava_ash: [1, 0.08], kettle_dusk: [0.14, 0.22] };

/** Everything that glows, steams and falls on the volcanic island: the lava beside the road and its light, the mountain on the horizon, vents and geyser, the waterfall, the ash. */
export function fireExtras(r: Renderer): Extra[] {
  const river = new River(r), eruption = new Eruption(r), ash = new Ash(r), air = new Vapours(), fall = new Fall(r), panes = new Panes(r), glints = new Glints(r);
  const own = r.onFrame; r.onFrame = b => { own?.(b); river.write(b); };
  return [
    { load: s => river.load(s.props), unload: () => river.clear(), collect: (kind, i, v) => river.collect(kind, i, v), draw: (pass, i) => river.draw(pass, i), veils: [river.light, river.glow] },
    { load: (s, g) => { eruption.smoulder = s.spec.look === 'lava_ash' ? 2.6 : 1.3; return eruption.load(s.props, g); }, unload: () => eruption.clear(), veils: [eruption] },
    { load: async s => { air.load(s.props); fall.load(s.props); panes.load(s.props); glints.load(s.props); [ash.much, ash.sparks] = ASH[s.spec.look] ?? [0, 0]; }, unload: () => { air.load([]); fall.clear(); panes.clear(); glints.clear(); ash.much = 0; }, veils: [fall, panes, glints, ash], air, get loud() { return air.loud; } },
  ];
}
