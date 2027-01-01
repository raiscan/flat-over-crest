/**
 * The agreement between the interface (src/ui) and the game (src/game).
 *
 *   const ui = createUI(root, host);      // root: an empty element lying over the canvas, filling the window
 *   await ui.ready;                       // fonts are in; the title screen is showing
 *
 * WHO CHANGES THE SCREEN
 *  - The interface owns the menus, including the garage and hill picker under Race. It also owns pause,
 *    photo mode, the buttons on the results screen and the replay bar. It tells the host what was chosen
 *    through the `UIHost` methods, and reports every change of screen through `host.screenChanged`.
 *  - The host owns everything the race does: after `host.startStage(...)` it calls
 *        ui.go('loading', { spec })  ->  ui.loadingProgress(...)  ->  ui.stageReady(info)
 *        ui.go('drive')              (the countdown is part of 'drive': it follows HudFrame.countdown)
 *        ui.split(...) / ui.penalty(...) while driving, ui.hud(frame) every frame
 *        ui.go('results', results)   when the car has crossed the line
 *        ui.go('replay')             after host.watchReplay(), then ui.replay(frame) every frame
 *        ui.go('menu')               after host.quit()
 *  - The host forwards ALL navigation input to `ui.nav`, whatever the screen. While driving the interface only listens
 *    to 'start' (pause). Driving controls never pass through the interface, except the touch controls (`ui.touch`).
 *  - The simulation should stand still whenever `ui.screen` is 'pause' or 'photo' (see `screenChanged`).
 *
 * SOUND: the interface calls `host.sound` itself, so the host must not play these a second time:
 *    'move' 'select' 'back' in menus; 'count' for each start lamp and 'go' when they turn green (from HudFrame.countdown);
 *    'split' in ui.split(); 'penalty' in ui.penalty(); 'finish' / 'medal' / 'record' when results appear; 'shutter' in photo mode.
 *
 * REPLAY: "Done" on the replay bar sends host.replay({ type: 'exit' }) and the interface goes back to its results screen
 * by itself (it kept the ResultsData). PHOTO: `host.photo` is called on every change and once with `clean: true` just
 * before `host.photoShoot()`, so the picture has no interface in it.
 *
 * THE ROOT: `createUI` gives `root` the class `foc` (position absolute, inset 0, pointer-events none). Menu screens take
 * pointer events; while driving only the touch controls do, so the canvas below still gets the mouse.
 * FILES: fonts come through `fetchBytes('ui/...')` of src/shared/files.ts. Styles are one <style id="foc-ui-style">.
 */

import type { GuestState } from '../net/guest.ts';
import type {
  CameraMode, CarId, CoDriverId, GarageBike, HornKind, Livery, PaceNote, PlaceId, Settings, ShedCar, StageData, StageSpec, SurfaceId, UiSound, Vehicle, VehicleState,
} from '../contracts.ts';
import type { Escape, Survive } from '../game/survive.ts';
import type { Tally, Board } from '../game/chain.ts';
import type { Bike } from '../shared/bikes.ts';
import type { HillBook, HillResult } from '../game/climb.ts';
import type { HillBike } from '../sim/climb.ts';
import type { Rose, Shed } from '../game/shed.ts';
import type { Kind, Privateer, PrivateerResults } from '../game/privateer.ts';
import type { CareerResults, Level, Run } from '../shared/career.ts';
import type { Motor } from '../shared/privateer/motor.ts';
import type { CupId, Grade, Reward, Thing } from '../shared/prizes.ts';
import type { RwcResults } from '../shared/rwc.ts';
import type { DustResults, DustRow } from '../shared/dust.ts';
import type { DustRun } from '../game/dust.ts';
import type { DragBook, DragCard, FuelBook, Opponent } from '../game/drag.ts';
import type { StripRace } from '../game/strip.ts';
import type { Bench, Strain } from '../sim/workshop.ts';

// ---------------------------------------------------------------------------------------------- input

export type NavInput = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'start' | 'tabL' | 'tabR' | 'way';

/** Which device the player used last. Button prompts follow it. Mouse and touch are noticed by the interface itself. */
export type InputDevice = 'keyboard' | 'gamepad' | 'mouse' | 'touch';

