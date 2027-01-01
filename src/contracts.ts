/**
 * The agreements between the parts of the game. Everything here is plain data or a small interface, so that a
 * part can be built and tested without the others. Units: metres, seconds, radians, kilograms. Y is up, right-handed.
 *
 * Heading psi: 0 faces -Z, positive turns LEFT.  forward = (-sin psi, 0, -cos psi)   right = (cos psi, 0, -sin psi)
 * Road coordinates: s = metres along the centre line from the start line (negative before it), d = metres to the RIGHT.
 * Curvature k: positive for a LEFT turn (psi increases with s).  Bank: rise per metre towards the right.
 */

import { MATADOR, MONSTERS, MONSTER_SPEC } from './shared/monsters.ts';

export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number]; // x y z w

// ------------------------------------------------------------------------------------------------ places and stages

export const PLACES = ['glen', 'jarvi', 'fjell', 'col', 'terra', 'noel', 'sakura', 'savanna', 'coast', 'lava', 'outback', 'island', 'soggy', 'moose', 'croc', 'turnip', 'globe', 'kettle', 'chateau', 'pass', 'ferry', 'gorge', 'dunes', 'salt', 'storm', 'medina', 'nose', 'strip'] as const;
export type PlaceId = (typeof PLACES)[number];
/** the first five: their cups together make the big one */
export const FIRST = ['glen', 'jarvi', 'fjell', 'col', 'terra'] as const;
/** still being built: the tools can drive there, the menus do not know them */
export const UNFINISHED: readonly PlaceId[] = [];
/** rallycross circuits: a list of their own. They have no cup, no dice and no part in the RWC */
export const CIRCUITS: readonly PlaceId[] = ['soggy', 'moose', 'croc', 'turnip', 'globe', 'kettle'];
/** the eight stages of Dust Run (src/shared/dust.ts), in the order in which they are driven: no cup, no dice, no part in the RWC */
export const DUST: readonly PlaceId[] = ['chateau', 'pass', 'ferry', 'gorge', 'dunes', 'salt', 'storm', 'medina'];
/** the mountain above the lake has its own clock on the Hill climb page, the drag strip a page of its own */
export const OPEN: readonly PlaceId[] = PLACES.filter(p => p !== 'nose' && p !== 'strip' && !UNFINISHED.includes(p) && !CIRCUITS.includes(p) && !DUST.includes(p));
/** where the dice can make a road of their own: everywhere but on the island, which has only its one lap */
export const RANDOM: readonly PlaceId[] = OPEN.filter(p => p !== 'island');

/** Light and weather. The graphics side has one definition per look; the generator only passes it through. */
export const LOOKS = [
  'glen_mist', 'glen_rain', 'glen_break',
  'jarvi_evening', 'jarvi_day',
  'fjell_dusk', 'fjell_night',
  'col_storm', 'col_clear',
  'terra_low', 'terra_noon',
  'noel_eve', 'noel_night',
  'sakura_morning', 'sakura_lantern',
  'savanna_gold', 'savanna_storm',
  'coast_sun', 'coast_gale',
  'lava_dusk', 'lava_ash',
  'outback_low', 'outback_dust',
  'island_day', 'island_gold',
  'soggy_day', 'moose_sun', 'croc_noon', 'turnip_spring', 'globe_night', 'kettle_dusk',
  'chateau_frost', 'pass_dusk', 'ferry_night', 'gorge_morning', 'dunes_low', 'salt_noon', 'storm_dust', 'medina_gold', 'nose_cloud', 'strip_dusk',
] as const;
export type LookId = (typeof LOOKS)[number];

export interface StageSpec {
  /** Free practice on the club's three circuits. Never a stage in the calendar. */
  practice?: true;
  /** A short motorcycle hill climb. The finish is the lip, and the score is height. */
  hill?: 'sand' | 'grass' | 'rock' | 'cheese';
  /** A fixed road driven from its finish, with a record of its own */
  back?: true;
  /** 'glen-1', 'glen-1-back', or 'random-<place>-<seed>' */
  id: string;
  name: string;
  place: PlaceId;
  look: LookId;
  /** 32-bit unsigned */
  seed: number;
  /** wanted metres from start line to finish line */
  length: number;
  /** 0 = wide and flowing, 1 = narrow, twisty and bumpy */
  difficulty: number;
  /** how high the biggest ramp is; 1.12 is the usual one */
  leap?: number;
  /** No road, stages or medals. The place and look still say what the sand and sunlight are made of. */
  arena?: 'drive' | 'points' | 'survive';
}

/** What a tyre (or a boot) is touching. */
export const Surface = {
  Gravel: 0, LooseGravel: 1, Mud: 2, Dirt: 3, Sand: 4, Tarmac: 5, WetTarmac: 6, Snow: 7, DeepSnow: 8, Ice: 9,
  Grass: 10, Forest: 11, Rock: 12, Water: 13, Wood: 14,
  /** a lake: the car goes under, slowly */ DeepWater: 15,
  /** open desert: sand that the wind has packed, and sand in which a car ploughs */ FirmSand: 16, SoftSand: 17,
} as const;
export type SurfaceId = (typeof Surface)[keyof typeof Surface];
export const SURFACE_COUNT = 18;

/** The road, sampled every metre. Sample i is at s = s0 + i. All arrays have `count` entries. */
export interface RoadData {
  count: number;
  /** s of the first sample: negative, because the road begins well before the start line */
  s0: number;
  /** metres from start line (s = 0) to finish line */
  length: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  /** heading, unwrapped (continuous) */
  psi: Float32Array;
  /** curvature, 1/m, positive = left */
  k: Float32Array;
  /** dy/ds */
  grade: Float32Array;
  /** rise per metre to the right */
  bank: Float32Array;
  /** half the drivable width, left and right of the centre line */
  halfL: Float32Array;
  halfR: Float32Array;
  /** Surface id of the running surface */
  surface: Uint8Array;
  /** open country: the road is only a faint track, and so many metres to the left and to the right of its middle everybody may go where they like. Without it a road ends at its edges */
  wide?: [left: Float32Array, right: Float32Array];
  /** a circuit: so many metres are one lap, and the road lies there as often as it is driven, one lap after the other in the same place */
  lap?: number;
}

/**
 * Terrain is a sparse pyramid of square tiles. Level 0 has 0.25 m cells and exists only close to the road; each further
 * level has cells four times larger and reaches further: 0.25, 1, 4, 16, 64 m. A tile is 64 cells wide (16, 64, 256, 1024, 4096 m).
 * Tile (ix, iz) of a level covers world x in [ix*span, (ix+1)*span) and z likewise.
 *
 * Every tile stores TILE_N x TILE_N samples: the 65 grid points it needs plus one extra on each side.
 * Sample (i, j), i along x and j along z, both 0..66, is at world x = (ix*64 + i - 1)*cell, z = (iz*64 + j - 1)*cell,
 * array index tile*TILE_N*TILE_N + j*TILE_N + i.
 *
 * Wherever a tile exists, its parent tile (the coarser one covering the same ground) must exist too.
 */
export const TILE_CELLS = 64;
export const TILE_N = 67;
export const LEVEL_CELL = [0.25, 1, 4, 16, 64] as const;

export interface TerrainLevel {
  level: number;
  cell: number;
  count: number;
  ix: Int32Array;
  iz: Int32Array;
  /** height in metres */
  height: Float32Array;
  /**
   * The height the next coarser level gives at the same point, following that level's triangles (each cell is split by the
   * diagonal from its (0,0) corner to its (1,1) corner). Used to blend levels without cracks. Along any tile edge that has no
   * neighbour at the same level, `height` must equal `coarse`. For the coarsest level, coarse = height.
   */
  coarse: Float32Array;
  /** signed metres to the right of the road centre line, clamped to +-100 (100 = far away) */
  d: Float32Array;
  /** s of the nearest road point (any value when |d| = 100) */
  s: Float32Array;
  /**
   * four bytes per sample, 0..255:
   *  R wetness: 0 dry .. 255 standing water (puddles on the road, bogs, lake shore)
   *  G canopy: how much forest stands over this point (0 open .. 255 deep forest)
   *  B rock: how rocky the ground is (cut banks, outcrops, scree)
   *  A growth: how much low plant cover grows here (0 bare .. 255 thick); always 0 on the road
   */
  mask: Uint8Array;
}

export interface TerrainData {
  levels: TerrainLevel[];
  /** lowest and highest height anywhere */
  minY: number;
  maxY: number;
  /** still water: lakes and tarns, flat polygons are found by the renderer from height < y inside the circle */
  lakes: { x: number; z: number; radius: number; y: number }[];
  /** the square, in world metres, that the medium levels cover */
  bounds: { x0: number; z0: number; x1: number; z1: number };
}

/** Large plants and rocks. `kind` is the file name from assets/plants/plants.json or assets/rocks/rocks.json. */
export interface ScatterGroup {
  kind: string;
  count: number;
  /** eight numbers each: x, y, z, yaw, scale, leanX, leanZ, random 0..1. lean = small tilt in radians about x and z */
  data: Float32Array;
}

export interface PropPlacement {
  /**
   * 'start', 'finish', 'split' (flying board), 'arrow_L', 'arrow_R' (corner boards), 'tape' (run of tape between posts), 'crowd', 'marshal', 'photographer',
   * 'wall' (dry-stone), 'parapet', 'barrier' (steel), 'fence', 'gate', 'bale', 'timber', 'barn', 'cabin', 'bridge', 'parked', 'tent', 'flags', 'snowpole', 'sign'
   */
  type: string;
  x: number; y: number; z: number;
  yaw: number;
  /** road position it belongs to */
  s: number; d: number;
  /** for runs (tape, wall, parapet, barrier, fence, crowd): the line it follows, x y z triples */
  path?: number[];
  /** for rivers of lava: half width and heat (0..1) at every point of the path */ wide?: number[];
  /** crowd size, random seed, height ... */
  n?: number;
  /** crowd: the height they stand at, when it is not the ground: a row of a grandstand */ floor?: number;
  /** walls that hold a hillside: how tall at every point of the path, where `n` is what stops a car */ tall?: number[];
  seed?: number;
}

export const Hit = { Tree: 0, Rock: 1, Wall: 2, Barrier: 3, Post: 4, Bush: 5, Bale: 6, Building: 7, SnowBank: 8, /** one bay of a wooden fence */ Fence: 9, /** a snow pole */ Pole: 10, /** a light barrier of plastic, red or white: it gives way and takes some speed with it */ Block: 11, /** a rounded bank of packed earth */ Kerb: 12,
  /** Put out in the ring. A wheel can drive over the tin. */ Domino: 13, Loo: 14, China: 15, Tin: 16, House: 17, Garden: 18 } as const;
export type RingHit = typeof Hit.Domino | typeof Hit.Loo | typeof Hit.China | typeof Hit.Tin | typeof Hit.House | typeof Hit.Garden;
export type HitKind = Exclude<(typeof Hit)[keyof typeof Hit], RingHit>;

/** Things the car can touch. People are never in here: they always get out of the way. */
export interface ColliderData {
  /** five numbers each: x, z, radius, top height (world y), Hit kind */
  circles: Float32Array;
  /** seven numbers each: x0, z0, x1, z1, half thickness, top height (world y), Hit kind */
  segments: Float32Array;
}

export type NoteMod =
  | 'long' | 'short' | 'tightens' | 'opens' | 'dontcut' | 'cut' | 'overcrest' | 'intodip' | 'late' | 'narrows' | 'maybe';

export interface PaceNote {
  /** road position where the feature begins */
  s: number;
  /** road position of its middle or apex */
  apex: number;
  /** in open country, where the next one may be a mile away: the metre from which on its sign is shown. Without it: as soon as the one before is past */
  from?: number;
  kind: 'corner' | 'crest' | 'jump' | 'dip' | 'straight' | 'bridge' | 'water' | 'caution' | 'finish' | /** open country: the track divides, and `dir` says on which side the rough way goes */ 'fork';
  dir?: 'L' | 'R';
  /** 1 = very slow ... 6 = nearly flat out; 0 = hairpin */
  grade?: number;
  mods: NoteMod[];
  /** metres from the end of this feature to the start of the next, rounded the way a co-driver would */
  gap: number;
  /** joined to the next one without a straight: "into" */
  into: boolean;
  /** what the co-driver says, for example "Left four tightens, fifty" */
  text: string;
  /** voice clip ids in order, for example ['left4', 'tightens', '50'] */
  voice: string[];
}

