/**
 * The places that came after the first five. Each has one file here with everything that makes it look different;
 * what it stands on comes from src/stage/place, its words and sounds from src/shared/places.ts.
 */
import type { Ground, LookId, PropPlacement, SceneFrame, StageData, Vec3 } from '../../contracts.ts';
import type { LaterPlace } from '../../shared/places.ts';
import type { Rng } from '../../shared/rng.ts';
import type { OldPlace } from '../../stage/places.ts';
import type { Life } from '../animals/birds.ts';
import type { Herd } from '../animals/species.ts';
import type { OwnAir, Palette } from '../fx/index.ts';
import type { AddProp } from '../props/layout.ts';
import type { Drawable, Renderer } from '../renderer.ts';
import type { AirLook, GroundLook } from '../roads.ts';
import type { Veil } from '../veil.ts';
import { chateau, ferry, gorge, medina, pass } from './journey.ts';
import { coast } from './coast.ts';
import { croc } from './croc.ts';
import { dunes } from './dunes.ts';
import { globe } from './globe.ts';
import { island } from './island.ts';
import { kettle } from './kettle.ts';
import { lava } from './lava.ts';
import { moose } from './moose.ts';
import { nose } from './nose.ts';
import { noel } from './noel.ts';
import { outback } from './outback.ts';
import { sakura } from './sakura.ts';
import { salt } from './salt.ts';
import { savanna } from './savanna.ts';
import { soggy } from './soggy.ts';
import { storm } from './storm.ts';
import { strip } from './strip.ts';
import { turnip } from './turnip.ts';

/** Something only this place has: a sea, lava, fairy lights, petals. Made once, when its place is loaded for the first time; that is when it asks for its programs (tools/shaders.ts looks for them there), and it keeps them */
export interface Extra extends Partial<Drawable> {
  /** everything it needs for this stage, while the loading page is up */
  load(stage: StageData, ground: Ground): Promise<void>;
  /** once per frame, before the picture is drawn. time = seconds, the same clock as in the shaders (uTime.x) */
  update?(scene: SceneFrame, time: number): void;
  /** see-through layers over the lit picture */
  veils?: Veil[];
  /** steam, sparks and splashes: made with the tools of the effects, once per frame */ air?: OwnAir;
  /** how loud it is at the camera now, 0..1: the second sound of its place (`heard` in src/shared/places.ts) */ readonly loud?: number;
  /** the stage is over: textures and meshes go back, programs stay; also when `load` never came to its end */ unload(): void;
}
export interface LaterLook {
  ground: GroundLook; airs: Partial<Record<LookId, AirLook>>;
  /** what the ground looks like once it is in the air, and as dirt on the car */ palette: Palette; dirt: [number, number, number];
  herds: Herd[]; birds: Life;
  /** what the people wear: assets/props/crowd-<crowd>.glb; whose houses stand here: assets/props/homes-<homes>.glb */ crowd: 'wet' | 'warm' | 'snow'; homes: string; /** how far spring has come: 0 = last year's straw stands between the blades, 1 = young green everywhere */ fresh?: number;
  /** a set of models of its own, assets/props/<things>.glb with nodes "<name>/0" (near), "/1", "/2" (far), and its picture assets/props/<things>.webp; without a picture they use the common one */
  things?: { models: string; /** and other files of the same kind */ also?: string | readonly string[]; picture?: string; /** metres from which one still sees a thing; without it 870 for large ones. `people` and `rest`: at least so far for people, and for everything that has no line of its own */ reach?: Record<string, number> };
  /** its own grass: metres the short blades are high, metres the tall ones have more, how densely they stand 0..1, share of seed heads. Without it that of the place it is `like`. The colours are those of a plain of straw */ verge?: [number, number, number, number];
  /** grass grows in round cushions with bare ground between them (SPINIFEX in place/red.ts) */ clumps?: true;
  /** turns a thing the generator put down (a type that src/gfx/props/layout.ts does not know) into models; without it the model is called like the type */
  lay?(p: PropPlacement, add: AddProp, ground: Ground, rng: Rng): void;
  /** where smoke rises: tops of the chimneys, at most 16. `usual` = those of the common cabins and barns */ chimneys?(props: readonly PropPlacement[], usual: Vec3[], ground: Ground): Vec3[];
  /** how thick the veils of dust are that the wind lifts far off, where the place is `like` the red hills; 1 = as thick as there */ veils?: number;
  extras?(r: Renderer): Extra[];
  /** where one drives so fast that things must be seen earlier: how many times as far as usual, by the beginning of the name of a bush or a stone (src/gfx/flora.ts) */ sight?: Record<string, number>;
  /** the grass at the roadside is that of another place; lane = it also grows down the middle of the road */ cover?: { as: OldPlace; lane?: boolean };
}
export const LATE: Record<LaterPlace, LaterLook> = { noel, sakura, savanna, coast, lava, outback, island, soggy, moose, croc, turnip, globe, kettle, chateau, pass, ferry, gorge, dunes, salt, storm, medina, nose, strip };
export const lateLook = (place: string): LaterLook | undefined => LATE[place as LaterPlace];