export type UIScreen =
  | 'title' | 'who' | 'menu' | 'race' | 'hills' | 'strips' | 'tracks' | 'stages' | 'random' | 'ready' | 'garage' | 'shed' | 'setup' | 'stickers' | 'shop' | 'cups' | 'prize' | 'present' | 'options' | 'howto' | 'pad' | 'help'
  | 'career' | 'privateer' | 'rwc' | 'rxwc' | 'dust' | 'together' | 'lobby' | 'loading' | 'drive' | 'pause' | 'results' | 'hillScore' | 'slip' | 'replay' | 'photo';

/** what is written on a controller's buttons: letters; a cross, a circle, a square, a triangle (`older`: the same, with another word beside them); letters the other way round; nothing we know */
export type PadSigns = 'letters' | 'shapes' | 'older' | 'turned' | 'plain';
/** what a controller can do, in the order in which the game asks for it when it is shown a new one. `hand` is the handbrake, and OK in the menus */
export const PAD_MOVES = ['left', 'right', 'go', 'brake', 'hand', 'back', 'up', 'down', 'gearUp', 'gearDown', 'horn', 'look', 'camera', 'road', 'menu'] as const;
export type PadMove = (typeof PAD_MOVES)[number];

/** the controller that was touched last, for the page that shows it */
export interface PadView {
  /** 'none': the browser has shown us none; 'barred': it does not let this page see any; 'new': the game cannot read this one yet */
  state: 'none' | 'barred' | 'new' | 'known';
  /** as its maker calls it */ name: string;
  /** what the browser says about it, line by line, for whoever has to find a fault */ detail: string[];
  signs: PadSigns;
  /** the players have shown it to the game, or changed something about it */ own: boolean;
  /** a steering wheel: no dead middle */ wheel: boolean;
  /** -1 left .. +1 right */ steer: number; go: number; brake: number;
  making(move: PadMove): boolean;
  /** false: nothing on it does this. During a lesson: it has been shown this already */ knows(move: PadMove): boolean;
  /** what it is to be shown now; null: nobody is showing it anything */ asks: PadMove | null;
  /** it has seen something: now let go */ heard: boolean;
  /** what was just shown does this already */ taken: PadMove | null;
}
export interface PadHost {
  view(): PadView;
  /** begin to show it everything, or stop: then nothing changes */
  teach(on: boolean): void;
  skip(): void;
  forget(): void;
  signs(kind: PadSigns): void;
  wheel(on: boolean): void;
}

// ---------------------------------------------------------------------------------------------- stage data for the interface

export type Medal = 'gold' | 'silver' | 'bronze';

/**
 * A light picture of a stage, for the route map and the height profile. It may come from the generator's road pass only
 * (no terrain needed). Samples are evenly spaced along the road from the start line (first) to the finish line (last);
 * any number from about 100 to 2000.
 */
export interface StagePreview {
  /** metres, start line to finish line */
  length: number;
  /** world x and z of each sample (two numbers each) */
  xz: Float32Array;
  /** road height in metres at each sample */
  y: Float32Array;
  /** the running surfaces, most common first (one to three) */
  surfaces: SurfaceId[];
  /** 0 = not known yet */
  medals: { gold: number; silver: number; bronze: number };
  /** road positions (metres) of the split points, without the finish */
  splits: number[];
}

/** What the player has done on a stage so far. Kept by the host. */
export interface StageRecord {
  /** best time in seconds, penalties included. In the menus NaN: driven, but not yet with the cars as they are set (Settings.real) */
  best: number;
  medal: Medal | null;
  /** what it took to win platinum here; only there once it is won. It counts as gold everywhere */ platinum?: number; /** and whether somebody has won it here without fans under the car. Not said: from before there were any */ fair?: boolean;
  /** times at the split points on the best run, then the finish time */
  splits: number[];
}