export interface StageData {
  /** Keep the original view for the herds, whose grazing places are chosen by sight */
  grazing?: { road: RoadData; props: PropPlacement[] };
  spec: StageSpec;
  road: RoadData;
  /** a circuit: its road once, for whoever draws it; and the road of somebody who takes the longer way in every lap, metre for metre beside the other (there a metre is a little more than a metre). In open country `joker` alone: the other way of a fork, which nobody has to take */
  once?: RoadData; joker?: RoadData; /** metres of the longest race there, when this is a shorter one */ whole?: number;
  /** the longer way of this circuit crosses the road on the level: metres along the lap to that place, for whoever is on the road and for whoever is on the longer way, and where it is */ crossing?: { road: number; lane: number; x: number; z: number };
  /** a circuit: what shuts the longer way at both ends when nobody may take it, kept apart from everything else: tape, barriers that give way, boards crossed out; between which metres of the lap it runs, and on which side (1 right, -1 left, 0 both). In a heat (`heatOf` in src/stage/circuit.ts) this stands and `joker` is gone; otherwise nobody sees it */
  shut?: { props: PropPlacement[]; /** as in ColliderData */ segments: Float32Array; from: number; to: number; side: 1 | -1 | 0 };
  terrain: TerrainData;
  scatter: ScatterGroup[];
  props: PropPlacement[];
  colliders: ColliderData;
  notes: PaceNote[];
  /** s of the split timing points, not including the finish */
  splits: number[];
  /** seconds; filled in by whoever ran the reference driver (0 = not known yet) */
  medals: { gold: number; silver: number; bronze: number };
  /** good places for trackside television cameras */
  cameras: { x: number; y: number; z: number; s: number; kind: 'low' | 'tripod' | 'high' | 'heli' }[];
}

// ------------------------------------------------------------------------------------------------ ground queries

export interface GroundHit {
  y: number;
  /** unit normal */
  nx: number; ny: number; nz: number;
  surface: SurfaceId;
  /** 0..1: standing water or wet */
  wet: number;
  /** road coordinates (d = 100 when far from the road) */
  s: number; d: number;
}

/** Fast height queries on a StageData. `out` is filled and returned so nothing is allocated. */
export interface Ground {
  height(x: number, z: number): number;
  sample(x: number, z: number, out: GroundHit): GroundHit;
  /** only by the sea: is there nothing under this place but the water, so that a car that came over the edge is on its way down? */
  over?(x: number, z: number): boolean;
}

// ------------------------------------------------------------------------------------------------ driving

export interface Controls {
  /** Big tyres. Missing means the switch is off. Zero for automatic, −1 left to +1 right on the other stick. */ rear?: number;
  /** -1 full left .. +1 full right */
  steer: number;
  throttle: number;
  brake: number;
  handbrake: number;
  /** true only on the step the button goes down */
  shiftUp: boolean;
  shiftDown: boolean;
  /** the button for whatever moves in the wind is held down (src/sim/aero.ts); without it: it is not. Something from the shed does its trick with it, and there the horn's button counts as well */ aero?: boolean;
}

/**
 * The kinds of driving help, most of them things that real cars have: wheels that do not lock; wheels that do not spin; the tail is held;
 * the front wheels turn into a slide; the car turns as much as the driver asks; it slows for bends; it steers along the road; it stays level in the air.
 */
export const AIDS = ['brakes', 'spin', 'slides', 'counter', 'turning', 'bends', 'lane', 'jumps'] as const;
export type AidId = (typeof AIDS)[number];
/** none, light, medium, strong, as much as there is */
export type AidStep = 0 | 1 | 2 | 3 | 4;
export type Aids = Record<AidId, AidStep>;
/** all of them at once, or 'custom': each by itself */
export const HELP_LEVELS = ['off', 'light', 'medium', 'strong', 'extra', 'full', 'custom'] as const;
export type HelpLevel = (typeof HELP_LEVELS)[number];

export interface WheelState {
  /** road-wheel steering angle, radians, positive = left */
  steer: number;
  /** accumulated rotation, radians, increasing when rolling forwards */
  spin: number;
  /** radians per second */
  spinRate: number;
  /** metres of suspension compression relative to standing still on flat ground; positive = compressed */
  travel: number;
  contact: boolean;
  surface: SurfaceId;
  wet: number;
  /** newtons */
  load: number;
  /** (wheel surface speed - ground speed) in m/s, positive = spinning up */
  slipLong: number;
  /** sideways sliding speed of the contact patch, m/s, positive = sliding to the car's right */
  slipLat: number;
  /** contact point, world */
  px: number; py: number; pz: number;
}

export interface VehicleState {
  /** world position of the car's origin: middle of the wheelbase, at ground level when standing still */
  pos: Vec3;
  /** car frame to world: forward is -Z, right is +X, up is +Y */
  quat: Quat;
  vel: Vec3;
  /** world space, rad/s */
  angVel: Vec3;
  /** order: front left, front right, rear left, rear right */
  wheels: [WheelState, WheelState, WheelState, WheelState];
  /** m/s along the car's nose */
  speed: number;
  /** on a circuit: it is on the longer way round (`s` and `d` are of that road then) */ joker?: boolean;
  rpm: number;
  /** what the engine is really being asked for, after traction control and gear changes, 0..1 */
  throttle: number;
  brake: number;
  handbrake: number;
  /** 0..1 */
  boost: number;
  /** an electric car: what its motors do, 1 all the push they have .. -1 all they can put back into the battery. `rpm` is how fast they turn */
  power?: number;
  limiter: boolean;
  /** a blade or a wing on the tail that moves: it is up (src/sim/aero.ts). A ghost does not say, and then the picture goes by the speed (src/gfx/popup.ts) */
  blade?: boolean;
  /** what its fans are set to: 1, .9, .8, .7, or 0 for off. A car without such a button: undefined */ fan?: number;
  /** Something from the shed: how far its one trick is ready again, 0..1, and three numbers of its own (src/sim/shed/ says what they are: which way a gun points, how far a rider has fallen). They travel with the replay and to the other player, and are blended in a straight line between two moments: so no angle that jumps from one side to the other */
  shed?: [ready: number, a: number, b: number, c: number];
  /** -1 reverse, 0 neutral, 1..6 */
  gear: number;
  shifting: boolean;
  /** seconds since all four wheels last left the ground together; 0 when any wheel is down */
  airTime: number;
  upsideDown: boolean;
  /** steering wheel angle for the cockpit, radians, positive = left */
  handwheel: number;
  /** nearest road point */
  s: number; d: number;
}

/** the tricks of the shed, by the word that physics, picture and sound know them by (src/sim/shed/) */
export const TRICKS = ['fire', 'bounce', 'tip', 'right', 'fall', 'mount', 'mop', 'twang', 'lean', 'tipped', 'wheelie', 'thump', 'bravo', 'pizza', 'delivered', 'push', 'page', 'fly', 'grunt', 'notch', 'sizzle', 'spin', 'whistle', 'toss', 'cap', 'wave', 'dinner', 'steam', 'parp', 'creak',
  'dash', 'fetch', 'hare', 'jack', 'rearup', 'crab'] as const;
export type Trick = (typeof TRICKS)[number];
export type SimEvent =
  | { type: 'impact'; kind: HitKind | -1; speed: number; pos: Vec3; normal: Vec3; /** it was another car: which of them, as in `meet` */ car?: number }
  | { type: 'pancake'; pop: boolean }
  | { type: 'cheer'; shout: 'ole' | 'ooh' | ''; flowers: number; roses: number }
  | { type: 'smash'; kind: RingHit; target: number; nth: number; rank?: number; speed: number; direct: boolean; pos: Vec3 }
  | { type: 'land'; speed: number }
  | { type: 'splash'; size: number; pos: Vec3 }
  | { type: 'shift'; from: number; to: number }
  | { type: 'backfire' }
  /** a Scandinavian flick, and the tail has come round */ | { type: 'flick' }
  /** something from the shed did what only it can do; `size` 0..1 says how much of it */ | { type: 'trick'; what: Trick; size: number; pos: Vec3 }
  | { type: 'scrape'; speed: number; pos: Vec3; surface: SurfaceId };

export interface FlickReading {
  serial: number; speed: number; angle: number;
  reason: null | 'weak' | 'slow' | 'power' | 'air' | 'long' | 'gap' | 'swing' | 'early' | 'short' | 'angle' | 'count';
}

export interface Vehicle {
  /** Live instruments only. Off the driving state, so no part of a ghost or a replay needs to change. */
  readonly gauges?: { flick?: FlickReading; kw: number; abs: boolean; tc: boolean; stability: boolean };
  readonly state: VehicleState;
  /** put the car on the road at s, standing still and facing along it. `again`: a new run, with everything beside the road standing again (the default); false = what was knocked down stays down. `fast`: already rolling at so many m/s */
  place(s: number, d?: number, again?: boolean, fast?: number, heading?: number): void;
  /** null, as at the beginning: what the computer drives with. The medal times come from there */
  setAids(aids: Aids | null): void;
  /** on a circuit: the help with steering and braking goes the longer way at the next fork */
  turnOff(on: boolean): void;
  setAutoGears(on: boolean): void;
  /** held on the start line: engine can rev but the car does not move */
  setHeld(on: boolean): void;
  /** another player's car, as it is at this moment: a thing one can bump into (it moves on by itself until the next call). null: nobody there.
   *  `lag`: its speed is that of so many seconds ago */
  meet(other: VehicleState | null, id?: CarId, lag?: number, /** which of the others it is, when there are several */ seat?: number, /** kg, where it may weigh something else than others of its kind */ mass?: number, /** its shape, when it is none of our cars: metres from its middle to each end, and half its width */ shape?: { end: number; radius: number }): void;
  /** kg, as this one was built */ readonly mass: number;
  /** advance by dt seconds (any size up to 0.1; it uses fixed inner steps). Events are appended to `events`. */
  step(dt: number, controls: Controls, events: SimEvent[]): void;
}

// ------------------------------------------------------------------------------------------------ sound

export type CameraMode = 'chase' | 'far' | 'bonnet' | 'bumper' | 'cockpit' | 'replay' | 'menu';

export interface AudioFrame {
  cheese?: import('./shared/cheese.ts').CheeseFrame;
  hill?: StageSpec['hill'];
  car: VehicleState;
  camera: { pos: Vec3; forward: Vec3; up: Vec3; vel: Vec3; mode: CameraMode };
  place: PlaceId;
  /** 0..1 */
  rain: number;
  wind: number;
  forest: number;
  /** the foot comes off the pedal slowly, for the ear only: so far down it still is (behind the finish) */ easing?: number;
  /** nearest group of spectators, metres, and how excited they are 0..1 */
  crowdDistance: number;
  crowd: number;
  /** how loud the second sound of this place is at the camera, 0..1 */ heard?: number;
  /** the player leans on the horn */
  horn: boolean;
  paused: boolean;
  /** How fast the tape runs, and whether the player has just moved to a different place on it. */
  replaySpeed?: number;
  sought?: boolean;
  /** the other player's car */
  rival?: RivalFrame | null;
  /** and the rest of the field on a circuit */ others?: readonly RivalFrame[];
  /** something small on the car is being moved by a motor of its own (the spoiler, `Popup.way`): 1 up, -1 down, 0 or nothing when it rests */ servo?: number;
}

export type UiSound = 'move' | 'select' | 'back' | 'count' | 'go' | 'split' | 'medal' | 'finish' | 'penalty' | 'record' | 'shutter' | 'coin' | 'prize';

export interface Volumes { master: number; engine: number; effects: number; voice: number; music: number }

export interface GameAudio {
  /** must be called from a click or key press */
  unlock(): Promise<void>;
  /** every later one: a browser that was woken by a controller may have kept the sound back */
  wake(): void;
  /** load what one place needs, and the co-driver's calls for one stage (its spec's id); safe to call twice */
  prepare(place: PlaceId, stage?: string): Promise<void>;
  /** which car's engine is running, `real`: with "Real cars" on, which counts for all engines that are heard; cheap, may be called again at any time.
   *  `own`: a car of the career for grown-ups, whose engine is what its owner has made of it */
  setCar(car: CarId, real?: boolean, own?: OwnEngine | null, body?: string): void;
  setHorn(kind: HornKind): void;
  /** whose onesie grunts, moos or clucks on our own Piggyback */
  setMate(id: CoDriverId): void;
  update(dt: number, frame: AudioFrame): void;
  event(e: SimEvent): void;
  thud(t: Thud): void;
  /** co-driver: say these clips one after the other. `urgent` cuts off whatever is being said, also if there are no clips. */
  speak(clips: string[], urgent?: boolean, beat?: number): void;
  /** whose voice that is; may be called again at any time, also in the middle of a stage */
  setCoDriver(id: CoDriverId): void;
  /** a co-driver says who they are (options) */
  hello(id: CoDriverId): void;
  /** the menus: read these texts out, as far as they have been recorded; none: be quiet */
  read(texts: readonly string[]): void;
  ui(sound: UiSound): void;
  /** one short blast on the horn of the chosen car (garage) */
  honk(kind?: HornKind): void;
  /** garage: the engine of the car on show runs on the spot; every frame, `loud` 0..1, `servo` as in AudioFrame. null: it is off. Call that every frame too: it takes a moment to die away */
  rev(id: CarId | null, car?: VehicleState, loud?: number, servo?: number, own?: OwnEngine): void;
  /** ... and its starter turns, once */
  crank(): void;
  /** how hard it has banged in the exhaust since the last call, 0..1: our engine, or the other player's. Whoever draws the flames asks */
  bang(other?: boolean): number;
  music(track: MusicTrack): void;
  setVolumes(v: Volumes): void;
}

export type MusicTrack = 'menu' | 'garage' | 'shed' | 'privateer' | 'champs' | 'dust' | 'two' | 'results' | 'none';

// ------------------------------------------------------------------------------------------------ settings

