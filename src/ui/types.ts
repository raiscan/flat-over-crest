/**
 * The agreement between the interface (src/ui) and the game (src/game).
 *
 *   const ui = createUI(root, host);      // root: an empty element lying over the canvas, filling the window
 *   await ui.ready;                       // fonts are in; the title screen is showing
 *
 * WHO CHANGES THE SCREEN
 *  - The interface owns everything the player does with menus: title -> menu -> stages / random / garage / options /
 *    howto, pause, photo mode, the buttons on the results screen and the replay bar. It tells the host what was chosen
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

import type {
  AssistLevel, CameraMode, PaceNote, PlaceId, Settings, StageSpec, SurfaceId, UiSound,
} from '../contracts.ts';

// ---------------------------------------------------------------------------------------------- input

export type NavInput = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'start' | 'tabL' | 'tabR';

/** Which device the player used last. Button prompts follow it. Mouse and touch are noticed by the interface itself. */
export type InputDevice = 'keyboard' | 'gamepad' | 'mouse' | 'touch';

export type UIScreen =
  | 'title' | 'who' | 'menu' | 'stages' | 'random' | 'garage' | 'options' | 'howto'
  | 'loading' | 'drive' | 'pause' | 'results' | 'replay' | 'photo';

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
  /** best time in seconds, penalties included */
  best: number;
  medal: Medal | null;
  /** times at the split points on the best run, then the finish time */
  splits: number[];
}

/** Everything the HUD needs for one run. Given once, when the stage has been generated. */
export interface RaceInfo {
  spec: StageSpec;
  preview: StagePreview;
  notes: PaceNote[];
  record: StageRecord | null;
  ghost: boolean;
}

export interface StartOptions {
  ghost: boolean;
}

// ---------------------------------------------------------------------------------------------- driving

/**
 * One frame of driving, for the HUD. The host keeps ONE object and changes its fields; the interface copies nothing
 * and allocates nothing.
 */
export interface HudFrame {
  /** m/s along the car's nose (the interface converts to the chosen units) */
  speed: number;
  /** -1 reverse, 0 neutral, 1..6 */
  gear: number;
  rpm: number;
  /** where the red band begins, and the end of the scale. Pass 0 for either and the interface works it out from the chosen car:
   *  the scale ends at CAR_SPEC[settings.car].limit and the last tenth of it is red */
  rpmRedline: number;
  rpmMax: number;
  /** true while the shift light should be lit (change up now) */
  shiftLight: boolean;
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
}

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
}

// ---------------------------------------------------------------------------------------------- results, replay, photo

export interface ResultsData {
  spec: StageSpec;
  /** final time in seconds, penalties included */
  time: number;
  penalty: number;
  medal: Medal | null;
  medals: { gold: number; silver: number; bronze: number };
  /** one row per split point and a last one for the finish */
  splits: { time: number; delta: number }[];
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

export interface UIHost {
  /** the fixed stages, two per place, in playing order */
  readonly stages: StageSpec[];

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
  record(stageId: string): StageRecord | null;
  resetProgress(): void;

  /** The player chose to drive. The host answers with ui.go('loading', { spec }). */
  startStage(spec: StageSpec, options: StartOptions): void;
  /** from the pause menu or results: same stage again */
  retry(): void;
  /** leave the stage; the host answers with ui.go('menu') */
  quit(): void;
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

  /** garage: sound the horn of the chosen car */
  honk?(): void;
  /** interface sounds; the host passes them to the audio part */
  sound(sound: UiSound): void;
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
  /** the player used this device for something other than navigation (for example drove with the controller) */
  setDevice(device: InputDevice): void;

  /** move to a screen. 'loading' needs `{ spec }`, 'results' needs a ResultsData; the others need nothing. */
  go(screen: 'loading', data: { spec: StageSpec }): void;
  go(screen: 'results', data: ResultsData): void;
  go(screen: Exclude<UIScreen, 'loading' | 'results'>): void;

  /** `done` 0..1, `label` from the generator ("Laying the road", "Planting the forest" ...) */
  loadingProgress(done: number, label: string): void;
  /** the stage exists: the HUD takes its notes, profile and record. Call before go('drive'). */
  stageReady(info: RaceInfo): void;

  /** every frame while the screen is 'drive' (also during the countdown). Cheap: touches the page only on changes. */
  hud(frame: HudFrame): void;
  split(event: SplitEvent): void;
  /** `reason` in a few plain words, for example 'Jump start' or 'Car reset' */
  penalty(seconds: number, reason: string): void;
  /** every frame while the screen is 'replay' */
  replay(frame: ReplayFrame): void;

  /** the film behind the menus is still on its way: show a photograph of this stage and how far it is (0..1). null: the film runs */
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
  /** straight from the wheel to photo mode; does nothing on any other screen */
  photo(): void;
  /** a small passing message at the bottom, for example 'Picture saved' */
  toast(text: string): void;

  dispose(): void;
}

export type { AssistLevel, CameraMode };