/** Everything the HUD needs for one run. Given once, when the stage has been generated. */
export interface RaceInfo {
  body?: string;
  /** One visit to the club. */
  practice?: import('../game/practice.ts').Practice;
  /** The car at the start. A different car selected during a pause waits until the next run. */
  /** Samples of the two ways round the lap or the one way down the hill. */
  roads?: Pick<StageData, 'road' | 'once' | 'joker'>;
  dials?: { car: CarId; year?: number; top: number; high: number; red: number; night: boolean; out: number; back: number; blown: boolean; odometer?: number; running?: number };
  spec: StageSpec;
  preview: StagePreview;
  notes: PaceNote[];
  record: StageRecord | null;
  ghost: boolean;
  /** against another player, who is called this: the gap is to them, nothing can be stopped or started again */
  rival?: string;
  /** against a car that the computer drives: the gap is to this one */
  against?: string;
}

/** one of those who play together, for the page they meet on */
export interface PartySide {
  /** out of our own list: nobody can write one */ name: string;
  me: boolean; host: boolean;
  car: CarId; body?: string;
  /** false while the line to them is broken */ here: boolean;
  ready: boolean;
  /** seconds, in the race before */ time: number | null;
  /** gave up, or was not in it */ out: boolean;
  /** was in it, and gave up */ stopped?: boolean;
  wins: number;
}
export interface PartyView {
  /** the line to the host; 'full': all places are taken; 'build': they play another build; 'left': there is no host any more; 'silent': there never was an answer */ line: GuestState;
  /** we are the host */ hosting: boolean;
  me: PartySide | null; others: PartySide[];
  /** how many places there are */ seats: number;
  road: StageSpec | null;
  /** with real cars: the host has them on */ real: boolean;
  phase: 'lobby' | 'loading' | 'race';
  /** who won the race before; null: open, a dead heat, or there was none */ won: PartySide | null;
  /** ours */ name: string;
  /** which build we play, as in the page (shared/build.ts); empty: nobody knows */ build: string;
  theirBuild: string;
  /** the games in the house, while the list is looked at */ games: PartyGame[];
}
export interface PartyGame { id: string; /** the host's */ name: string; road: string; players: number; seats: number; build: string; /** the same as ours */ same: boolean; driving: boolean }
export interface PartyUI {
  view(): PartyView;
  /** looks for games, or no longer */ look(on: boolean): void;
  newName(): void;
  host(): void;
  join(id: string): void;
  leave(): void;
  ready(on: boolean): void;
  /** the host's */ pick(spec: StageSpec): void;
  /** the race behind the page has been looked at long enough: back into the hall */
  rest(): void;
}

export interface StartOptions {
  /** Start on the summit after winning the climb. */ down?: boolean;
  /** on the drag strip: who comes to the other lane */ strip?: Opponent;
  /** Borrowed or chosen for this climb. The garage selection stays as it was. */ bike?: Bike;
  ghost: boolean;
  /** On loan for one visit to the ring. */ arena?: CarId; arenaLook?: Livery;
  /** the test or rally of the career this is driven for */ career?: string;
  /** the event of the career for grown-ups that is under way */ privateer?: boolean;
  /** against a car that the computer drives: the name of whoever sits in it (src/shared/foes.ts) */ against?: string;
  /** a road of the RWC: the number of the season it is driven for */ rwc?: number;
  /** a circuit of the RXWC, in the same way */ rxwc?: number;
  /** a stage of Dust Run: the number of the journey */ dust?: number;
  /** on a circuit: the heat, or the final with the place on the grid that the heat has brought, from 1 */ cross?: { heat: boolean; grid: number; /** brought by something out of the shed */ fun?: boolean };
}

// ---------------------------------------------------------------------------------------------- driving

/**
 * One frame of driving, for the HUD. The host keeps ONE object and changes its fields; the interface copies nothing
 * and allocates nothing.
 */