export type Quality = 'low' | 'medium' | 'high' | 'ultra';

/** Cars of the normal game: two rally saloons, two golden supercars prepared for gravel, six rally legends that never existed, the old
 *  banger every career begins with, a farm tractor, two quick little hatchbacks pulled by their front wheels, a white van and an ice-cream van, a round coupé whose spoiler pops up, one that runs on electricity, three very fast ones with fans that suck them onto the road, and seven for rallycross: a tiny hatchback, an estate that loses its parcels, a buggy, a market truck, a round one with its engine at the back, a taxi and a monster truck. Ghosts remember a car by its place in this list, so new ones go to the end. */
const NORMAL = ['vesper', 'tarn', 'trophee', 'dorata', 'lama', 'dado', 'bock', 'fubuki', 'oni', 'baram', 'pip', 'bull', 'bogey', 'citizen', 'errand', 'dripper', 'teatime', 'twostep', 'midge', 'gale', 'peregrine', 'biscuit', 'flatpack', 'cricket', 'turnip', 'ladybird', 'cabbage', 'moonster'] as const;
/** Cars sold only in the adult career have no place on the prize table or in a ghost. */
export const DEALER_ONLY = [
  'rattlebag', 'givre', 'sbuffo', 'bousculade', 'highc', 'pietrisco',
  'curvy', 'passe', 'blur', 'chaperone', 'cattlegrid', 'shortcrust', 'tentpeg', 'luggage', 'boxroom', 'treeline',  'knucklebone', 'brolly', 'hedgefund', 'halfstep', 'soprabito', 'foldaway', 'dressrehearsal', 'snowbun', 'quickmarch', 'feedbag',
] as const;
/** Out of the shed behind the garage (src/shared/shed.ts): machines nobody asked for. They go on every road and round every circuit, and nothing they do counts: no time, no medal, no coin, no cup, no career */
const FIRST_SHED = ['runnerbean', 'royal', 'potato', 'fishtank', 'puddle', 'margherita', 'longweekend', 'fullenglish', 'boilwash', 'kettle', 'sidekick', 'piggyback', 'dafter', 'marketday', 'greatgrandad', 'centopiedi', 'soupkitchen', 'secondwind'] as const;
// Keep every old machine in its place in both complete lists, including the bikes and the desert trucks.
const MORE_SHED = ['soletrader', 'collie', 'buspass', ...MONSTERS] as const;
export const SHED = [...FIRST_SHED, ...MORE_SHED] as const;
export type ShedCar = (typeof SHED)[number];
/** Motorbikes that stand in the garage and are bought with coins like a car. They win what a car wins, on every road and every circuit. Neither career and neither championship has a class for them, so they are no CARS */
export const BIKES = ['billycan', 'conker', 'mousetrap', 'lighthouse', 'elbows', 'carryon', 'organetto', 'teaspoon', 'toaster', 'settee', 'tembo', 'tabby', 'carousel', 'candles', 'bog', 'six'] as const;
export type GarageBike = (typeof BIKES)[number];
/** Trucks for the desert (art/trucks/README.md). They come with their class or are bought once it is open (src/shared/prizes.ts), and are never lent; careers, medals, prices and ghosts, which go by CARS, know nothing of them. */
export const TRUCKS = ['daft', 'leek', 'grandad', 'millepiedi', 'kitchensink'] as const;
export type Truck = (typeof TRUCKS)[number];
export const isTruck = (id: string): id is Truck => (TRUCKS as readonly string[]).includes(id);
/** For the top fuel evening at the drag strip and for nothing else (docs/DRAG-RACE.md). They belong to the strip and stay there: no garage, no shop, no career and no other road knows them. */
export const DRAGSTERS = ['longstory', 'flipflop', 'shedload', 'earlyriser'] as const;
export type Dragster = (typeof DRAGSTERS)[number];
export const isDragster = (id: string): id is Dragster => (DRAGSTERS as readonly string[]).includes(id);
export const ALL_CARS = [...NORMAL, ...DEALER_ONLY, ...FIRST_SHED, ...BIKES, ...TRUCKS, ...MORE_SHED, ...DRAGSTERS] as const;
export type CarId = (typeof ALL_CARS)[number];
export const CARS: readonly CarId[] = NORMAL;
/** whatever can stand in the garage of the normal game and wears the player's colours. Prizes, prices and careers go by CARS; so do medals and ghosts, and there the MOTORBIKES of src/shared/shed.ts join in */
export const HOUSE_CARS: readonly CarId[] = [...NORMAL, ...BIKES, ...FIRST_SHED, ...TRUCKS, ...MORE_SHED];

/** the three colours of a painted car, as #rrggbb */
export interface Paint { primary: string; secondary: string; accent: string }
/** What is stuck on over the paint, in the order of the page they are chosen on. */
export const WRAPS = ['none', 'stripes', 'bands', 'flag', 'tartan', 'flames', 'stars', 'bananas', 'poo', 'dinos', 'shark', 'zebra', 'rainbow', 'football', 'eyes', 'gold', 'dust'] as const;
export type WrapId = (typeof WRAPS)[number];
export interface Livery extends Paint { /** the shell on a monster truck */ body?: string; /** the start number on the doors */ number: number; wrap: WrapId; /** a car like any other: no number, no sponsors, no stickers */ plain?: boolean }

export const TYRES = ['gravel', 'road', 'snow'] as const;
export type TyreId = (typeof TYRES)[number];
/** What is bolted on, chosen by picture in the garage. */
export interface Fit {
  /** 'team': the team fits what suits the stage */
  tyres: TyreId | 'team';
  /** -1 soft, 0 as it left the works, 1 stiff */ springs: -1 | 0 | 1;
  /** -1 short: quick away. 1 long: faster flat out */ gears: -1 | 0 | 1;
  /** 0 as it left the works; the stronger ones come from the shop */ engine: 0 | 1 | 2 | 3;
}
/** gold, silver and bronze to paint a car with: these three colours shine like the metal itself */
export const METAL_PAINT = ['#d9a13b', '#cdd1d5', '#b9713c'] as const;
/** which metal a colour is; -1: none */
export const metalOf = (colour: string): number => (METAL_PAINT as readonly string[]).indexOf(colour);
/** what sounds when somebody leans on the horn: the car's own, or one from the shop */
/** Who can call the corners, in the order of the options; what there is to know about them is in src/shared/codrivers.ts. */
export const CO_DRIVERS = ['rory', 'declan', 'veikko', 'gran', 'arthur', 'dai', 'fabian', 'ravi', 'gravel', 'monty', 'hamish', 'isla', 'penny', 'nigel'] as const;
export type CoDriverId = (typeof CO_DRIVERS)[number];

export const HORN_KINDS = ['own', 'duck', 'cow', 'train', 'bells', 'whoopee'] as const;
export type HornKind = (typeof HORN_KINDS)[number];
/** one car the way its owner likes it */
export interface OwnCar { /** the shell on a monster truck, or what the Daft of the career has become */ body?: string; paint: Paint; /** the last body colour that was no metal: what is under the gold */ plain: string; /** the stickers on it */ wrap: WrapId; fit: Fit }

export interface CarSpec {
  maker: string; name: string; /** one line for the garage */ line: string;
  /** metres: distance between the axles, between the middles of the tyres of one axle, and the tyre's outer radius. Wheel centres are at
   *  x = +-track / 2, z = -+wheelbase / 2, y = radius when standing still */
  wheelbase: number; track: number; radius: number; /** half the width of the tyre */ tyre: number;
  /** a tractor: radius of the tyres at the back and half their width. They have bars like garden steps; smooth ones for the road and chains for the snow are made in src/gfx/farmtyres.ts */ rear?: [radius: number, tyre: number];
  /** width, height, length of the body */ size: Vec3; /** metres above the ground: something sits on the roof, and this is how high it reaches */ top?: number;
  /** the driver's eyes, car space */ eye: Vec3; /** how far below the horizon the driver looks, metres at 20 m (1.15 when not given) */ gaze?: number;
  /** a van: where the camera on the bonnet stands, metres up and metres ahead of the middle. For all others it follows from their size */ lid?: [up: number, ahead: number];
  /** as tall as a house: where the cameras behind it stand, metres behind its middle and above the ground. The one further off stands a third further. For all others both follow from their size */ behind?: [back: number, up: number];
  /** where the tail pipes end, car space: flames and steam come out here */ pipes: Vec3[]; /** they point at the sky */ up?: true; /** and black smoke comes out of them until the turbochargers have woken up */ soot?: true;
  /** so tall and so strong that one has to be told how fast it goes: the camera falls back and shakes, the controller hums, dust and stones fly further, and its horn goes before it. 1 is the Daft */ brawn?: number;
  /** how high the headlamps stand, when that is much above the usual 0.68 m */ lamps?: number;
  /** where a rope is tied on, car space: something bounces along behind (src/gfx/tow.ts), and the cameras stand back to see it */ hook?: Vec3;
  /** 'colours': painted in the player's three colours. 'metals': real gold, silver and bronze (Settings.metal says which leads). 'gold': always gold */
  paint: 'colours' | 'metals' | 'gold';
  /** rpm where the limiter cuts in: the end of the red sector */ limit: number; /** and with "Real cars" on, when that is another (`limitOf`) */ real?: number;
  /** no engine, no gears, no pipes: motors that also charge the battery. The picture shows a power bar and "D" */ electric?: true;
  /** doors that swing up (hinges in the model's car.json); shown off in the garage */ doors?: true;
  /** a blade on the tail that comes up with speed or with a button (src/gfx/popup.ts; how far stands in the model's car.json) */ pops?: true;
  /** the colours it left the works in */ works: Paint;
  /** fans under it, or a floor that sucks: far quicker than all the others. In the normal game such a car is won, never bought and never lent (the career for grown-ups sells it), is nobody's measure for a medal, and does not go into the careers */ fan?: true;
  /** it gets a black spot on its paint for every final that is won in it (src/gfx/dots.ts) */ dots?: true;
  /** made for rallycross: it races on the circuits, and on the roads of the rallies only for whoever has finished the RWC (mayRace in src/shared/rwc.ts) */ cross?: true;
  /** nobody fits in beside the driver: whoever calls the corners sits in the service tent and talks by radio (src/audio/radio.ts) */ radio?: true;
  /** out of the shed: only for fun (src/shared/shed.ts) */ shed?: true;
  /** a motorbike from the garage: BIKES. The rider balances it (src/sim/shed/bikes.ts), and its horn is only a horn */ bike?: true;
  /** still being built: the game can load it, players do not see it */ soon?: true;
  /** until its own model is there it borrows the body of this one */ like?: CarId;
}
export const CAR_SPEC: Record<CarId, CarSpec> = {
  vesper: { maker: 'Corran', name: 'Vesper', line: 'Balanced, honest and quick everywhere.', wheelbase: 2.55, track: 1.53, radius: 0.325, tyre: 0.1, size: [1.77, 1.39, 4.35], eye: [0.355, 1.12, 0.205], pipes: [[0.49, 0.22, 2.22]], paint: 'colours', limit: 7600, real: 7000, works: { primary: '#eae6d7', secondary: '#153c45', accent: '#e64e32' } },
  tarn: { maker: 'Corran', name: 'Tarn', line: 'The works car. Wide arches, big wing, loud lamps.', wheelbase: 2.55, track: 1.53, radius: 0.325, tyre: 0.1, size: [1.77, 1.39, 4.35], eye: [0.36, 1.12, 0.205], pipes: [[-0.45, 0.27, 2.03]], paint: 'colours', limit: 7600, real: 7000, works: { primary: '#eae6d7', secondary: '#153c45', accent: '#e64e32' } },
  rattlebag: { maker: 'Corran', name: 'Rattlebag', line: 'The engine is where the shopping went. Best do the shopping first.', wheelbase: 2.391, track: 1.5125, radius: 0.307, tyre: 0.118, size: [1.836, 1.35, 3.637], top: 1.46, eye: [0.335, 1.048, 0.13], pipes: [[-0.362, 0.213, 1.791]], paint: 'colours', limit: 9000, works: { primary: '#f7f2de', secondary: '#136376', accent: '#f3502c' } },
  trophee: { maker: 'Aurelle', name: 'Trophée', line: 'Gold, silver and bronze, all at once.', wheelbase: 2.7, track: 1.69, radius: 0.345, tyre: 0.135, size: [2.03, 1.31, 4.58], eye: [0.355, 0.985, 0.0], pipes: [[-0.118, 0.465, 2.255], [-0.039, 0.465, 2.255], [0.039, 0.465, 2.255], [0.118, 0.465, 2.255]], paint: 'metals', limit: 6900, real: 6600, works: { primary: '#c9983a', secondary: '#c9ccd0', accent: '#a8683a' } },
  givre: { maker: 'Aurelle', name: 'Givre', line: 'Little blue car. The heavy end is the one you cannot see.', wheelbase: 2.1, track: 1.285, radius: 0.276, tyre: 0.0875, size: [1.52, 1.13, 3.85], eye: [0.335, 0.866, 0.108], pipes: [[-0.282, 0.191, 1.997]], paint: 'colours', limit: 7900, works: { primary: '#146bc8', secondary: '#f7f5e4', accent: '#f1b41d' } },
  bousculade: { maker: 'Aurelle', name: 'Bousculade', line: 'Wait for the whistle. That is the end of the wait.', wheelbase: 2.43, track: 1.41, radius: 0.298, tyre: 0.115, size: [1.75, 1.32, 3.66], eye: [0.335, 1.019, 0.13], pipes: [[-0.451, 0.222, 1.87]], paint: 'colours', limit: 7600, works: { primary: '#ff572f', secondary: '#f1da55', accent: '#222640' } },
  dorata: { maker: 'Saetta', name: 'Dorata', line: 'A golden wedge that was never meant for gravel. It loves it.', wheelbase: 2.62, track: 1.67, radius: 0.345, tyre: 0.135, size: [1.98, 1.22, 4.55], eye: [0.36, 0.918, -0.045], gaze: 2.1, pipes: [[-0.128, 0.545, 2.28], [0.128, 0.545, 2.28]], paint: 'gold', limit: 8700, real: 8500, doors: true, works: { primary: '#c9983a', secondary: '#1b1b1d', accent: '#c9983a' } },
  pietrisco: { maker: 'Saetta', name: 'Pietrisco', line: 'All the way up the drive without scraping once.', wheelbase: 2.629, track: 1.676, radius: 0.343, tyre: 0.134, size: [1.956, 1.248, 4.525], top: 1.442, eye: [0.335, 0.974, 0.016], pipes: [[-0.371, 0.507, 2.296]], paint: 'colours', limit: 8900, works: { primary: '#94ba6a', secondary: '#192534', accent: '#ff7849' } },
  soprabito: { maker: 'Saetta', name: 'Soprabito', line: 'Twelve cylinders. The fuel gauge gets through a lot of work.', wheelbase: 3, track: 1.615, radius: 0.422, tyre: 0.173, size: [2, 1.85, 4.9], eye: [0.335, 1.467, 0.178], pipes: [[-0.628, 0.313, 2.541]], paint: 'colours', limit: 7600, works: { primary: '#282536', secondary: '#e2ae64', accent: '#faf0da' } },
  lama: { maker: 'Brenta', name: 'Lama', line: 'Tiny, loud and wide awake. Only the back wheels push.', wheelbase: 2.18, track: 1.46, radius: 0.31, tyre: 0.105, size: [1.78, 1.15, 3.72], eye: [0.32, 0.9, 0.02], pipes: [[-0.072, 0.404, 1.855], [0.072, 0.404, 1.855]], paint: 'colours', limit: 8800, real: 8500, works: { primary: '#ece9df', secondary: '#1d6b43', accent: '#d8352b' } },
  sbuffo: { maker: 'Brenta', name: 'Sbuffo', line: 'The whine comes with the engine. There is a belt for it.', wheelbase: 2.445, track: 1.499, radius: 0.309, tyre: 0.129, size: [1.85, 1.245, 3.915], eye: [0.335, 0.972, -0.014], pipes: [[-0.288, 0.214, 2.109]], paint: 'colours', limit: 8400, works: { primary: '#e03428', secondary: '#fff3d9', accent: '#162f37' } },
  dado: { maker: 'Brenta', name: 'Dado', line: 'A family car that went to the gym. It can do everything.', wheelbase: 2.48, track: 1.51, radius: 0.315, tyre: 0.1, size: [1.77, 1.41, 3.9], eye: [0.35, 1.13, 0.18], pipes: [[-0.4, 0.222, 1.93]], paint: 'colours', limit: 7400, real: 7000, works: { primary: '#ece9df', secondary: '#1c2f66', accent: '#d8352b' } },
  bock: { maker: 'Hollbach', name: 'Bock', line: 'Short, winged and far too strong. Hold on tight.', wheelbase: 2.22, track: 1.57, radius: 0.325, tyre: 0.115, size: [1.86, 1.37, 4.24], eye: [0.36, 1.1, 0.28], pipes: [[0.5, 0.243, 2.03]], paint: 'colours', limit: 8200, works: { primary: '#ece9df', secondary: '#f2b51d', accent: '#23242a' } },
  luggage: { maker: 'Hollbach', name: 'Luggage Tag', line: 'Five cylinders, four driven wheels and room for a piano stool.', wheelbase: 2.597, track: 1.461, radius: 0.319, tyre: 0.1225, size: [1.695, 1.386, 4.51], eye: [0.335, 1.058, 0.13], pipes: [[-0.504, 0.166, 2.215]], paint: 'colours', limit: 7600, works: { primary: '#164eaf', secondary: '#efede0', accent: '#75ced8' } },
  fubuki: { maker: 'Kitami', name: 'Fubuki', line: 'Blue like the evening, gold wheels, a deep rumble.', wheelbase: 2.52, track: 1.54, radius: 0.325, tyre: 0.105, size: [1.77, 1.4, 4.34], eye: [0.36, 1.1, 0.2], pipes: [[0.47, 0.222, 2.24]], paint: 'colours', limit: 7800, real: 7400, works: { primary: '#0b2c8c', secondary: '#ffc814', accent: '#f4f6fa' } },
  treeline: { maker: 'Kitami', name: 'Treeline', line: 'The estate car for the bits of the estate without a road.', wheelbase: 2.525, track: 1.475, radius: 0.337, tyre: 0.103, size: [1.735, 1.58, 4.46], eye: [0.335, 1.235, 0.13], pipes: [[-0.522, 0.239, 2.247]], paint: 'colours', limit: 7200, works: { primary: '#143a48', secondary: '#edebe0', accent: '#f8a318' } },
  oni: { maker: 'Tanigawa', name: 'Oni', line: 'An angry face and a big wing. It bangs like fireworks.', wheelbase: 2.51, track: 1.53, radius: 0.325, tyre: 0.105, size: [1.77, 1.42, 4.35], eye: [0.36, 1.12, 0.2], pipes: [[0.5, 0.272, 2.236]], paint: 'colours', limit: 7600, works: { primary: '#d32a26', secondary: '#f1efe6', accent: '#23242a' } },
  foldaway: { maker: 'Tanigawa', name: 'Foldaway', line: 'Everything slopes. Even the glove box.', wheelbase: 2.435, track: 1.463, radius: 0.309, tyre: 0.1125, size: [1.745, 1.315, 4.43], eye: [0.335, 0.997, 0.13], pipes: [[-0.474, 0.164, 2.187]], paint: 'colours', limit: 6750, works: { primary: '#4a354d', secondary: '#eebd50', accent: '#f47741' } },
  tentpeg: { maker: 'Tanigawa', name: 'Tent Peg', line: 'Crosses the desert. Comes back for the tent.', wheelbase: 2.42, track: 1.59, radius: 0.375, tyre: 0.1325, size: [1.875, 1.915, 4.075], eye: [0.335, 1.489, 0.13], pipes: [[0.605, 0.236, 1.888]], paint: 'colours', limit: 7500, works: { primary: '#e9ddbc', secondary: '#ba3b24', accent: '#1b252d' } },
  baram: { maker: 'Sorak', name: 'Baram', line: 'The newest of them all: big wings and an electric push.', wheelbase: 2.63, track: 1.62, radius: 0.325, tyre: 0.115, size: [1.87, 1.41, 4.07], eye: [0.36, 1.1, 0.12], pipes: [[0.3, 0.322, 2.03]], paint: 'colours', limit: 8500, works: { primary: '#9ccbe6', secondary: '#17203a', accent: '#f04e23' } },
  dressrehearsal: { maker: 'Sorak', name: 'Dress Rehearsal', line: 'Eight gears. You may have them switched off.', wheelbase: 3, track: 1.6695, radius: .37, tyre: .1375, size: [1.94, 1.585, 4.715], eye: [.335, 1.214, .13], pipes: [], electric: true, paint: 'colours', limit: 21000, works: { primary: '#bccaf6', secondary: '#273150', accent: '#ff4d24' } },
  feedbag: { maker: 'Sorak', name: 'Feedbag', line: 'Four gears. The fourth is for the way home.', wheelbase: 2.34, track: 1.293, radius: 0.283, tyre: 0.0825, size: [1.566, 1.355, 4.029], eye: [0.335, 1.042, 0.13], pipes: [[0.448, 0.161, 2.004]], paint: 'colours', limit: 6900, works: { primary: '#c24226', secondary: '#f3e6bf', accent: '#20434e' } },
  pip: { maker: 'Wade', name: 'Pip', line: 'Old, small and brave. One of its doors comes from another car.', wheelbase: 2.25, track: 1.31, radius: 0.285, tyre: 0.08, size: [1.56, 1.38, 3.5], eye: [0.33, 1.11, 0.16], pipes: [[-0.42, 0.24, 1.72]], paint: 'colours', limit: 6400, works: { primary: '#c9b27c', secondary: '#3d6f9e', accent: '#7d4a3a' } },
  bull: { maker: 'Lambkin', name: 'The Bull', line: 'A farm tractor with a V8. The horse comes along for the ride.', wheelbase: 2.1, track: 1.5, radius: 0.42, tyre: 0.085, rear: [0.68, 0.19], size: [1.92, 2.1, 3.38], eye: [0, 1.72, 0.62], gaze: 1.5, pipes: [[-0.31, 1.98, -0.42], [0.31, 1.98, -0.42]], up: true, hook: [0, 0.46, 1.8], paint: 'colours', limit: 5800, works: { primary: '#1d1b1e', secondary: '#b8321f', accent: '#f0a21e' } },
  cattlegrid: { maker: 'Lambkin', name: 'Cattle Grid', line: 'Two cylinders. One for each side of the hill.', wheelbase: 2.3, track: 1.405, radius: 0.299, tyre: 0.0875, size: [1.672, 1.605, 3.686], eye: [0.335, 1.227, 0.13], pipes: [[-0.414, 0.19, 1.737]], paint: 'colours', limit: 6750, works: { primary: '#fac644', secondary: '#253a33', accent: '#ecf2d5' } },
  bogey: { maker: 'Folk', name: 'Bogey', line: 'Green, square and cheeky. The front wheels do all the work.', wheelbase: 2.47, track: 1.42, radius: 0.3, tyre: 0.0925, size: [1.69, 1.4, 3.98], eye: [0.345, 1.12, 0.17], pipes: [[-0.46, 0.24, 1.98]], paint: 'colours', limit: 7400, real: 7200, works: { primary: '#2c7a3f', secondary: '#1f2123', accent: '#d8352b' } },
  citizen: { maker: 'Honcho', name: 'Citizen', line: 'Light as a feather, and it sings all the way to the top.', wheelbase: 2.62, track: 1.47, radius: 0.31, tyre: 0.0975, size: [1.72, 1.37, 4.18], eye: [0.355, 1.09, 0.19], pipes: [[0.47, 0.24, 2.09]], paint: 'colours', limit: 8600, works: { primary: '#f1efe6', secondary: '#c3221f', accent: '#23242a' } },
  highc: { maker: 'Honcho', name: 'High C', line: 'The second half of the rev counter is the useful half.', wheelbase: 2.4, track: 1.49, radius: 0.311, tyre: 0.1125, size: [1.75, 1.285, 4.135], eye: [0.335, 0.993, 0.352], pipes: [[-0.586, 0.35, 2.076]], paint: 'colours', limit: 9000, works: { primary: '#f6ca25', secondary: '#202541', accent: '#fff6dc' } },
  curvy: { maker: 'Honcho', name: 'Curvy', line: 'The table in the boot is for when the road runs out.', wheelbase: 2.622, track: 1.5335, radius: 0.343, tyre: 0.1025, size: [1.75, 1.675, 4.52], eye: [0.335, 1.331, 0.13], pipes: [[0.484, 0.28, 2.088]], paint: 'colours', limit: 7500, works: { primary: '#be313f', secondary: '#fff2cd', accent: '#f7a125' } },
  errand: { maker: 'Wade', name: 'Errand', line: 'An empty white van, always late. Its tail likes to overtake.', wheelbase: 2.69, track: 1.6, radius: 0.33, tyre: 0.0975, size: [1.93, 2.0, 4.55], eye: [0.42, 1.6, -0.5], lid: [1.4, 1.42], pipes: [[-0.6, 0.3, 2.36]], paint: 'colours', limit: 6200, real: 5600, works: { primary: '#eceeea', secondary: '#2a2d31', accent: '#d9482b' } },
  dripper: { maker: 'Wade', name: 'Big Dripper', line: 'Ice cream in a hurry. The horn sings and the cone wobbles.', wheelbase: 2.69, track: 1.6, radius: 0.33, tyre: 0.0975, size: [1.98, 2.42, 4.75], top: 3.23, eye: [0.42, 1.6, -0.5], lid: [1.36, 1.42], pipes: [[-0.6, 0.3, 2.56]], paint: 'colours', limit: 6400, real: 5400, works: { primary: '#fff0d8', secondary: '#ee8fab', accent: '#78cbbb' } },
  teatime: { maker: 'Hollbach', name: 'Teatime', line: 'Low and neat. Go fast, and a spoiler pops up at the back!', wheelbase: 2.47, track: 1.58, radius: 0.325, tyre: 0.11, size: [1.86, 1.34, 4.18], eye: [0.345, 1.06, 0.065], gaze: 1.5, pipes: [[-0.46, 0.27, 2.06], [0.46, 0.27, 2.06]], paint: 'colours', limit: 7800, real: 6600, pops: true, works: { primary: '#f1efe8', secondary: '#c8201e', accent: '#2a2c31' } },
  twostep: { maker: 'Maypole', name: 'Twostep', line: 'No engine, two motors. It whispers, and then it is gone.', wheelbase: 2.735, track: 1.6, radius: 0.335, tyre: 0.115, size: [1.87, 1.46, 4.6], eye: [0.37, 1.13, 0.12], pipes: [], electric: true, paint: 'colours', limit: 14000, works: { primary: '#1b1e27', secondary: '#29c7b8', accent: '#ff8a3c' } },
  halfstep: { maker: 'Maypole', name: 'Half Step', line: 'Seats two, provided they are in a queue.', wheelbase: 1.686, track: 1.087, radius: .265, tyre: .0675, size: [1.234, 1.454, 2.338], eye: [0, 1.101, -.076], pipes: [], electric: true, paint: 'colours', limit: 10500, works: { primary: '#68d5d0', secondary: '#242955', accent: '#fdf3ab' } },
  quickmarch: { maker: 'Maypole', name: 'Quick March', line: 'Second gear is for the back wheels.', wheelbase: 2.9, track: 1.6725, radius: .356, tyre: .1425, size: [1.966, 1.378, 4.963], eye: [.335, .993, .13], pipes: [], electric: true, paint: 'colours', limit: 16000, works: { primary: '#e2f0ea', secondary: '#31234a', accent: '#ce185b' } },
  midge: { maker: 'Thimble', name: 'Midge', line: 'A tiny black dart with two big fans. It sticks to the road like a fly.', wheelbase: 2.0, track: 1.28, radius: 0.33, tyre: 0.125, size: [1.58, 1.08, 3.24], eye: [0, 0.845, 0.26], pipes: [], electric: true, paint: 'colours', limit: 14000, fan: true, radio: true, doors: true, works: { primary: '#17191e', secondary: '#c9f24b', accent: '#eef0ea' } },
  gale: { maker: 'Fairweather', name: 'Gale', line: 'Twelve cylinders, the driver in the middle, and a fan at the back.', wheelbase: 2.7, track: 1.56, radius: 0.345, tyre: 0.13, size: [1.9, 1.15, 4.2], eye: [0, 0.985, 0.07], pipes: [[-0.055, 0.345, 2.13], [0.055, 0.345, 2.13]], paint: 'colours', limit: 12100, fan: true, doors: true, works: { primary: '#4a6b7c', secondary: '#eef2f0', accent: '#f0b414' } },
  peregrine: { maker: 'Updraught', name: 'Peregrine', line: 'It fell out of a video game. Woah!', wheelbase: 2.84, track: 1.64, radius: 0.35, tyre: 0.15, size: [2.04, 1.03, 4.8], eye: [0, 0.815, 0.22], pipes: [[-0.375, 0.628, 2.23], [0.375, 0.628, 2.23]], paint: 'colours', limit: 18000, fan: true, radio: true, doors: true, works: { primary: '#434a52', secondary: '#efe5cf', accent: '#d9822b' } },
  blur: { maker: 'Wade', name: 'Blur', line: 'Both hands on the wheel. The front wheels have plans of their own.', wheelbase: 2.615, track: 1.514, radius: 0.316, tyre: 0.1075, size: [1.762, 1.44, 4.182], eye: [0.335, 1.127, 0.13], pipes: [[-0.49, 0.216, 2.049]], paint: 'colours', limit: 7600, works: { primary: '#155bcb', secondary: '#f0f4f9', accent: '#ff681d' } },
  passe: { maker: 'Folk', name: 'Passé', line: 'Still has the samples in the back.', wheelbase: 2.703, track: 1.515, radius: 0.318, tyre: 0.1025, size: [1.746, 1.498, 4.683], eye: [0.335, 1.147, 0.13], pipes: [[-0.522, 0.208, 2.372]], paint: 'colours', limit: 5200, works: { primary: '#106457', secondary: '#f0edda', accent: '#f6bf36' } },
  chaperone: { maker: 'Wade', name: 'Chaperone', line: 'Two doors, four gears. Goes round bends in the order you choose.', wheelbase: 2.388, track: 1.49, radius: 0.3, tyre: 0.1, size: [1.75, 1.397, 4.11], eye: [0.335, 1.075, 0.13], pipes: [[-0.5, 0.205, 2.145]], paint: 'colours', limit: 8500, works: { primary: '#ffba19', secondary: '#173359', accent: '#ed4b26' } },
  biscuit: { maker: 'Tuppence', name: 'Biscuit', line: 'Tiny car, tiny wheels. In a bend it lifts one leg, like a dog.', wheelbase: 2.03, track: 1.256, radius: 0.255, tyre: 0.09, size: [1.48, 1.34, 3.0], eye: [0.31, 1.06, 0.22], pipes: [[-0.16, 0.205, 1.565]], paint: 'colours', limit: 7500, cross: true, works: { primary: '#b5542a', secondary: '#fff6e6', accent: '#7a4a2c' } },
  shortcrust: { maker: 'Tuppence', name: 'Shortcrust', line: 'The small one, in the family tin.', wheelbase: 2.595, track: 1.538, radius: 0.337, tyre: 0.1125, size: [1.789, 1.561, 4.11], eye: [0.335, 1.215, 0.13], pipes: [[-0.551, 0.177, 1.976]], paint: 'colours', limit: 7050, works: { primary: '#8f243b', secondary: '#fff0bd', accent: '#327874' } },
  brolly: { maker: 'Tuppence', name: 'Brolly', line: 'The doors are at the beach. So is the roof.', wheelbase: 2.035, track: 1.24, radius: .253, tyre: .0725, size: [1.44, 1.46, 3.232], eye: [.31, 1.092, .258], pipes: [[-.323, .178, 1.564]], paint: 'colours', limit: 6900, works: { primary: '#ffb729', secondary: '#006879', accent: '#fff6cf' } },
  flatpack: { maker: 'Norrbo', name: 'Flatpack', line: 'Big, square and quick. Bump into things, and it loses its parcels.', wheelbase: 2.65, track: 1.484, radius: 0.325, tyre: 0.11, size: [1.77, 1.45, 4.82], top: 1.65, eye: [0.36, 1.13, 0.12], pipes: [[0.5, 0.285, 2.56]], paint: 'colours', limit: 6500, cross: true, works: { primary: '#20549a', secondary: '#ffcf24', accent: '#c99a5e' } },
  snowbun: { maker: 'Norrbo', name: 'Snow Bun', line: 'Built before they bought the ruler.', wheelbase: 2.6, track: 1.295, radius: 0.313, tyre: 0.0875, size: [1.588, 1.562, 4.445], eye: [0.335, 1.175, 0.217], pipes: [[-0.391, 0.217, 2.343]], paint: 'colours', limit: 6600, works: { primary: '#b34232', secondary: '#fff4d2', accent: '#2a4043' } },
  boxroom: { maker: 'Norrbo', name: 'Boxroom', line: 'The boot is a room in its own right.', wheelbase: 2.77, track: 1.46, radius: 0.318, tyre: 0.098, size: [1.75, 1.41, 4.785], eye: [0.335, 1.086, 0.13], pipes: [[-0.512, 0.176, 2.503]], paint: 'colours', limit: 6900, works: { primary: '#e1e9e6', secondary: '#192641', accent: '#ee4a2b' } },
  cricket: { maker: 'Twigg', name: 'Cricket', line: 'Pipes, a seat and the engine of a motorbike. It hops, and it chirps.', wheelbase: 1.95, track: 1.36, radius: 0.262, tyre: 0.085, rear: [0.302, 0.13], size: [1.59, 1.45, 2.68], eye: [0, 1.02, 0.03], pipes: [[0.258, 0.905, 1.335]], paint: 'colours', limit: 13000, cross: true, works: { primary: '#3a8a2c', secondary: '#ff7a1a', accent: '#c9c6d0' } },
  knucklebone: { maker: 'Twigg', name: 'Knucklebone', line: 'The heater is the pipe beside your leg.', wheelbase: 2.225, track: 1.2605, radius: 0.273, tyre: 0.0775, size: [1.47, 1.09, 3.18], eye: [0.258, 0.912, 0.588], pipes: [[-0.571, 0.211, 0.699]], paint: 'colours', limit: 7600, works: { primary: '#105547', secondary: '#ffcd32', accent: '#f9f4df' } },
  hedgefund: { maker: 'Twigg', name: 'Hedge Fund', line: 'Built to go through a hedge. The gate is quicker.', wheelbase: 2.348, track: 1.585, radius: .359, tyre: .1175, size: [1.85, 1.425, 3.215], eye: [.32, 1.118, .197], pipes: [[.235, .531, 1.553]], paint: 'colours', limit: 8250, works: { primary: '#ed4931', secondary: '#fef3d0', accent: '#323654' } },
  turnip: { maker: 'Kitami', name: 'Turnip', line: 'The smallest truck there is, on its way to market. Mind the turnips!', wheelbase: 1.9, track: 1.224, radius: 0.285, tyre: 0.089, size: [1.45, 1.74, 3.28], top: 1.86, eye: [0.3, 1.36, -0.72], pipes: [[0.73, 0.4, 0.6]], paint: 'colours', limit: 9000, cross: true, works: { primary: '#fdfdfb', secondary: '#5aa0c8', accent: '#a64b8f' } },
  ladybird: { maker: 'Folk', name: 'Ladybird', line: 'Round, red and always in a good mood. Its engine sits at the back.', wheelbase: 2.4, track: 1.34, radius: 0.322, tyre: 0.0975, rear: [0.322, 0.1175], size: [1.74, 1.42, 4.01], eye: [0.33, 1.12, 0.16], pipes: [[-0.092, 0.346, 2.26], [0.092, 0.346, 2.26]], paint: 'colours', limit: 7000, cross: true, dots: true, works: { primary: '#d42a22', secondary: '#1c1a20', accent: '#fff3b0' } },
  cabbage: { maker: 'Wade', name: 'Cabbage', line: 'A big round taxi. It turns on a dinner plate.', wheelbase: 2.85, track: 1.45, radius: 0.33, tyre: 0.1025, size: [1.72, 1.71, 4.55], top: 1.8, eye: [0.38, 1.36, 0.02], pipes: [[0.42, 0.27, 2.35]], paint: 'colours', limit: 4200, cross: true, works: { primary: '#3f8f46', secondary: '#2f7236', accent: '#ffb01f' } },
  moonster: MATADOR,
  // a truck
  daft: { maker: 'Plinth', name: 'Daft', line: 'It moves sofas. It is also overtaking you.', wheelbase: 4.1, track: 2.04, radius: 0.76, tyre: 0.25, size: [2.54, 4.74, 6.9], top: 5.14, eye: [0.52, 2.77, -2.04], gaze: 2, lid: [2.32, 3.2], behind: [10.4, 6.8], pipes: [[-1.41, 5.12, 0.24], [1.41, 5.12, 0.24]], up: true, soot: true, brawn: 1, lamps: 1.8, paint: 'colours', limit: 2400, works: { primary: '#f2e8d0', secondary: '#2f7d5b', accent: '#e2a72e' } },
  leek: { maker: 'Kitami', name: 'Leek', line: 'Straight from the field. Then across the next one.', wheelbase: 3.4, track: 1.86, radius: 0.6, tyre: 0.18, size: [2.12, 2.97, 5.5], top: 3.27, eye: [0.47, 2.44, -1.5], gaze: 2, lid: [2.12, 2.7], behind: [8.8, 5.1], pipes: [[1.1, 0.9, -0.06]], soot: true, lamps: 1.7, paint: 'colours', limit: 2800, works: { primary: '#2f6b3c', secondary: '#f1efe2', accent: '#a3c65c' } },
  grandad: { maker: 'Wade', name: 'Grandad', line: 'Older than the road. He knows a short cut.', wheelbase: 4, track: 1.88, radius: 0.6, tyre: 0.18, size: [2.24, 2.98, 6.4], top: 3.17, eye: [0.46, 2.45, -0.3], gaze: 2, lid: [2.3, 1.3], behind: [9.6, 5.2], pipes: [[1.02, 0.54, 1.3]], soot: true, lamps: 1.7, paint: 'colours', limit: 2400, works: { primary: '#7a2724', secondary: '#e2d5b2', accent: '#3a1d1b' } },
  millepiedi: { maker: 'Brenta', name: 'Millepiedi', line: 'Six wheels. It feels like more.', wheelbase: 3.6, track: 2, radius: 0.63, tyre: 0.2, size: [2.4, 2.72, 6.5], top: 3, eye: [0.47, 2.34, -1.95], gaze: 2, lid: [1.95, 3.12], behind: [10, 5.2], pipes: [[-1.13, 2.98, 0.06], [1.13, 2.98, 0.06]], up: true, soot: true, lamps: 1.8, paint: 'colours', limit: 2500, works: { primary: '#8fb339', secondary: '#4c6b1f', accent: '#e8622c' } },
  kitchensink: { maker: 'Norrbo', name: 'Kitchen Sink', line: 'It takes everything along. Guess what else.', wheelbase: 3.9, track: 2, radius: 0.63, tyre: 0.19, size: [2.48, 3.5, 6.5], top: 4.06, eye: [0.5, 2.6, -1.75], gaze: 2, lid: [2.02, 3.04], behind: [10.6, 6.3], pipes: [[-1.24, 0.7, 0.06], [1.24, 0.7, 0.06]], soot: true, lamps: 1.8, paint: 'colours', limit: 2300, works: { primary: '#e9e4d6', secondary: '#2b6a8c', accent: '#e6b422' } },
  // out of the shed
  runnerbean: { maker: 'Tuppence', name: 'Runner Bean', line: 'The comfortable seat is on the roof. String holds it down.', wheelbase: 2.03, track: 1.256, radius: 0.255, tyre: 0.09, size: [1.48, 1.35, 3.06], top: 2.69, eye: [.055, 2.49, .29], gaze: 6.8, pipes: [[-0.16, 0.205, 1.565]], paint: 'colours', limit: 6300, works: { primary: '#adbd46', secondary: '#1c1d1b', accent: '#d9c9a0' }, shed: true },
  royal: { maker: 'Dependable', name: 'Royal', line: 'Three wheels. In a corner it saves one for later.', wheelbase: 1.93, track: 1.22, radius: 0.285, tyre: 0.075, size: [1.47, 1.48, 3.43], top: 1.92, eye: [.3, 1.073, .197], gaze: 2.44, pipes: [[-.4, .2, 1.869]], paint: 'colours', limit: 5400, works: { primary: '#a3c8d6', secondary: '#f0ead8', accent: '#39474f' }, shed: true },
  potato: { maker: 'Parlour', name: 'Couch Potato', line: 'Three cushions, four castors, and a lamp for the night stages.', wheelbase: 1.312, track: 1.746, radius: 0.2, tyre: 0.094, size: [2.1, 1.34, 2.16], top: 2.024, eye: [0.52, 1.37, 0.14], gaze: 4.2, pipes: [[-0.411, 0.441, 1.02]], paint: 'colours', limit: 6500, works: { primary: '#8c3440', secondary: '#d9b36a', accent: '#2d4a3e' }, shed: true },
  fishtank: { maker: 'Surplus', name: 'Fish Tank', line: 'It shoots backwards to go forwards. The goldfish is in charge.', wheelbase: 2.7, track: 1.78, radius: 0.3, tyre: 0.21, size: [2.24, 2.1, 4.8], top: 2.93, eye: [0, 2.27, 1.438], gaze: 2.4, lid: [1.62, 1.58], pipes: [[0.89, 1.32, 1.93]], paint: 'colours', limit: 5000, works: { primary: '#5d6b45', secondary: '#e8e2cf', accent: '#f08a2c' }, shed: true },
  puddle: { maker: 'Norrbo', name: 'Puddle Jumper', line: 'Two wheels, and most of the time it uses the back one.', wheelbase: 1.49, track: 0.18, radius: 0.352, tyre: 0.047, rear: [0.34, 0.071], size: [0.88, 1.42, 2.2], top: 1.94, eye: [0, 1.56, 0.11], gaze: 2.9, lid: [1.41, 0.73], pipes: [[0.17, 0.86, 0.93]], paint: 'colours', limit: 10500, works: { primary: '#2563b8', secondary: '#f4f1e6', accent: '#ffd23c' }, shed: true },
  margherita: { maker: 'Brenta', name: 'Margherita', line: 'Hot pizza for whoever waits at the finish. Mind the jumps.', wheelbase: 1.28, track: 0.18, radius: 0.22, tyre: 0.05, size: [0.72, 1.21, 1.85], top: 1.72, eye: [0, 1.4, 0.18], gaze: 3, lid: [1.24, 0.57], pipes: [[0.17, 0.21, 0.8]], paint: 'colours', limit: 8200, works: { primary: '#c8342c', secondary: '#f6efdc', accent: '#3b7d46' }, shed: true },
  billycan: { maker: 'Tanigawa', name: 'Billycan', line: 'One big cylinder, one big kick. It likes the desert best.', wheelbase: 1.42, track: 0.18, radius: 0.347, tyre: 0.041, rear: [0.325, 0.054], size: [0.84, 1.34, 2.16], top: 1.88, eye: [0, 1.47, 0.2], gaze: 2.9, lid: [1.27, 0.62], pipes: [[0.163, 0.7, 0.81]], paint: 'colours', limit: 7000, works: { primary: '#2c5f91', secondary: '#f1ead8', accent: '#d9472b' }, bike: true },
  conker: { maker: 'Kitami', name: 'Conker', line: 'Small, brown and shiny. It leaves a little blue cloud.', wheelbase: 1.34, track: 0.18, radius: 0.34, tyre: 0.037, rear: [0.318, 0.047], size: [0.81, 1.27, 2.05], top: 1.83, eye: [0, 1.42, 0.19], gaze: 2.9, lid: [1.2, 0.58], pipes: [[0.131, 0.69, 0.67]], paint: 'colours', limit: 8200, works: { primary: '#5b2412', secondary: '#e6d6b4', accent: '#c9762c' }, bike: true },
  mousetrap: { maker: 'Norrbo', name: 'Mousetrap', line: 'Nothing. Nothing. Nothing. SNAP.', wheelbase: 1.45, track: 0.18, radius: 0.347, tyre: 0.038, rear: [0.334, 0.052], size: [0.84, 1.27, 2.23], top: 1.98, eye: [0, 1.57, 0.17], gaze: 2.9, lid: [1.36, 0.6], pipes: [[0.156, 0.852, 0.57]], paint: 'colours', limit: 12000, works: { primary: '#f0b426', secondary: '#6e7a85', accent: '#c0281f' }, bike: true },
  lighthouse: { maker: 'Honcho', name: 'Lighthouse', line: 'Tall, striped and full of petrol. Bring a ladder.', wheelbase: 1.57, track: 0.18, radius: 0.35, tyre: 0.046, rear: [0.345, 0.07], size: [0.92, 1.55, 2.32], top: 2.12, eye: [0, 1.7, 0.13], gaze: 2.9, lid: [1.45, 0.86], pipes: [[0.171, 0.91, 0.77]], paint: 'colours', limit: 8000, works: { primary: '#c3221d', secondary: '#f3efe4', accent: '#e0a92c' }, bike: true },
  elbows: { maker: 'Hollbach', name: 'Elbows', line: 'One cylinder on each side. Mind the gateposts.', wheelbase: 1.465, track: 0.18, radius: 0.347, tyre: 0.042, rear: [0.33, 0.059], size: [0.92, 1.43, 2.25], top: 1.96, eye: [0, 1.55, 0.16], gaze: 2.9, lid: [1.36, 0.62], pipes: [[-0.166, 0.67, 0.89]], paint: 'colours', limit: 7200, works: { primary: '#56634a', secondary: '#c9a66b', accent: '#8a4a22' }, bike: true },
  carryon: { maker: 'Grumbold', name: 'Carry-On', line: 'Two suitcases and no holiday. It races anyway.', wheelbase: 1.66, track: 0.18, radius: 0.3, tyre: 0.06, rear: [0.332, 0.099], size: [0.86, 1.27, 2.4], top: 1.8, eye: [0, 1.46, 0.02], gaze: 2.9, lid: [1.3, 0.84], pipes: [[0.194, 0.38, 0.69]], paint: 'colours', limit: 7200, works: { primary: '#2c6e7f', secondary: '#efe6d0', accent: '#d9472b' }, bike: true },
  organetto: { maker: 'Saetta', name: 'Organetto', line: 'Six cylinders, six pipes. Quiet is not in its repertoire.', wheelbase: 1.46, track: 0.18, radius: 0.326, tyre: 0.05, rear: [0.338, 0.061], size: [0.88, 1.28, 2.17], top: 1.84, eye: [0, 1.48, 0.13], gaze: 2.9, lid: [1.2, 0.72], pipes: [[-0.2, 0.28, 0.98], [0.2, 0.28, 0.98], [-0.22, 0.43, 0.82], [0.22, 0.43, 0.82]], paint: 'colours', limit: 8800, works: { primary: '#7a1420', secondary: '#d8b25a', accent: '#c9ccd0' }, bike: true },
  teaspoon: { maker: 'Kitami', name: 'Teaspoon', line: 'A very small engine with fourteen gears. You will need them all.', wheelbase: 1.19, track: 0.18, radius: 0.285, tyre: 0.027, rear: [0.288, 0.031], size: [0.44, 0.92, 1.99], top: 1.27, eye: [0, 1.02, 0.1], gaze: 2.9, lid: [0.98, 0.5], pipes: [[-0.104, 0.25, 0.81], [0.104, 0.25, 0.81]], paint: 'colours', limit: 18000, works: { primary: '#b9bdc1', secondary: '#26407a', accent: '#c9a227' }, bike: true },
  toaster: { maker: 'Honcho', name: 'Toaster', line: 'The fastest of them all. It does not like to be hurried in a bend.', wheelbase: 1.39, track: 0.18, radius: 0.3, tyre: 0.06, rear: [0.325, 0.095], size: [0.55, 1.1, 2.02], top: 1.6, eye: [0, 1.31, 0.0], gaze: 2.9, lid: [1.18, 0.86], pipes: [[0.168, 0.35, 0.82], [0.176, 0.47, 0.82], [-0.06, 0.87, 0.87], [0.06, 0.87, 0.87]], paint: 'colours', limit: 13400, works: { primary: '#2a1130', secondary: '#efe6d3', accent: '#f0492a' }, bike: true },
  settee: { maker: 'Honcho', name: 'Settee', line: 'The best seat in the house. It even goes backwards.', wheelbase: 1.7, track: 0.18, radius: 0.32, tyre: 0.065, rear: [0.325, 0.1], size: [1.13, 1.45, 2.64], top: 1.86, eye: [0, 1.5, 0.2], gaze: 2.9, lid: [1.24, 0.98], pipes: [[-0.247, 0.278, 1.33], [0.247, 0.278, 1.33]], paint: 'colours', limit: 6300, works: { primary: '#1d3350', secondary: '#b9b3a6', accent: '#b8652c' }, bike: true },
  tembo: { maker: 'Honcho', name: 'Tembo Twin', line: 'It goes anywhere, and it never forgets the way.', wheelbase: 1.57, track: 0.18, radius: 0.3475, tyre: 0.046, rear: [0.334, 0.075], size: [0.92, 1.48, 2.29], top: 2.02, eye: [0, 1.6, 0.13], gaze: 2.9, lid: [1.36, 0.78], pipes: [[0.195, 0.76, 0.79]], paint: 'colours', limit: 8200, works: { primary: '#7e868b', secondary: '#f1ede2', accent: '#c3221d' }, bike: true },
  tabby: { maker: 'Wade', name: 'Tabby', line: 'It purrs, then it sings. It does not like dirty paws.', wheelbase: 1.47, track: 0.18, radius: 0.3, tyre: 0.06, rear: [0.316, 0.091], size: [0.82, 1.29, 2.09], top: 1.92, eye: [0, 1.5, 0.2], gaze: 2.9, lid: [1.2, 0.78], pipes: [[0.182, 0.426, 0.573]], paint: 'colours', limit: 11500, works: { primary: '#cf7a2c', secondary: '#f3e9d6', accent: '#93461a' }, bike: true },
  carousel: { maker: 'Grumbold', name: 'Carousel', line: 'Round and round, and always sideways. There is no brake in front.', wheelbase: 1.42, track: 0.18, radius: 0.343, tyre: 0.064, rear: [0.343, 0.07], size: [0.93, 1.06, 2.1], top: 1.88, eye: [0, 1.42, 0.25], gaze: 2.9, lid: [1.16, 0.62], pipes: [[0.174, 0.625, 0.73], [0.174, 0.728, 0.72]], paint: 'colours', limit: 9200, works: { primary: '#4d1b45', secondary: '#efe4c8', accent: '#e0a63a' }, bike: true },
  buspass: { maker: 'Tuppence', name: 'Bus Pass', line: 'Gran has never missed the bus. She overtakes it.', wheelbase: 1.208, track: .81, radius: .199, tyre: .083, size: [1.02, 1.46, 1.893], top: 1.697, eye: [0, 1.269, .15], gaze: 3.2, lid: [1.026, .77], pipes: [[.21, .36, .898]], paint: 'colours', limit: 10800, works: { primary: '#58839a', secondary: '#fae7bd', accent: '#ae3039' }, shed: true },
  collie: { maker: 'Wade', name: 'That’ll Do', line: 'The dog knows the way. The lamb has the notes.', wheelbase: 1.45, track: 1.028, radius: .304, tyre: .132, size: [1.39, 1.64, 2.25], top: 1.89, eye: [0, 1.446, .209], gaze: 3, lid: [1.2, .811], pipes: [[.277, .711, 1.079]], paint: 'colours', limit: 7300, works: { primary: '#962e1b', secondary: '#d5c9a2', accent: '#e09b2e' }, shed: true },
  bog: { maker: 'Honcho', name: 'Bog Standard', line: 'A litre of V-twin. A winch in case the bog wins.', wheelbase: 1.518, track: 1.048, radius: .353, tyre: .151, size: [1.39, 1.415, 2.39], top: 1.996, eye: [0, 1.532, .279], gaze: 3.25, lid: [1.27, .86], pipes: [[.277, .711, 1.079]], paint: 'colours', limit: 8200, works: { primary: '#305352', secondary: '#dddfca', accent: '#ed6427' }, bike: true },
  six: { maker: 'Saetta', name: 'Hit for Six', line: 'Six wheels. A 1.4 litre straight six. Hold on to 14,000.', wheelbase: 1.98, track: 1.212, radius: .328, tyre: .136, rear: [.328, .159], size: [1.53, 1.276, 3.39], top: 1.99, eye: [0, 1.497, .28], gaze: 3.3, lid: [1.25, .79], pipes: [[-.307, .858, 1.624]], paint: 'colours', limit: 14000, works: { primary: '#ad1627', secondary: '#f9ebcb', accent: '#ed9e20' }, bike: true },
  candles: { maker: 'Kitami', name: 'Four Candles', line: 'One big cylinder. Steer with your thumb.', wheelbase: 1.31, track: .964, radius: .274, tyre: .112, size: [1.21, 1.12, 1.94], top: 1.85, eye: [0, 1.395, .252], gaze: 3.2, lid: [1.14, .64], pipes: [[.245, .61, .909]], paint: 'colours', limit: 10500, works: { primary: '#f7a80d', secondary: '#fff5cd', accent: '#224665' }, bike: true },
  longweekend: { maker: 'Grumbold', name: 'Long Weekend', line: 'The front wheel arrives on Friday. You arrive on Monday.', wheelbase: 2.34, track: 0.18, radius: 0.345, tyre: 0.038, rear: [0.33, 0.075], size: [0.84, 1.5, 3.19], top: 1.76, eye: [0, 1.34, 0.76], gaze: 2.9, lid: [1.45, 0.5], pipes: [[0.18, 0.81, 1.68], [0.18, 0.89, 1.68]], paint: 'colours', limit: 5700, works: { primary: '#63b7d2', secondary: '#f6e7c1', accent: '#d9472b' }, shed: true },
  fullenglish: { maker: 'Wade', name: 'Full English', line: 'Two eggs, three sausages, 2.3 litres. Don’t ride it on an empty stomach.', wheelbase: 1.695, track: 0.18, radius: 0.336, tyre: 0.075, rear: [0.323, 0.12], size: [0.99, 1.3, 2.41], top: 1.86, eye: [0, 1.47, 0.2], gaze: 2.9, lid: [1.24, 0.76], pipes: [[0.262, 0.26, 1.0], [0.27, 0.43, 0.95], [0.262, 0.6, 0.89]], paint: 'colours', limit: 6500, works: { primary: '#2f6b4a', secondary: '#f4ead2', accent: '#e8a21c' }, shed: true },
  boilwash: { maker: 'Norrbo', name: 'Boil Wash', line: 'No pistons. Just a very fast spin. Mind your socks.', wheelbase: 1.4, track: 0.18, radius: 0.3, tyre: 0.06, rear: [0.318, 0.091], size: [0.55, 1.12, 2.04], top: 1.6, eye: [0, 1.32, 0.0], gaze: 2.9, lid: [1.18, 0.86], pipes: [[-0.14, 0.93, 1.03], [0.14, 0.93, 1.03]], paint: 'colours', limit: 12500, works: { primary: '#eef1f2', secondary: '#3f7fb0', accent: '#d23a2e' }, shed: true },
  kettle: { maker: 'Tuppence', name: 'Kettle', line: 'Put the kettle on. Wait. Now hold on.', wheelbase: 1.5, track: 0.18, radius: 0.355, tyre: 0.032, rear: [0.355, 0.034], size: [0.69, 1.17, 2.26], top: 1.95, eye: [0, 1.55, 0.2], gaze: 2.9, lid: [1.32, 0.6], pipes: [[0.325, 0.69, -0.335]], paint: 'colours', limit: 850, works: { primary: '#26282b', secondary: '#f1ead8', accent: '#b0622a' }, shed: true },
  piggyback: { maker: 'Onesie', name: 'Piggyback', line: 'Pigs might fly. This one reads the notes as well.', wheelbase: 1.12, track: .178, radius: .1525, tyre: .089, size: [.51, 1.53, .74], top: 2.53, eye: [0, 1.71, -.133], gaze: 4.1, lid: [.41, .34], pipes: [], electric: true, paint: 'colours', limit: 9500, works: { primary: '#11b89f', secondary: '#15213c', accent: '#ffd44b' }, shed: true },
  sidekick: { maker: 'Twigg', name: 'Sidekick', line: 'The co-driver has a seat, a wheel and no say in it.', wheelbase: 1.45, track: 1.2, radius: 0.33, tyre: 0.055, size: [1.7, 1.15, 2.25], top: 1.68, eye: [.211, 1.389, .539], gaze: 3.35, lid: [1.116, .455], pipes: [[.214, .185, 1.016], [.506, .185, 1.016]], paint: 'colours', limit: 6400, works: { primary: '#155342', secondary: '#f4e4b6', accent: '#b5342b' }, shed: true },
  // the five trucks in fancy dress. Each drives like the one it is a joke about, to the last digit
  dafter: { maker: 'Plinth', name: 'Dafter', line: 'The sofa came along for the ride. So did the ironing.', wheelbase: 4.1, track: 2.04, radius: 0.76, tyre: 0.25, size: [2.54, 4.74, 6.9], top: 5.83, eye: [0.52, 2.77, -2.04], gaze: 2, lid: [2.32, 3.2], behind: [10.6, 7.2], pipes: [[-1.4, 5.24, -0.62], [1.4, 5.24, -0.62], [-1.4, 5.24, 1.22], [1.4, 5.24, 1.22]], up: true, soot: true, brawn: 1.6, lamps: 1.8, paint: 'colours', limit: 2400, works: { primary: '#f2e8d0', secondary: '#2f7d5b', accent: '#e2a72e' }, shed: true },
  marketday: { maker: 'Kitami', name: 'Market Day', line: 'Six for the price of five. Hold on to your carrots.', wheelbase: 3.4, track: 1.86, radius: 0.6, tyre: 0.18, size: [2.12, 2.95, 5.3], top: 3.46, eye: [0.47, 2.44, -1.5], gaze: 2, lid: [1.98, 2.76], behind: [8.8, 5.1], pipes: [[1.1, 0.9, -0.06]], soot: true, lamps: 1.7, paint: 'colours', limit: 2800, works: { primary: '#4f8f4a', secondary: '#f3efe0', accent: '#dd4a2c' }, shed: true },
  greatgrandad: { maker: 'Wade', name: 'Great-Grandad', line: 'Glasses, moustache, cap. Now he can see the road.', wheelbase: 4, track: 1.88, radius: 0.6, tyre: 0.18, size: [2.24, 3.02, 6.4], top: 3.27, eye: [0.46, 2.45, -0.3], gaze: 2, lid: [2.3, 1.3], behind: [9.6, 5.2], pipes: [[1.02, 0.6, 1.16]], soot: true, lamps: 1.7, paint: 'colours', limit: 2400, works: { primary: '#7c2f2a', secondary: '#8a7a5c', accent: '#c8352b' }, shed: true },
  centopiedi: { maker: 'Brenta', name: 'Centopiedi', line: 'A hundred feet. It wears six of them on the road.', wheelbase: 3.6, track: 2, radius: 0.63, tyre: 0.2, size: [2.42, 2.76, 6.7], top: 3.48, eye: [0.47, 2.34, -1.95], gaze: 2, lid: [1.9, 3.12], behind: [10, 5.2], pipes: [[-1.32, 3.06, -0.95], [1.32, 3.06, -0.95]], up: true, soot: true, lamps: 1.8, paint: 'colours', limit: 2500, works: { primary: '#8fb339', secondary: '#4c6b1f', accent: '#e8622c' }, shed: true },
  secondwind: { maker: 'Tuppence', name: 'Second Wind', line: 'Left, right, nice and slow. Hold the horn for a second wind.', wheelbase: 1.18, track: .18, radius: .35, tyre: .024, size: [.73, 1.22, 2.1], top: 1.92, eye: [0, 1.65, .06], gaze: 3.3, lid: [1.22, .79], pipes: [], paint: 'colours', limit: 6000, works: { primary: '#242321', secondary: '#f2d798', accent: '#b1482a' }, shed: true },
  soupkitchen: { maker: 'Norrbo', name: 'Soup Kitchen', line: 'Today: soup. Tomorrow: soup. Mind the pans.', wheelbase: 3.9, track: 2, radius: 0.63, tyre: 0.19, size: [2.48, 3.54, 6.5], top: 4.37, eye: [0.5, 2.6, -1.75], gaze: 2, lid: [2.02, 3.04], behind: [10.6, 6.3], pipes: [[-1.24, 0.72, 0.16], [1.24, 0.72, 0.16]], soot: true, lamps: 1.8, paint: 'colours', limit: 2300, works: { primary: '#e9e4d6', secondary: '#2b6a8c', accent: '#e6b422' }, shed: true },
  soletrader: { maker: 'Plinth', name: 'Sole Trader', line: 'Four feet as standard. The floor was extra.', wheelbase: 2.53, track: 1.66, radius: .387, tyre: .158, size: [2.05, 2.03, 3.35], top: 2.06, eye: [.36, 1.519, -.111], gaze: 3.4, lid: [.94, .74], behind: [5.92, 2.54], pipes: [], paint: 'colours', limit: 6500, works: { primary: '#157978', secondary: '#ffd169', accent: '#fff0c6' }, shed: true },
  // the four of the top fuel evening. How they drive: src/sim/shed/dragsters.ts
  longstory: { maker: 'Corran', name: 'Long Story', line: 'Short version: it goes very fast.', wheelbase: 6.6, track: 1.4, radius: .28, tyre: .05, rear: [.46, .225], size: [2.12, 2.29, 8.1], eye: [0, 1.04, 1.365], gaze: 1.6, lid: [1.02, .1], behind: [9.6, 3.45], pipes: [-1, 1].flatMap(e => [2.14, 2.32, 2.5, 2.68].map((z): Vec3 => [e * .56, .98, z])), up: true, paint: 'colours', limit: 8000, works: { primary: '#f3f0e8', secondary: '#c8321f', accent: '#ffb800' }, radio: true, brawn: .7, shed: true },
  flipflop: { maker: 'Parlour', name: 'Long Thong', line: 'One size fits nobody. The top half opens for fresh air.', wheelbase: 3.1, track: 1.38, radius: .31, tyre: .07, rear: [.44, .21], size: [2.15, 1.8, 5], eye: [0, 1.445, .54], gaze: 1.6, lid: [1.5, .8], behind: [7.2, 3.15], pipes: [-1, 1].flatMap(e => [-.915, -.755, -.595, -.435].map((z): Vec3 => [e * 1.016, .608, z])), up: true, paint: 'colours', limit: 8000, works: { primary: '#1fa7b8', secondary: '#ffd15a', accent: '#f25c7a' }, radio: true, brawn: .7, shed: true },
  shedload: { maker: 'Grumbold', name: 'Shedload', line: 'It came with the garden. The jet engine did not.', wheelbase: 2.5, track: 1.6, radius: .31, tyre: .09, size: [2.16, 2.42, 4.11], top: 3.24, eye: [.357, 1.67, -.502], lid: [1.84, 1.56], behind: [7.65, 3.68], pipes: [[-.405, 1.14, 2.02]], paint: 'colours', limit: 8000, works: { primary: '#6f8f63', secondary: '#efe6d0', accent: '#d9562f' }, radio: true, brawn: .7, shed: true },
  earlyriser: { maker: 'Dependable', name: 'Early Riser', line: 'Up before everybody else. Front wheels first.', wheelbase: 2.3, track: 1.36, radius: .3, tyre: .075, size: [1.93, 2.061, 4.09], top: 2.74, eye: [.142, 1.677, -.856], gaze: 3.9, lid: [1.69, 1.86], behind: [7.6, 3.2], pipes: [[-.347, .518, 1.98], [.347, .518, 1.98]], paint: 'colours', limit: 8000, works: { primary: '#f1ede0', secondary: '#2d6fa3', accent: '#e8b23a' }, radio: true, brawn: .7, shed: true },
  ...MONSTER_SPEC,
};
/** an engine that is not the one CAR_SPEC speaks of: rpm where it stops, and whether it is a diesel */
export interface OwnEngine { limit: number; diesel: boolean; note?: number; /** half of the Daft's */ single?: boolean }
/** rpm where the limiter cuts in; `real`: with "Real cars" on */
export const limitOf = (id: CarId, real = false): number => real && CAR_SPEC[id].real || CAR_SPEC[id].limit;
/** the ones made for the circuits. The last of them can only be won, and not with a cup (src/game/roses.ts) */
export type CrossCar = 'biscuit' | 'flatpack' | 'cricket' | 'turnip' | 'ladybird' | 'cabbage' | 'moonster';
export const CROSS_CARS: readonly CrossCar[] = CARS.filter((id): id is CrossCar => !!CAR_SPEC[id].cross);
/** all but those and the three with the fans: the ones that medals, rivals and tests go by */
export type FanCar = 'midge' | 'gale' | 'peregrine';
export type RallyCar = Exclude<(typeof NORMAL)[number], FanCar | CrossCar>;
export const RALLY_CARS: readonly RallyCar[] = CARS.filter((id): id is RallyCar => !CAR_SPEC[id].fan && !CAR_SPEC[id].cross);
/** whose fans can be turned up, down and off with the aero button (src/sim/aero.ts) */ export const DIAL: readonly CarId[] = ['midge', 'gale'];
/** the cars players can see */
export const GARAGE: readonly CarId[] = CARS.filter(id => !CAR_SPEC[id].soon);