export interface HudFrame {
  ring?: Board;
  dodge?: Survive;
  climb?: Pick<HillBike, 'id' | 'height' | 'time' | 'hill' | 'end' | 'started' | 'down'> & { ease?: boolean; markS?: number };
  climbTry?: number;
  /** on the drag strip: both lanes with their lights, borrowed like the poses */ strip?: StripRace;
  /** m/s along the car's nose (the interface converts to the chosen units) */
  speed: number;
  /** -1 reverse, 0 neutral, 1..6 */
  gear: number;
  rpm: number;
  /** where the red band begins, and the end of the scale. Pass 0 for either and the interface works it out from the chosen car:
   *  the first whole thousand above the limiter, with red from 600 rpm before it. Privateer passes the fitted limit for red. */
  rpmRedline: number;
  rpmMax: number;
  /** true while the shift light should be lit (change up now) */
  shiftLight: boolean;
  /** an electric car: what its motors do, 1 all they have .. -1 all they can put back into the battery; the bar shows this instead of the revs */
  power?: number;
  /** At the wheels, negative while charging. Unlike pedal demand, zero when the wheels are still. */
  kw?: number;
  cockpit?: boolean;
  /** Metres actually travelled, including reversing, excluding any recovery back to the road. */
  trip?: number;
  /** References are borrowed for this frame. No poses are copied for a map or a warning light. */
  /** The switch for steering at the back is on. */ rear?: boolean;
  /** Number of presses of the trick button on this run. */ presses?: number; /** Who rides on the board on this run. */ mate?: CoDriverId;
  pose?: VehicleState; aids?: Vehicle['gauges']; strain?: Strain; lamps?: boolean;
  others?: readonly { readonly car: VehicleState }[];
  /** what the fans are set to, 0 (off), 0.7 .. 1; undefined: a car without a dial for them */
  fan?: number;
  /** stage time in seconds, penalties included; 0 before the start */
  time: number;
  /**
   * seconds until the start: 5 .. 0 while the lights count down, then 0 or less (negative = seconds since "go", used to
   * fade the lights away). Give -10 or less when no countdown should be shown.
   */
  countdown: number;
  /** road position in metres from the start line */
  s: number;
  /** total penalty so far, seconds */
  penalty: number;
  wrongWay: boolean;
  /** the car is stuck or far off the road: show how to reset */
  resetPrompt: boolean;
  /** show the "photo" hint (quiet moment, good view) */
  photoHint: boolean;
  /** seconds ahead (negative) or behind (positive) the ghost right now; NaN when there is no ghost */
  ghostGap: number;
  /** road position of the ghost in metres; NaN when there is none */
  ghostS: number;
  /** on a circuit: the place one is in just now, the lap, and whether the longer way has been taken */
  race?: { place: number; of: number; lap: number; laps: number; /** taken or not; null: there is none in a heat */ joker: boolean | null } | null;
}
/** how a race on a circuit ended: the player's place, and everybody in order */
export interface Standing { /** only the heat: no medal yet, but the place on the grid */ heat: boolean; place: number; table: { name: string; time: number; you: boolean }[] }

/** A split point or the finish has been passed. */
export interface SplitEvent {
  /** 0-based; the finish has index = number of splits */
  index: number;
  finish: boolean;
  /** stage time at the point */
  time: number;
  /** seconds against `against`: negative is faster (green), positive slower (red); NaN = nothing to compare with */
  delta: number;
  against: 'best' | Medal | 'none';
  /** in a rally of the career: one's place among the eight here */ place?: number;
}

/**
 * Written by the touch controls, read by the host every frame. `active` is true once the player has touched the
 * driving controls and until another device is used.
 */
export interface TouchControls {
  active: boolean;
  /** -1 left .. +1 right */
  steer: number;
  throttle: number;
  brake: number;
  handbrake: number;
  horn: boolean;
  hornTap?: boolean; rearTap?: boolean; lookBack?: boolean;
}

// ---------------------------------------------------------------------------------------------- results, replay, photo

/** how well this car was driven, against times of its own (src/game/carmedals.ts) */
export interface CarMedal {
  car: CarId;
  /** for this run, and the best this car has here now */ medal: Medal | null; best: Medal | null;
  medals: { gold: number; silver: number; bronze: number };
  /** what the better medal has brought */ coins: number;
  /** the last of its gold medals: it may wear the golden sticker now */ golden: boolean;
}