export const INSTRUMENTS = ['car', 'chrome', 'twins', 'square', 'digital', 'sport', 'tubes', 'screen', 'works', 'farm', 'plain'] as const;
export const NAVIGATION = ['car', 'always', 'never'] as const;

/** what a car is taken for: the roads of the rallies, or the circuits */
export type RaceKind = 'rally' | 'cross';
export interface Settings {
  quality: Quality;
  car: CarId;
  /** the one taken last for each kind of race: whoever goes there finds it again */ taken: Record<RaceKind, CarId>;
  /** 0.4 .. 1; 0 = automatic */
  renderScale: number;
  rayTracing: boolean;
  motionBlur: number;
  cameraShake: number;
  grain: boolean;
  help: HelpLevel;
  /** the driving help 'custom' */
  aids: Aids;
  /** the first question of all, who is driving, has been answered */
  asked: boolean;
  autoGears: boolean;
  /** engines, gears and rev limits like those of the real cars each of them salutes (`real` in src/sim/tuning.ts). Off: all are about equally quick, and every medal time comes from there. Not in the careers */
  real: boolean;
  volumes: Volumes;
  coDriver: CoDriverId | 'off';
  /** the menus read out what the player points at */
  aloud: boolean;
  units: 'mph' | 'kmh';
  instruments: typeof INSTRUMENTS[number];
  satnav: typeof NAVIGATION[number];
  camera: CameraMode;
  /** the player's start number, whichever car they take */
  number: number;
  /** colours and set-up of every car */
  cars: Record<CarId, OwnCar>;
  /** which metal leads on a car with paint 'metals': 0 gold, 1 silver, 2 bronze */
  metal: 0 | 1 | 2;
  horn: HornKind;
  rumble: boolean;
}
export function liveryOf(s: Settings, car: CarId = s.car): Livery {
  // A dealer's car can still be standing there when the settings of the normal game are back.
  const own = s.cars[car];
  const look: Livery = { ...(own?.paint ?? CAR_SPEC[car].works), number: s.number, wrap: own?.wrap ?? 'none' };
  if (own?.body) look.body = own.body;
  return look;
}

// ------------------------------------------------------------------------------------------------ the picture

/** Just enough to draw a car: used for the ghost. */
export interface CarPose { /** which car set the run; the player's own when left out */ car?: CarId; pos: Vec3; quat: Quat; wheels: { steer: number; spin: number; travel: number }[]; /** a motorbike's own four numbers, as in VehicleState */ shed?: VehicleState['shed'] }

/** The other player's car in a race of two, as it is now. One object, reused. */
export interface RivalFrame {
  /** The workshop trim of a private entry, also in the replay. */ engine?: OwnEngine; bare?: readonly string[];
  car: VehicleState; id: CarId; livery: Livery; metal: Settings['metal']; tyres: TyreId; /** picked by hand: they wear their ring */ ringed: boolean;
  lights: SceneFrame['lights']; horn: boolean; hornKind: HornKind;
  /** whose onesie on the Piggyback, whose face in the Sole Trader */ mate?: CoDriverId;
  /** what happened to it since the last picture */ events: readonly SimEvent[];
  /** it was put somewhere else since the last picture */ jumped: boolean;
  /** something huge: its horn is heard from so many times as loud, and the rest of it nearly twice */ huge?: number;
  /** it is home already, and the player still races: see-through, and in nobody's way */ ghost?: boolean;
}

/** What the game tells the picture for every frame. One object, reused; the picture side copies what it keeps. */
export interface SceneFrame {
  /** In the ring only. One when the car is as flat as a pancake. */ flat?: number;
  /** In a maker’s window. Omitted everywhere else, including the normal garage. */
  dealer?: CarId;
  /** The shed. No sheet unless pull is set. Negative keeps it on, 0 waits for the first picture, then seconds since the tug. */
  shed?: { id: CarId; pull?: number; red?: boolean; /** the flying cover has reached its hook */ caught?: boolean; standing?: boolean; /** how much larger than usual the room is drawn */ big?: number; shown(): void };
  /** spots on the car, when it is one that has them: finals won in it */ dots?: number;
  /** seconds since the last picture; 0 while time stands still (the picture still settles and sharpens) */
  dt: number;
  camera: {
    pos: Vec3; right: Vec3; up: Vec3; /** unit vector pointing backwards, away from what is looked at */ back: Vec3;
    /** vertical field of view, radians */ fov: number; near: number; mode: CameraMode;
    /** the view has jumped (other camera, car reset): earlier pictures must not be blended in */ cut: boolean;
  };
  /** the car as it should be seen now, already smoothed between two physics steps; null = no car */
  car: VehicleState | null;
  /** best run so far, drawn as a see-through car; null = none */
  ghost: CarPose | null;
  /** What is coming down the fourth hill. Also set during replays. */
  cheese?: import('./shared/cheese.ts').CheeseFrame;
  /** the lamps and boards of the drag strip, in the film too */ strip?: StripView;
  /** The rider stays at the point of the fall while the bike goes back down. */
  hill?: StageSpec['hill'];
  /** Where the back tyre got to on the best climb to date. Stable for the whole run. */
  hillMark?: { x: number; s: number; height: number } | null;
  /** the other player's car, solid and real */
  rival?: RivalFrame | null;
  /** a van on the verge, neither a competitor nor a source of race sounds */ parked?: RivalFrame | null;
  /** and the rest of the field on a circuit */ others?: readonly RivalFrame[];
  /** somebody who comes past and is none of our cars (src/game/passer.ts) */ passer?: VehicleState | null; /** the one who lies wrecked elsewhere is driving this car: there is no wreck */ unwrecked?: boolean; /** the huge van of Dust Run is one of our cars and drawn as `parked`: no stand-in is needed for it */ modelled?: boolean;
  lights: { head: boolean; brake: boolean; reverse: boolean; /** it is in front of all the others on a circuit: a taxi lights the lamp on its roof */ lead?: boolean; /** how much of their light the head lamps give, when it is not all of it */ power?: number };
  /** what this car does not have, by the beginning of its name in the model: 'wing', 'lamps', 'flap' */ bare?: readonly string[];
  /** old bruises nobody has paid for: 0 none .. 1 a wreck; below zero they are on its left */ battered?: number;
  /** blue smoke from the exhaust and steam from the bonnet, 0..1 */ fumes?: readonly [number, number];
  /** A front wheel at the lip or a fall brings the people on a bank to their feet. */
  cheering?: boolean;
  /** the horn is sounding: spectators wave and jump */
  horn: boolean;
  /** seconds since a flower was thrown to this driver */ rose?: number;
  /** what happened since the last picture: dust, splashes, sparks, loosened panels */
  events: readonly SimEvent[];
  /** photo mode and replays: focus distance in metres and f-number; null = everything sharp */
  lens: { focus: number; fstop: number } | null;
  /** stops brighter (+) or darker (-) */
  exposure: number;
  /** a PhotoFilter of the interface: 'none', 'slide', ... */
  filter: string;
  /** the car should stand there with its doors up */
  doors: boolean;
  /** the tyres on the car, and whether the player picked them: those wear a ring in the colour of their kind */
  tyres: TyreId; ringed: boolean;
  /** The rolling clock in the cabin, metres since new in a private car. */
  odometer?: number;
  /** rpm where the engine stops, for the red of the rev counter; without it: as it is painted */ limit?: number;
  /** L-plates on: nobody has a licence yet */ learner?: boolean;
  /** nobody sits beside the driver: that is the rule in rallycross. A seat that can be taken out is not there either */ alone?: boolean;
  /** the co-driver is on board: on a motorbike that is somebody on the back, on every one in the picture */ pillion?: boolean;
  /** seconds since the clock started for this run; 0 before that and in the menus */ begun?: number;
  /** in a replay: where on the tape we are, and the car at any other moment of it. What lies beside the road is worked out from there, so that one can jump about */
  reel?: Reel | null;
  /** How much coloured smoke and paper to throw at the finish in the square. Zero elsewhere. */ salute?: number;
}
/** What the drag strip shows; in each pair our lane comes first. */
export interface StripView {
  /** what the player sits in */ car: CarId;
  /** which of its lines they race to, 0..2 */ line: number;
  /** the start lights: 0 dark, 1 in place, 2 to 4 amber, 5 green, 6 red */ lamp: [number, number];
  /** seconds; below zero: dark */ clock: [number, number]; /** over the line, in the player's units; 0: not there yet */ speed: [number, number];
  /** 1 we are first, -1 they are, 0 nobody yet */ won: number;
}
export interface Reel {
  /** The other driver in this race, never a personal ghost. */
  rival?: { sampleCar(time: number, out: VehicleState): CarId | null } | null;
  time: number; readonly duration: number; sample(time: number, out: VehicleState): unknown;
  /** Back on the road repairs the car. The first event after each repair, in tape order. */
  readonly repairs?: readonly { time: number; first: number }[];
  /** To put what has already landed back in its place after winding through a throw. */
  readonly events?: readonly { time: number; event: SimEvent }[];
}