export interface ResultsData {
  ring?: Tally & { best: number };
  dodge?: Escape;
  /** the first medal here has opened the other way */ opened?: StageSpec;
  /** The shed keeps its own figures. Anybody out for a drive can find a new machine. */
  shed?: { car: ShedCar; jet?: true; before: number | null; counts: Record<string, number> };
  /** a motorbike: its own best time so far and what its horn did, beside the medal */ bike?: { car: ShedCar | GarageBike; before: number | null; counts: Record<string, number> };
  found?: ShedCar[];
  rose?: Rose;
  spec: StageSpec;
  /** final time in seconds, penalties included */
  time: number;
  penalty: number;
  medal: Medal | null;
  medals: { gold: number; silver: number; bronze: number };
  /** one row per split point and a last one for the finish */
  splits: { time: number; delta: number }[];
  /** the car's own medal; null where there are none */ car?: CarMedal | null;
  /** seven other times on the road up the mountain */ ascent?: { car: CarId; board: DustRow[] };
  /** a race on a circuit: the medal is for the place then, not for the time */ standing?: Standing | null;
  /** the time for platinum, once somebody has won it here; `first`: just now */ platinum?: { time: number; first: boolean };
  /** what the deltas were measured against */
  against: 'best' | Medal | 'none';
  /** the best time BEFORE this run, or null on a first run */
  previousBest: number | null;
  /** this run is a new best time */
  record: boolean;
  /** top speed in m/s and longest jump in metres, for the small print (0 = leave out) */
  topSpeed: number;
  longestJump: number;
  /** the stage "Next stage" leads to, or null when there is none */
  next: StageSpec | null;
  /** the coins this run has brought, and what came with them */
  reward: Reward | null;
  /** it was a race: against whom, whether they were beaten, and the seconds between the two */
  rival?: { name: string; won: boolean; by: number } | null;
  /** it was driven for the career, which has a page of its own for it */
  career?: CareerResults;
  /** the same for the career for grown-ups */
  privateer?: PrivateerResults;
  /** a stage of Dust Run */ dust?: DustResults;
  /** a road of the RWC, which counts like any other as well */ rwc?: RwcResults; /** and a final of the RXWC */ rxwc?: RwcResults; /** the championship it was driven for, also when it counts for nothing yet */ cup?: 'rxwc';
}

/** One frame of the replay, for the replay bar. Same rule as HudFrame: one object, no allocation. */
export interface ReplayFrame {
  time: number;
  duration: number;
  playing: boolean;
  /** 0.25, 0.5, 1, 2, 4 */
  speed: number;
  /** name to show, for example 'Trackside' or 'Chase' */
  cameraName: string;
}

export type ReplayCommand =
  | { type: 'toggle' }
  | { type: 'speed'; value: number }
  | { type: 'seek'; time: number }
  | { type: 'step'; seconds: number }
  | { type: 'camera'; step: 1 | -1 }
  | { type: 'exit' };

export const PHOTO_FILTERS = ['none', 'slide', 'evening', 'cold', 'mono', 'faded'] as const;
export type PhotoFilter = (typeof PHOTO_FILTERS)[number];

export interface PhotoParams {
  /** 35 mm equivalent focal length, 14 .. 200 */
  focal: number;
  /** f-number, 1.4 .. 16 */
  aperture: number;
  /** stops, -2 .. +2 */
  exposure: number;
  filter: PhotoFilter;
  /** the interface has hidden itself; only the picture is on screen */
  clean: boolean;
}

// ---------------------------------------------------------------------------------------------- the host

/** What the player has: coins, cups, and what was won or bought. The numbers follow by themselves. */
export interface PurseView {
  readonly coins: number;
  readonly cups: Readonly<Record<CupId, Grade>>;
  /** true for everything that belongs to everybody, too */
  has(thing: Thing): boolean;
  /** a truck that stands in the garage with a padlock and a price, now that its class is open */
  offers(car: CarId): boolean;
  /** a car that nobody has yet and somebody tries today */ readonly loan?: CarId | null;
  /** pays for it; false: there are not enough coins */
  buy(thing: Thing): boolean;
  /** cars that were won and that nobody has unwrapped yet */
  readonly fresh: readonly CarId[];
  unwrapped(car: CarId): void;
  roses?(): void;
  /** coins in a box, once at Christmas; 0: there is none */ gift?(): number;
  /** opens it and answers with what was in it */ unwrapGift?(): number;
  /** a hundred coins for the asking: only on the page where new things are tried first */ readonly lend?: (() => void) | undefined;
  /** there, too: the secret cars, which are not to be had for coins */ readonly spoil?: (() => void) | undefined;
}