/** a sound of something light that was knocked over or has just come down; the names are those in assets/audio/effects.json */
export interface Thud { what: 'fence' | 'straw' | 'board' | 'pole' | 'tape' | 'dropwood' | 'dropboard' | 'dropstraw'; /** m/s */ speed: number; pos: Vec3 }

/** The graphics side as the game sees it: `createWorld(canvas)` in src/gfx/index.ts. */
export interface WorldView {
  /** things every stage needs: the car, shared pictures, shaders. Once, at start-up. */
  prepare(progress: (done: number, label: string) => void): Promise<void>;
  /** This stage will be loaded next: its files set off while its road is still being made. `instead`: the one being loaded now is no longer wanted; its `load` fails soon. null: the one that is there will do */
  expect(spec: StageSpec | null, instead: boolean): void;
  /** the stages after this one, up to the first in another place: brings their files near while the line has nothing better to do */
  fetchNext(specs: StageSpec[]): void;
  /** swap to another stage; the old one stays on screen until the new one is ready */
  load(stage: StageData, ground: Ground, progress: (done: number, label: string) => void): Promise<void>;
  /** quality, resolution, livery ...; cheap to call at any time */
  apply(settings: Settings): void;
  /** resolves once the car chosen in the settings stands there; until then the one before is shown. `whole`: with its fine shape, for sitting in it */
  carReady(whole?: boolean): Promise<void>;
  /** brings the other cars over the line ahead of time, for whoever opens the garage */
  fetchCars(): void;
  /** clean, undamaged car, no tyre marks, no dust in the air. `again`: a new run, so whatever was knocked over stands again */
  resetCar(again?: boolean): void;
  /** on a circuit: whether what shuts the longer way stands there (`shut` in StageData). After `load` it does not */
  shut(it: boolean): void;
  /** what was knocked over or came down beside the road in the last picture */
  readonly thuds: readonly Thud[];
  /** the car alone in the garage, clean and whole, whether a stage is loaded, loading or being driven; false while there is no car to show yet */
  garage(scene: SceneFrame): boolean;
  /** the car that is really there: another than the chosen one for the moment it takes to bring that in */
  readonly standing: CarId | null;
  /** the other player's car, for the race that is being loaded: resolves when it can be shown. null: there is none any more */
  rival(look: Pick<RivalFrame, 'id' | 'livery' | 'metal' | 'mate'> | null): Promise<void>;
  /** a whole field; says for each of them whether it is there to be seen */
  rivals(looks: readonly Pick<RivalFrame, 'id' | 'livery' | 'metal'>[]): Promise<boolean[]>;
  /** that car can be drawn. When it could not be fetched it is asked for again now and then */
  readonly company: boolean;
  /** the car on the road when it is another than the one chosen in the settings (that one waits for the next start); null = the chosen one */
  drive(car: CarId | null, shelf?: boolean, race?: Livery): void;
  /** size of the canvas in real pixels */
  resize(width: number, height: number): void;
  /** instead of `frame` while the page runs but nothing is drawn: shows how fast the screen itself is */
  idle(): void;
  frame(scene: SceneFrame): void;
  /** resolves once the card has finished every picture so far: the first of a stage can take it a second */
  settled(): Promise<void>;
  /** the picture as it stands, as a PNG */
  snapshot(): Promise<Blob | null>;
  /** how loud the second sound of this place is at the camera, 0..1 */
  readonly heard: number;
  /** smoothed picture rate the card manages, and the resolution scale in use (for a small display in the options) */
  readonly stats: { fps: number; scale: number };
}