/** The career, as its pages see it. Ids are those of src/shared/career.ts. */
export interface CareerView {
  /** medal of a test, colour of a cup */ grade(id: string): Grade;
  /** may be driven now */ open(id: string): boolean;
  /** all four tests passed */ licensed(level: Level): boolean;
  /** what comes next */ readonly next: string;
  /** the rally that is under way, with the roads driven so far */ readonly on: { id: string; runs: readonly Run[] } | null;
  /** somebody has been here before, and has the banger */ readonly begun: boolean;
  /** the car of the normal rally while its owner is in the career; null: they are not */ readonly away: CarId | null;
  /** the cars that may be driven here */ cars(): CarId[];
  /** through its door and out again: puts the right car in the garage */ enter(): void; leave(): void;
  /** drives a test, or the road a rally is on; the host answers as to startStage */ start(id: string): void;
}

/** the career for grown-ups (src/game/privateer.ts). It has the Career door of the main menu while it is on */
export interface PrivateerView {
  opening?(): void;
  /** the car in the garage is one of this career, not the one of the normal game */ readonly inside?: boolean;
  /** no more tries on this hill: the best one counts */ handIn?(): void;
  readonly on: boolean;
  /** the run on the road is one of its events: it is driven once, there is no second start */ readonly driving: boolean;
  /** what is given up by leaving the road now; null: the clock has not started, and the starter waits */ readonly lost: Kind | null;
  /** money, cars, events: all of it, and everything one can do with it */ readonly book: Privateer;
  /** switched under Options, Game */ turn(on: boolean): void;
  /** its car stands in the garage; the normal game's waits outside until somebody is back in the main menu */ enter(): void;
  /** back in the main menu */ leave(): void;
  /** this one stands there instead, for example from the paper; null: the privateer's own */ show(m: Motor | null, windowReady?: (ready: boolean) => void, neighbours?: CarId[]): void;
  /** Centre the part on the ramp. With a build, let it run up to the limit on the rollers. */
  bay?(look: import('../game/showroom.ts').Bay, run?: import('../sim/tuning.ts').Tuning): void;
  /** drives the road the event is on; the host answers as to startStage */ drive(): void;
  /** A visit to the test track costs nothing and never starts an event. */
  practise?(test?: string): void;
  /** power, weight, gear change, 0 to 100 and back, measured by driving it */ bench(m: Motor): Bench;
}

/** the RWC or the RXWC (src/shared/rwc.ts): how far the season is, and everything one can do with it */
export interface RwcView {
  /** in the order in which they are driven */ readonly roads: readonly StageSpec[];
  /** the season under way: its car, and the time for every road that is done; null: none */ readonly on: { car: CarId; times: Readonly<Record<string, number>> } | null;
  /** the road that comes now */ readonly next: StageSpec | null;
  /** the number of this season, for StartOptions */ readonly count: number;
  /** seasons won, and the last of them */ readonly won: number; readonly last: { car: CarId; time: number } | null;
  begin(car: CarId): boolean; giveUp(): void;
  /** through its door: looks what another window has done, and puts the car of the season in the garage */ enter(): void;
}

/** Dust Run (src/shared/dust.ts): how far the journey is, and everything one can do with it */
export interface DustView extends Pick<DustRun, 'roads' | 'on' | 'next' | 'again' | 'over' | 'count' | 'marks' | 'best' | 'arrived' | 'roadsOpen' | 'trucksEarned' | 'opens' | 'rows' | 'begin' | 'giveUp'> { /** through its door: looks what another window has done, and puts the machine of the journey in the garage */ enter(): void }

export interface UIHost {
  /** the fixed stages, two per place, in playing order */
  readonly stages: StageSpec[];
  /** the rallycross circuits */ readonly tracks: StageSpec[];

  getSettings(): Settings;
  /**
   * The player changed something (options, garage). Called on every change, so the 3D picture follows live. The host
   * applies and saves it. The interface always passes a new object.
   */
  setSettings(next: Settings): void;

  /** same as `randomStage` of src/stage */
  randomStage(seedText: string, place?: PlaceId, length?: number, difficulty?: number): StageSpec;
  /** Route and profile of a stage, for the stage choice and the loading screen. May take a moment; may reject. */
  preview(spec: StageSpec): Promise<StagePreview>;
  /** the other way if a medal has opened it */ otherWay?(spec: StageSpec): StageSpec | null;
  /** a machine or journey medal when there is no stage medal */ otherMedal?(stageId: string): Medal | null;
  record(stageId: string): StageRecord | null;
  /** the cars' own medals: how many a car has, and whether it has earned the golden sticker */
  medals?: { count(car: CarId): [gold: number, silver: number, bronze: number]; golden(car: CarId): boolean };
  readonly hillBook?: Pick<HillBook, 'best' | 'medal' | 'help' | 'down'>;
  /** the drag strip: the best runs, and the machines the player may know about */ readonly drags?: Pick<DragBook, 'best' | 'medal'>; /** and the evenings with borrowed machines */ readonly fuel?: Pick<FuelBook, 'cup' | 'round'>; /** seconds the player will probably take */ usual?(spec: StageSpec): number; seen?(id: CarId): boolean;
  readonly purse: PurseView;
  readonly shed?: Pick<Shed, 'has' | 'open' | 'last' | 'remember' | 'knocks' | 'splashes' | 'best' | 'tried' | 'rose' | 'roses' | 'pending' | 'cheatRose' | 'uncover'>;
  /** Try one in the shed without changing the car for the next race. */
  machine?(id: CarId | null, red?: boolean, borrowed?: Livery): void;
  ringBest?(): number;
  dodgeBest?(): { trucks: number; roses: number };
  /** On Ready, show the bike for this hill without parking it in the garage. */
  showBike?(id: Bike | null): void;
  reveal?(id: ShedCar): void;
  revealing?(): boolean;
  revealTime?(): number;
  readonly career: CareerView;
  readonly privateer: PrivateerView;
  readonly rwc: RwcView; readonly rxwc: RwcView; readonly dust: DustView;
  resetProgress(): void;

  /** The player chose to drive. The host answers with ui.go('loading', { spec }). */
  startStage(spec: StageSpec, options: StartOptions): void;
  /** after a heat: the final, from the place it has brought */ final(): void;
  /** from the pause menu or results: same stage again */
  retry(): void;
  /** leave the stage; the host answers with ui.go('menu') */
  /** `ready`: not to the menu, but to the page before the next event */ quit(to?: 'shed' | 'ready' | 'stages' | 'random' | 'tracks' | 'hills' | 'strips' | 'menu'): void;
  /** from results: the host shows the replay and calls ui.go('replay') */
  watchReplay(): void;
  replay(command: ReplayCommand): void;
  /** reset the car to the road (touch button; other devices are handled by the host's own input) */
  resetCar(): void;
  /** next driving camera (touch button) */
  nextCamera(): void;

  /** photo mode: the picture should follow these values at once */
  photo(params: PhotoParams): void;
  /** take the picture (the host saves a PNG of the canvas) */
  photoShoot(): void;

  /**
   * The interface moved to another screen. Use it to move the menu camera ('garage': close on the car; 'stages' and
   * 'random': `place` is the place being looked at) and to hold the simulation ('pause', 'photo').
   */
  screenChanged(screen: UIScreen, place: PlaceId | null): void;

  /** garage: doors up or down, on cars that have such doors */
  doors?(open: boolean): void;

  /** set-up page: what the player is choosing just now, for the camera to look at; null: nothing any more */
  fitting?(part: 'tyres' | 'springs' | 'gears' | null): void;
  /** the stage the player will probably drive next: the team fits its tyres */
  ahead?(spec: StageSpec): void;

  /** the car that really stands in the garage: another than the chosen one for the moment it takes to bring that in */
  standing?(): CarId | null;
  /** garage and shop: sound the horn once, the chosen one or this one */
  honk?(kind?: HornKind): void;
  /** garage: somebody holds the button on the screen that revs the engine. The host itself listens to the right trigger and the key R */
  rev?(on: boolean): void;
  /** options: a co-driver says who they are */
  hello?(who: CoDriverId): void;
  /** the share of the screen's dots, each way, that is being drawn right now */
  sharpness?(): number;
  /** read these texts out to somebody who is still learning to read, as far as there are recordings; none: be quiet */
  read?(texts: string[]): void;
  /** interface sounds; the host passes them to the audio part */
  sound(sound: UiSound): void;
  /** playing together at home; null or missing: from here nobody can hear the house */
  party?: PartyUI | null;
  /** the controllers */
  pad?: PadHost;
  /** the first click or key press has happened (unlock the audio) */
  firstGesture(): void;
}

// ---------------------------------------------------------------------------------------------- the interface

export interface GameUI {
  /** resolves when the fonts are loaded and the first screen is drawn */
  readonly ready: Promise<void>;
  readonly screen: UIScreen;
  /** true while a text field has the keyboard: the host should not turn key presses into navigation or driving */
  readonly typing: boolean;
  /** live values of the touch driving controls */
  readonly touch: TouchControls;

  /** navigation from keyboard or controller. `device` says which, so the prompts can follow. */
  nav(input: NavInput, device?: 'keyboard' | 'gamepad'): void;
  /** the player used this device for something other than navigation (for example drove with the controller); `signs`: what its buttons are called */
  setDevice(device: InputDevice, signs?: PadSigns): void;

  /** move to a screen. 'loading' needs `{ spec }`, 'results' needs a ResultsData, 'lobby' takes what a race has just brought; the others need nothing. */
  go(screen: 'loading', data: { spec: StageSpec; /** whoever is raced against */ against?: string; /** on a circuit: the one lap for the place on the grid */ heat?: boolean }): void;
  go(screen: 'results', data: ResultsData): void;
  go(screen: 'hillScore', data: HillResult): void;
  go(screen: 'slip', data: DragCard): void;
  go(screen: 'lobby', earned?: Reward): void;
  go(screen: Exclude<UIScreen, 'loading' | 'results'>): void;

  /** `done` 0..1, `label` from the generator ("Laying the road", "Planting the forest" ...); `leave`: the player may go back from here (host.quit) */
  loadingProgress(done: number, label: string, leave?: boolean): void;
  /** the stage exists: the HUD takes its notes, profile and record. Call before go('drive'). */
  stageReady(info: RaceInfo): void;

  /** every frame while the screen is 'drive' (also during the countdown). Cheap: touches the page only on changes. */
  hud(frame: HudFrame): void;
  split(event: SplitEvent): void;
  /** `reason` in a few plain words, for example 'Jump start' or 'Car reset' */
  penalty(seconds: number, reason: string): void;
  /** every frame while the screen is 'replay' */
  replay(frame: ReplayFrame): void;

  /** the film behind the menus is still on its way: show a photograph of this stage and how far it is (0..1). null: the film runs, or the road of a race is drawn and the loading page may go */
  scenery(stage: string | null, done?: number): void;
  /** the chosen car stands in the garage behind the menus: no photograph over it, scenery or not */
  indoors(on: boolean): void;
  /** the chosen car as it stands in the garage now, for pages on which it is not in sight. `box`: where it is in `source`, 0..1: left, top, right, bottom */
  portrait(source: HTMLCanvasElement, box: readonly number[]): void;
  /** something small is on its way (a car): a moving line at the foot, if it takes longer than half a second. null: it is here */
  waiting(label: string | null): void;

  /** the settings changed outside the interface (for example the camera key): redraw what shows them */
  settingsChanged(): void;
  /** hide or show the whole HUD (a player's choice, or for the host's own screenshots) */
  setHudVisible(visible: boolean): void;
  /** the drag strip: the other one is home as well */
  slipChanged(): void;
  /** something has changed about playing together (UIHost.party.view()) */
  partyChanged(): void;
  /** straight from the wheel to photo mode; does nothing on any other screen */
  photo(): void;
  /** a small passing message at the bottom, for example 'Picture saved' */
  /** A key arrived or went away in another window. */ shedChanged?(): void;
  found?(id: ShedCar): void;
  ole?(): void;
  toast(text: string): void;

  dispose(): void;
}

export type { CameraMode };
