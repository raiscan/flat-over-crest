import {
  AIDS, CAR_SPEC, Hit, Surface, isDragster, limitOf, liveryOf, type Aids, type AudioFrame, type CarId, type CameraMode, type Controls, type Dragster, type Fit, type Ground, type GroundHit, type Livery, type Reel, type RivalFrame, type SceneFrame,
  type Settings, type ShedCar, type SimEvent, type StageData, type StageSpec, type Vehicle, type VehicleState, type WorldView,
} from '../contracts.ts';
import { createAudio } from '../audio/index.ts';
import { CarModel } from '../gfx/carmodel.ts';
import { createWorld } from '../gfx/index.ts';
import { AIRS } from '../gfx/places.ts';
import { Popup } from '../gfx/popup.ts';
import { NOSE, noseKey } from '../shared/nose.ts';
import { noseTable, noseTimes } from '../shared/ascent-clock.ts';
import { hillById, solo } from '../shared/climb.ts';
import type { Bike } from '../shared/bikes.ts';
import { HillBike, RUN_OUT } from '../sim/climb.ts';
import { flaps, pedalState } from '../shared/secondwind.ts';
import { monster, monsterFrame } from '../shared/monsters.ts';
import { bodyFor, team } from '../gfx/monsters/rack.ts';
import { CO_DRIVER } from '../shared/codrivers.ts';
import { mateOf } from '../shared/onesies.ts';
import { factsOf } from '../shared/places.ts';
import { expect, Overtaken, replaced, tidy } from '../shared/files.ts';
import { LEVELS, ROADS, testOf } from '../shared/career.ts';
import { fitted, oneSet, stripFit } from '../shared/fit.ts';
import { circuitFoes, FOES, foeOf, type Foe } from '../shared/foes.ts';
import { aidsOf, atMost, LEVELS as HELP } from '../shared/help.ts';
import { frameYield, nextPicture, shownOn } from '../shared/card.ts';
import { clamp, lerp, saturate } from '../shared/mathx.ts';
import { bodyOf } from '../shared/privateer/cars.ts';
import { meetingRules } from './grid.ts';
import { CLASSES, STUCK, classOf, reached } from '../shared/privateer/events.ts';
import { BREAKS, TROUBLE, type FaultId } from '../shared/privateer/faults.ts';
import { fitOf, ill, nameOf, travelled, type Motor } from '../shared/privateer/motor.ts';
import { lookOf } from '../shared/privateer/parts.ts';
import { Practice } from './practice.ts';
import { SPARE_MILE, loopAt, pit } from '../shared/privateer/track.ts';
import { aidsFor } from '../shared/privateer/tech.ts';
import { createBot, createVehicle, homeward } from '../sim/index.ts';
import { CEILINGS, bench, createOwned, kilowatts, tuned, type Owned } from '../sim/workshop.ts';
import { Pressure, type Drive } from '../sim/induction.ts';
import { drive, liftOf, TEAM, tuningFor, type Tuning } from '../sim/tuning.ts';
import { EVERY, MEASURED, randomStage, stageById, STAGES, TRACKS } from '../stage/index.ts';
import { LATER, type Later } from '../stage/places.ts';
import { LOOK_ICON } from '../ui/format.ts';
import { toggleFull, watchFull } from '../ui/fullscreen.ts';
import { createUI } from '../ui/index.ts';
import { redOf, topOf } from '../ui/hud/scales.ts';
import type {
  CareerView, DustView, HudFrame, PhotoParams, PrivateerView, RaceInfo, ReplayCommand, ReplayFrame, ResultsData, RwcView, SplitEvent, StartOptions, UIScreen,
} from '../ui/types.ts';
import type { Entry } from '../net/party.ts';
import { Signal } from '../net/wire.ts';
import { SURVIVE } from '../shared/arena-set.ts';
import { BULLS } from './bull.ts';
import { DODGERS, SECONDS, type Survive } from './survive.ts';
import { ArenaRun } from './arena.ts';
import { Best, type Chain } from './chain.ts';
import { CameraRig, DRIVE_CAMERAS, newCamera, type ViewMode } from './camera.ts';
import { CarMedals, openWay, otherMedal } from './carmedals.ts';
import { Career, tractor } from './career.ts';
import { trouble } from '../net/line.ts';
import { Duel } from './duel.ts';
import { FoeDriver, LANE, mercyFor, NEWS, paceFor, steadyPace } from './foe.ts';
import { Verge } from './verge.ts';
import { Field, GRID, formFrom, formOf, temperFor } from './field.ts';
import { Laps } from './laps.ts';
import { heatOf, isShut } from '../stage/circuit.ts';
import { GameInput, neutral } from './input.ts';
import { PadBook } from './pads.ts';
import { keep, putAway } from './keep.ts';
import { Lesson } from './lesson.ts';
import { copyCar, interpolateCar, recharging, RunTape, vehicleState } from './pose.ts';
import { OPENING, Projector, firstVisit } from './opening.ts';
import { Privateer, type OtherLane, type PrivateerResults, type Toll } from './privateer.ts';
import { DustRun } from './dust.ts';
import { DragBook, FAIR, FuelBook, opponent, planFor, type DragCard } from './drag.ts';
import { holdOf, paceOf, StripFoe, StripRace, stripAids, stripTuning, type Rules } from './strip.ts';
import { dragMedals, expected, type Pace } from '../shared/drag.ts';
import { isStrip } from '../shared/strip.ts';
import { coat } from '../shared/topfuel.ts';
import { classOf as dustClass, companion, dustTimes, isLegend, legend, withoutWreck } from '../shared/dust.ts';
import { Season } from './rwc.ts';
import { RXWC } from '../shared/rwc.ts';
import { JUMP, SLOW, forFun, inShed, special } from '../shared/shed.ts';
import { Shed } from './shed.ts';
import { say } from './roses.ts';
import { Purse } from './purse.ts';
import { slideWithBike, tremor } from '../shared/cheese.ts';
import { HillBook, Round, crowd, ribbon } from './climb.ts';
import { Ghost, kept, packGhost, Records } from './records.ts';
import { horn, Passer, VAN, VAN_SHAPE, wreck } from './passer.ts';
import { RUN_UP, Rescue, arrived, offLimits, overEdge, room, stranded, tooHot } from './rescue.ts';
import { Revving } from './revving.ts';
import { Showroom } from './showroom.ts';
import { PLATINUM_PAY, gradeOf, roadMedals, circuitPrizes, secrets, sold } from '../shared/prizes.ts';
import { knownMedals, platinumOf } from './medals.ts';
import { awardMedal, Calls, COUNTDOWN, DAZED, INTRO, lineTime, STEP, makePreview, Welcome, type Remark } from './rules.ts';
import { type LoadedStage, sameStage, Stages } from './stages.ts';

/** pages that show the chosen car in the garage; behind the others lies the landscape */
const HOME = new Set<UIScreen>(['who', 'menu', 'race', 'hills', 'strips', 'tracks', 'career', 'privateer', 'rwc', 'rxwc', 'dust', 'together', 'lobby', 'ready', 'garage', 'shed', 'setup', 'stickers', 'shop', 'cups', 'prize', 'present', 'options', 'howto', 'pad', 'help']);
/** and those on which one walks round it */
const ROUND = new Set<UIScreen>(['garage', 'shed', 'stickers', 'prize']);
/** showroom pages that share the garage music */
const GARAGE_MUSIC = new Set<UIScreen>(['garage', 'setup', 'shop', 'stickers']);
/** championship and circuit hubs that share the championships music */
const CHAMPS_MUSIC = new Set<UIScreen>(['career', 'rwc', 'rxwc', 'tracks']);
type Phase = 'menu' | 'intro' | 'countdown' | 'running' | 'finished' | 'replay';
const freewheel: Controls = { ...neutral, handbrake: .3 };
const rolling: Controls = { ...neutral, brake: 0.3 };
const MOVED = 'The book changed in another window. This drive did not count.';
const CHEER = 1.4;
const GO = ['go'], COUNT = ['three', 'two', 'one'];
const REPLAY_VIEWS: ReadonlyArray<{ mode: ViewMode; name: string }> = [
  { mode: 'replay', name: 'Trackside' }, { mode: 'chase', name: 'Chase' },
  { mode: 'cockpit', name: 'Onboard' }, { mode: 'helicopter', name: 'Helicopter' },
];
const recordKey = (spec: StageSpec, real = false, car?: CarId) => kept(spec.place === 'nose' && car ? noseKey(car) : spec.id.startsWith('random-') ? spec.id + '.' + spec.length + '.' + spec.difficulty + '.' + spec.look : spec.id, real);

const FLAME: SimEvent = { type: 'backfire' };
/** a car for the drag strip, and the gears the team has fitted for the distance */
type Sprinter = Vehicle & { tuning?: Tuning };

interface GameState {
  readonly screen: UIScreen;
  readonly phase: Phase;
  readonly ready: boolean;
  readonly stage: StageSpec | null;
  /** everything the stage is made of */ readonly data: StageData | null;
  /** metres from the start line to the finish */ readonly length: number;
  readonly car: Vehicle['state'] | null;
  readonly scene: SceneFrame;
  /** the garage; its car has revs while somebody makes it sing */ readonly garage: SceneFrame;
  readonly replay: ReplayFrame;
  readonly error: string | null;
}
interface GameTest {
  readonly shed: Shed;
  readonly state: GameState;
  readonly strip: StripRace | null;
  drive(controls: Controls | 'bot' | null): void;
  /** `rival`: the first letters of somebody to race against (src/shared/foes.ts) */
  start(stageId: string, rival?: string, /** on a circuit: the heat, not the final */ heat?: boolean): Promise<void>;
  teleport(s: number, d?: number, yaw?: number): void;
  skipCountdown(): void;
  finish(): void;
  /** the run just driven, as a film */
  replay(): void;
  setCamera(mode: CameraMode | 'helicopter'): void;
  /** stops time and places the photo camera: angle round the car, up, metres away, higher, tilt; null drives on */
  photo(place: [number, number, number, number?, number?] | null, look?: Partial<PhotoParams>): void;
  /** as if chosen in the menus; a different car takes effect with the next start */
  /** changes some of them, tells all of them */
  settings(change: Partial<Settings>): Settings;
  /** tries a car that nobody has yet, until the page is loaded again. Nothing is saved from then on: no time, no medal, no setting */
  lend(car: CarId): void;
  now(): number;
  readonly world: WorldView | null;
  /** playing together: only where the house can be heard */ readonly duel: Duel | null;
  /** makes the line to the others worse, for tests (src/net/line.ts) */ line(change: Partial<typeof trouble>): void;
  /** the car that the computer drives in a race */ readonly foe: FoeDriver | null; /** everybody else on a circuit */ readonly field: Field | null;
}
declare global { interface Window { game?: GameTest } }

/** a circuit for a heat; its ground is that of the final, and so is its picture but for what shuts the longer way */
function forHeat(loaded: LoadedStage): LoadedStage { const stage = heatOf(loaded.stage), { gold, silver, bronze } = stage.medals, k = stage.road.length / stage.whole!; return { ...loaded, stage, preview: makePreview(stage.road, stage.splits, { gold: gold * k, silver: silver * k, bronze: bronze * k }) /* the satnav reckons with them */ }; }

class Rally {
  private readonly records = new Records();
  private readonly hillBook = new HillBook(() => this.records.nook);
  private round = new Round(); /** and the races down the cheese hill, in the grown-up career */ private falls: { place: number; time: number; fallen: boolean }[] = [];
  private readonly shed = new Shed(() => this.records.nook);
  private readonly drags = new DragBook(() => this.records.nook); private readonly fuel = new FuelBook(() => this.records.nook);
  /** a machine of the top fuel evening, lent to the player for as long as they are at the strip */ private lent: Dragster | null = null;
  /** on the drag strip: both lanes, the slip once we are home, races lost in a row (below zero: won), and who was there last */
  private strip: StripRace | null = null; private card: DragCard | null = null; private sunk = 0; private lastFoe: CarId | null = null; /** the same in a meeting of the career for grown-ups: who is there, and what they mean to do */ private bout: OtherLane | null = null;
  /** Fixed at the start, even if the other player leaves the table. */
  private verge: Verge | null = null;
  private arena: ArenaRun | null = null;
  private readonly ringBest = new Best();
  private justForFun = false; private deeds = false; private pressing = false;
  private readonly carMedals = new CarMedals(() => this.records.store, this.records);
  private readonly purse = new Purse(STAGES, id => this.records.shown(id, false)?.medal, () => this.records.store, car => this.carMedals.golden(car), () => [...secrets(STAGES, id => this.records.get(kept(id, true))), ...circuitPrizes(TRACKS, id => this.records.shown(id, false)?.medal)], this.shed, car => this.dust.arrived[dustClass(car)] > 0);
  private readonly career = new Career(this.purse, () => this.records.store);
  private readonly season = new Season(STAGES, this.purse, () => this.records.store); private readonly crossSeason = new Season(TRACKS, this.purse, () => this.records.store, RXWC);
  private readonly dust = new DustRun(EVERY, this.purse, () => this.records.store);
  /** the career for grown-ups. While its car is out, the settings of the normal game wait in `house`: nothing the privateer does reaches them, the times or the purse */
  private readonly privateer = new Privateer(() => this.records.store, undefined, undefined, () => this.purse.has('car:moonster'));
  private house: Settings | null = null; private motor: Motor | null = null; private owned: Owned | null = null; private bare: string[] = []; private bruises = 0; private readonly fumes: [number, number] = [0, 0]; private newsAt = 0;
  private readonly stages = new Stages();
  private readonly audio = createAudio('assets/');
  private readonly ui;
  private readonly input: GameInput;
  private readonly canvas = document.querySelector<HTMLCanvasElement>('#view')!;
  private readonly events: SimEvent[] = [];
  private readonly previous = vehicleState();
  private readonly pictured = vehicleState();
  private readonly finishPose = vehicleState();
  private readonly tape = new RunTape();
  private readonly rescue = new Rescue();
  private readonly scene: SceneFrame = {
    dt: 0, camera: newCamera(), car: null, ghost: null, lights: { head: false, brake: false, reverse: false },
    horn: false, events: this.events, lens: null, exposure: 0, filter: 'none', doors: false, tyres: 'gravel', ringed: false,
  };
  private readonly lens = { focus: 5, fstop: 4 };
  private readonly showroom = new Showroom();
  private readonly audioFrame: AudioFrame = {
    car: this.pictured, camera: { pos: this.scene.camera.pos, up: this.scene.camera.up, forward: [0, 0, -1], vel: [0, 0, 0], mode: 'menu' },
    place: 'glen', rain: 0, wind: 0, forest: 0.75, crowdDistance: Infinity, crowd: 0, horn: false, paused: false,
  };
  private readonly audioPos = [0, 0, 0];
  private trip = 0;
  private readonly opponent: RivalFrame[] = [];
  private dials?: RaceInfo['dials'];
  private topGear = 6; private up = 7000;
  private readonly hud: HudFrame = {
    s: 0, speed: 0, gear: 1, rpm: drive.idle, rpmRedline: drive.shiftUp, rpmMax: 8000, shiftLight: false,
    time: 0, countdown: 5, penalty: 0, wrongWay: false, resetPrompt: false, photoHint: false, ghostGap: NaN, ghostS: NaN,
  };
  private readonly splitEvent: SplitEvent = { index: 0, finish: false, time: 0, delta: NaN, against: 'none' };
  private readonly reel: Reel = ((tape: RunTape, race: Rally) => ({
    time: 0, events: tape.events, repairs: tape.repairs, get duration() { return tape.duration; }, sample: (time: number, out: VehicleState) => tape.sample(time, out),
    get rival() { return race.current?.stage.spec.place === 'medina' && race.world?.company ? race.foe : null; },
  }))(this.tape, this);
  private readonly playback: ReplayFrame = { time: 0, duration: 0, playing: false, speed: 1, cameraName: REPLAY_VIEWS[0].name };
  /** the others in the house */
  private readonly duel = Duel.find({
    start: spec => { void this.start(spec, { ghost: false }); },
    off: () => { this.quit(true); this.ui.toast('The other player has left'); },
    changed: () => this.ui.partyChanged(),
  });
  private readonly rivalFrame: RivalFrame = { car: vehicleState(), id: 'vesper', livery: { primary: '', secondary: '', accent: '', number: 0, wrap: 'none' }, metal: 0, tyres: 'gravel', ringed: false, lights: { head: false, brake: false, reverse: false }, horn: false, hornKind: 'own', events: [], jumped: false };
  /** whoever is raced against by somebody who plays alone, from loading the stage until it is left, and the car with them in it */
  private against: Foe | null = null; private foe: FoeDriver | null = null; /** races lost in a row, below zero: won in a row */ private lost = 0;
  /** our stage stands, but nobody has said yet when it starts */
  private waiting: LoadedStage | null = null;
  /** together: the car picked while the start was on its way. It has to wait until this race is over */ private nextCar: CarId | null = null;
  private readonly say = (clips: string[], urgent: boolean) => this.audio.speak(clips, urgent);
  private partner: Settings['coDriver'] = 'off';

  private settings = this.purse.mine(this.records.settings(), this.career.begun);
  /** A visit to the garage during a run must leave the same body on the road, on the film and at the other end of the table. */
  private activeTruck?: Livery;
  private activeCar: CarId = this.settings.car; /** the car on the road is a real one */ private activeReal = false;
  private mode = DRIVE_CAMERAS.includes(this.settings.camera) ? this.settings.camera : 'chase';
  private world: ReturnType<typeof createWorld> | null = null;
  private opening?: Projector;
  private current: LoadedStage | null = null;
  private vehicle: Vehicle | null = null;
  private rig: CameraRig | null = null;
  private calls: Calls | null = null;
  private bot: ReturnType<typeof createBot> | null = null;
  private ghost: Ghost | null = null;
  private memoryGhost: { id: string; data: string } | null = null;
  private crowds: LoadedStage['stage']['props'] = [];
  private error: string | null = null;
  private sample: CarId | null = null;
  private borrowed?: Livery;
  private redSheet = false;
  private screen: UIScreen = 'title';
  private phase: Phase = 'menu';
  /** inside somebody else's page we have no focus until the first click, but should already be alive */
  private focus = true;
  private previousStamp = 0;
  private accumulator = 0;
  private skipped = 0;
  private clock = 0;
  private ticks = 0;
  /** on a circuit: laps and joker of the player, and the others who race there */ private laps: Laps | null = null; private field: Field | null = null; /** somebody who comes past on some stages of Dust Run */ private passer: Passer | null = null; private wreck: RivalFrame | null = null; private readonly heard: RivalFrame[] = []; private pack: Foe[] = []; /** races on circuits lost in a row, below zero: won in a row */ private beaten = 0; private readonly race = { place: 1, of: 1, lap: 1, laps: 1, joker: false as boolean | null }; private readonly others: RivalFrame[] = [];
  private resetAt = 0; /** seconds left until one is put back after a big crash on a lap */ private dazed = 0; /** the parts of a lap that are still to come: each says its name when one gets there */ private parts: [s: number, name: string][] = [];
  /** times put back on the road in this run */
  private rescues = 0;
  private timeWrong = 0;
  /** how long the car has been beside the road */ private timeOff = 0;
  private readonly welcome = new Welcome();
  /** what the co-driver says as soon as there is sound again */ private greeting: string[] = [];
  private intro = 0;
  private countdown = COUNTDOWN;
  private splitTimes: number[] = [];
  private record: ReturnType<Records['get']> = null;
  private results: ResultsData | null = null;
  private topSpeed = 0;
  /** what this run is about, when it is a test of the career */
  private lesson: Lesson | null = null;
  private practice?: Practice;
  /** with all the help the car steers itself: nobody could learn the flick like that */
  private get aids(): Aids {
    if (this.motor) { const own = aidsFor(this.motor); return this.strip ? stripAids(own) : own; }
    if (this.vehicle instanceof HillBike && this.hillBook.help) return aidsOf({ help: this.hillBook.help, aids: this.settings.aids });
    const now = aidsOf(this.settings); if (this.strip) return stripAids(now);
    return this.lesson?.goal === 'flicks' ? atMost(now, 'strong') : now;
  }
  private cheer = 0;
  private flowers = false;
  private oleUntil = 0;
  private roseAt = 0;
  private airDistance = 0;
  private longestJump = 0;
  private rumbleAt = 0;
  /** seconds the brake lamps stay on */ private brakeLit = 0;
  private rumbleHit = 0;
  private rumbleLight = 0;
  private replayCut = false;
  private saluteAt = Infinity; private coast = 0; private showSalute = false;
  private replayView = 0;
  private replayEvent = 0;
  private replaySample = -1;
  private gameControls: Controls | 'bot' | null = null;
  private requested: { spec: StageSpec; options: StartOptions } | null = null;
  private request = 0;
  private loading: Promise<void> = Promise.resolve();
  private worldBusy = false;
  /** the garage is on the screen */
  private home = false;
  private preparing: Promise<void> | null = null;
  /** the stage that is being built, or that has just pushed another one aside */
  private building: StageSpec | null = null;
  /** how far it is */
  private told: [done: number, label: string] = [0, 'Surveying the route'];
  /** pictures still to be drawn before the photograph in front of the film goes */
  private unveil = 0; /** the photograph waits for the card, and the film behind it for the photograph */ private held = false;
  private roll = 0;
  private hudVisible = true;
  private doors = false;
  /** the set-up page: what is being chosen there, and the stage it is for */
  private fitting: 'tyres' | 'springs' | 'gears' | null = null; private ahead: StageSpec = STAGES[0]!;
  private audioStarted = false;
  private photo: PhotoParams = { focal: 50, aperture: 4, exposure: 0, filter: 'none', clean: false };

  constructor() {
    expect([`ui/stages/${STAGES[0].id}.webp`]); CarModel.expect(this.settings.car); // on their way before anything else takes time
    const rally = this;
    this.ui = createUI(document.querySelector<HTMLElement>('#ui')!, {
      stages: STAGES, tracks: TRACKS,
      getSettings: () => this.settings,
      setSettings: value => this.applySettings(value),
      randomStage,
      preview: spec => this.stages.preview(spec),
      otherWay: s => this.openWay(s), otherMedal: id => otherMedal(id, this.carMedals, this.dust),
      record: id => this.records.shown(id === NOSE.id ? noseKey(this.settings.car) : this.requested?.spec.id === id ? recordKey(this.requested.spec) : id, this.settings.real),
      hillBook: this.hillBook, drags: this.drags, fuel: this.fuel, usual: spec => expected(this.settings.car, this.real, spec, this.drags.usual(this.settings.car, this.real, spec), this.today(spec)?.[0]), seen: id => this.seen(id), purse: this.purse, shed: this.shed, medals: this.carMedals,
      career: this.careerView(),
      privateer: this.privateerView(),
      rwc: this.rwcView(this.season), rxwc: this.rwcView(this.crossSeason), dust: this.dustView(),
      resetProgress: () => { if (this.job && this.phase !== 'menu') this.quit(false, 'menu'); /* a test or a rally that no longer counts for anything */ this.records.reset(); this.hillBook.reset(); this.drags.reset(); this.fuel.reset(); this.memoryGhost = this.record = this.ghost = null; this.purse.reset(); this.shed.reset(); this.ringBest.reset(); this.carMedals.reset(); this.career.reset(); this.season.reset(); this.crossSeason.reset(); this.dust.reset(); if (this.phase !== 'menu') this.world?.drive(this.activeCar); /* the run goes on in the car it began in */ this.allow(); },
      startStage: (spec, options) => { void this.start(spec, options); },
      retry: () => {
        if (this.arena && this.current && this.vehicle && this.world) {
          this.input.clear(); this.events.length = 0; this.gameControls = null;
          this.vehicle.place(0); this.world.resetCar(true); this.rig?.cut(); this.begin(this.current, this.arena.survive?.again);
        } else if (this.vehicle instanceof HillBike && this.requested?.spec.hill) { if (!this.hired || Math.max(this.round.tries.length, this.falls.length) < 3) this.climb(this.vehicle); }
        else if (this.strip) { const { card } = this; if (card?.evening?.won) this.ui.go('slip', card); /* it stands in the book already, and the next race waits behind that page */ else if (!this.hired) this.again(); }
        else if (!this.hired && this.requested?.spec.place === 'nose' && this.current?.stage.spec.place === 'nose' && !this.worldBusy && !this.stale()) {
          this.installCar(this.build(this.current)); this.begin(this.current); this.skipIntro();
        } else if (this.requested && !this.hired) void this.start(this.requested.spec, this.requested.options);
      },
      final: () => {
        const r = this.requested, at = this.results?.standing; if (r && at) void this.start(r.spec, { ...r.options, ghost: !!r.spec.back && r.options.ghost, cross: { heat: false, grid: at.place, fun: this.justForFun } });
      },
      quit: to => this.quit(undefined, to),
      watchReplay: () => this.watchReplay(),
      replay: command => this.replayCommand(command),
      resetCar: () => this.resetCar(),
      nextCamera: () => this.nextCamera(),
      photo: params => { this.photo = params; },
      photoShoot: () => { void this.photoShoot(); },
      screenChanged: screen => this.screenChanged(screen),
      doors: open => { this.doors = open; },
      fitting: part => { this.fitting = part; },
      ahead: spec => { this.ahead = spec; this.world?.fetchNext([spec]); // its files set off while one still looks at the car
        if (this.current && !this.building && this.settings.quality !== 'low' && !((navigator as { deviceMemory?: number }).deviceMemory! < 8)) this.stages.foresee(factsOf(spec.place)?.lap ? spec : null); }, // and a long lap, which takes twice as long as the others, is begun already
      honk: kind => this.audio.honk(kind),
      showBike: id => this.world?.drive(id),
      ringBest: () => this.ringBest.score,
      dodgeBest: () => ({ trucks: this.ringBest.trucks, roses: this.ringBest.roses }),
      machine: (id, red = false, borrowed) => {
        if (id === this.sample && red === this.redSheet && this.borrowed === borrowed) return;
        this.sample = id; this.redSheet = red; this.borrowed = borrowed;
        // A look under the red sheet must never change the truck chosen for the start.
        const coat = red ? { ...liveryOf(this.settings, 'stilts'), ...team('stilts', 'matador'), body: 'matador' } : borrowed;
        const home = this.phase === 'menu' || this.screen === 'shed' || this.screen === 'garage';
        this.world?.drive(id ?? (home ? null : this.activeCar), !!id, coat ?? (!id && !home ? this.activeTruck : undefined));
        this.audio.setCar(id ?? this.activeCar, !id && this.activeReal, null, coat?.body ?? (id ? this.settings.cars[id].body : this.activeTruck?.body));
        if (id || this.screen === 'garage') this.sheet(); else this.showroom.shed();
      },
      reveal: id => this.showroom.reveal(id, this.redSheet), revealing: () => this.showroom.revealing, revealTime: () => this.showroom.scene.shed?.pull ?? 0,
      rev: on => { this.press = { on, until: on ? performance.now() + 280 : this.press.until }; },
      hello: who => this.audio.hello(who),
      sharpness: () => this.world?.stats.scale ?? 0,
      read: texts => { if (this.settings.aloud || !texts.length) this.audio.read(texts); },
      standing: () => this.world?.standing ?? null,
      sound: sound => { try { this.audio.ui(sound); } catch (error) { console.warn('No sound', error); } }, // a silent button still has to work
      firstGesture: this.unlock,
      get pad() { return rally.input.host; },
      party: this.duel && {
        view: () => this.duel!.view(), look: on => this.duel!.watch(on), newName: () => this.duel!.rename(),
        host: () => this.duel!.host(this.entry(), this.settings.real), join: id => this.duel!.join(id, this.entry()), leave: () => this.duel!.leave(),
        ready: on => { if (on) this.applySettings(this.purse.allowed(this.settings)); this.duel!.ready(on); }, // the other computer has to know the car we shall really drive
        pick: spec => this.duel!.pick(spec),
        rest: () => { if (this.phase !== 'menu') this.quit(true); },
      },
    });
    this.input = new GameInput(this.ui, {
      camera: () => this.nextCamera(),
      reset: () => this.resetCar(),
      hud: () => { this.ui.setHudVisible(this.hudVisible = !this.hudVisible); if (!this.hudVisible) this.ui.toast('Display off. Press H to bring it back.'); },
      photo: () => { if (this.screen === 'drive' && this.phase === 'running' && !this.duel?.racing) this.ui.photo(); },
      fullscreen: () => { void toggleFull(); },
      disconnected: () => { if (this.screen === 'drive') this.ui.go('pause'); },
      wake: () => {
        if (document.hidden) return;
        window.focus();
        if (window.parent !== window) this.focus = true; // inside another page the browser may keep the keys there; a controller works all the same
      },
      stranger: () => { if (this.screen !== 'pad') this.ui.toast('A new controller! Show it to the game: Options, Game'); },
      skipIntro: () => this.skipIntro(),
      get skipOpening() { return rally.opening?.end; },
      photoOrbit: (yaw, pitch, zoom, height, tilt) => this.rig?.photo(yaw, pitch, zoom, height, tilt),
    }, new PadBook(this.records.store));
    watchFull(() => { if (this.screen === 'drive' && this.phase !== 'finished') this.ui.go('pause'); }, () => this.ui.settingsChanged());
    this.applyVolumes();
    this.audio.setCar(this.activeCar, false, null, this.settings.cars[this.activeCar]?.body); this.audio.setHorn(this.settings.horn); this.audio.setMate(mateOf(this.settings.coDriver));
    window.addEventListener('keydown', this.unlock, true);
    window.addEventListener('pointerdown', this.unlock, true);
    window.addEventListener('resize', this.resize);
    window.addEventListener('focus', () => { this.focus = true; this.previousStamp = 0; });
    // the game is open in two windows, and the other one has written something. A drive reads the book again when the car comes back, also one that is still loading.
    window.addEventListener('storage', e => {
      if (this.shed.look(e)) {
        this.purse.roses();
        if (this.screen === 'shed' || this.screen === 'garage') { this.sheet(); this.ui.shedChanged?.(); }
      }
      if ((!this.hired || this.phase === 'menu' && this.screen !== 'loading') && this.privateer.look() && this.screen === 'privateer') this.ui.go('privateer');
    });
    // inside somebody else's page the keys belong to that page: whoever moves the mouse over the game wants them here
    window.addEventListener('pointermove', () => { if (!document.hasFocus()) window.focus(); });
    // a run waits on the pause page while the player is elsewhere; a blink, as when a window goes full screen, does not count
    const away = () => { if (this.screen === 'drive' && this.phase !== 'finished') this.ui.go('pause'); };
    window.addEventListener('blur', () => { this.focus = false; this.previousStamp = 0; this.input.clear(); setTimeout(() => { if (!this.focus) away(); }, 200); });
    document.addEventListener('visibilitychange', () => {
      this.previousStamp = 0;
      if (document.hidden) { this.input.clear(); away(); }
    });
    this.canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      // Once can happen to any computer. Twice in a short time, and the picture gets lighter by itself.
      const lighter = this.records.graphicsLost() && this.settings.quality !== 'low';
      if (lighter) { this.settings = { ...this.settings, quality: 'low' }; this.records.saveSettings(this.house ? { ...this.house, quality: 'low' } : this.settings); }
      if (this.screen === 'privateer') {
        this.opening?.end();
        // The book still works. The scenery behind it would keep trying again every five seconds.
        this.request++; this.stages.drop(); this.ui.scenery(null);
        this.privateer.noPicture = true; this.ui.go('privateer'); this.ui.toast('The map is out of order. Reload before driving.'); return;
      }
      this.fail(`The graphics card gave up${lighter ? ' again, so picture quality is now set to Low' : ''}. Reload the game. If that does not help, close the browser completely and open it again.`);
    });
    window.game = {
      shed: this.shed,
      state: {
        get screen() { return rally.screen; }, get phase() { return rally.phase; },
        get ready() { return !!rally.current && !rally.worldBusy && rally.screen !== 'loading'; },
        get stage() { return rally.current?.stage.spec ?? null; }, get data() { return rally.current?.stage ?? null; }, get length() { return rally.current?.stage.road.length ?? 0; }, get car() { return rally.vehicle?.state ?? null; },
        get scene() { return rally.scene; }, get garage() { return rally.showroom.scene; }, get replay() { return rally.playback; }, get error() { return rally.error; },
      },
      drive(controls) { rally.gameControls = controls; },
      start(id, rival, heat) {
        const spec = typeof id !== 'string' ? id : id === SURVIVE.id ? SURVIVE : stageById(id) ?? hillById(id) ?? ROADS.find(stage => stage.id === id)
          ?? (rally.requested?.spec.id === id ? rally.requested.spec : randomStage(id));
        if (isStrip(spec)) { // 'longstory>flipflop': the player sits in the first of them
          const [them, ride] = (rival ?? '').split('>').reverse() as [string, string?];
          return rally.start(spec, { ghost: false, strip: { rival: Object.hasOwn(CAR_SPEC, them) ? them as CarId : 'fair', ahead: true, ...(ride && isDragster(ride as CarId) && { ride: ride as Dragster }) } });
        }
        const foe = rival && FOES.find(f => f.name.startsWith(rival)); return rally.start(spec, foe ? { ghost: false, against: foe.name } : heat ? { ghost: false, cross: { heat, grid: 5 } } : { ghost: true });
      },
      teleport(s, d, yaw) { if (rally.vehicle) rally.place(s, true, 0, d, yaw); },
      skipCountdown() { if (rally.phase === 'intro' || rally.phase === 'countdown') rally.go(); },
      finish() { if (rally.phase === 'running' && !rally.strip && !rally.current?.stage.spec.hill && !rally.current?.stage.spec.practice) rally.finish(Math.max(STEP, rally.clock)); },
      replay() { if (rally.phase === 'finished') rally.watchReplay(); },
      setCamera(mode) {
        if (rally.phase === 'replay') {
          const index = REPLAY_VIEWS.findIndex(view => view.mode === mode);
          if (index >= 0) { rally.chooseReplayView(index); return; }
        }
        if (mode !== 'helicopter' && DRIVE_CAMERAS.includes(mode)) rally.setCamera(mode);
      },
      photo(place, look) {
        if (!place) { rally.ui.go('drive'); return; }
        if (rally.screen !== 'photo') rally.ui.photo();
        rally.rig?.compose(...place); Object.assign(rally.photo, look);
      },
      settings(change) { rally.applySettings({ ...rally.settings, ...change }); return rally.settings; },
      lend(car) { rally.records.trying = rally.shed.trying = true; rally.purse.loan = car; rally.applySettings({ ...rally.settings, car }); rally.ui.toast('Only a test drive: nothing is saved.'); },
      now() { return rally.clock; },
      get world() { return rally.world; }, get duel() { return rally.duel; }, line: change => { Object.assign(trouble, change); }, get foe() { return rally.foe; }, get strip() { return rally.strip; }, get field() { return rally.field; },
    };
    nextPicture(this.frame);
    void this.boot();
  }

  private async boot(): Promise<void> {
    await this.ui.ready;
    document.querySelector('#boot-title')?.remove();
    this.audio.music(this.homeMusic());
    if (!this.request && this.privateer.on && this.privateer.begun && new URLSearchParams(location.search).has('opening')) {
      this.ui.go('privateer');
      this.playOpening();
    }
    if (!this.request) void this.queue(STAGES[0], 0, false);
  }

  private unlock = (): void => {
    if (this.audioStarted) { this.audio.wake(); return; }
    this.audioStarted = true;
    void this.audio.unlock().catch(() => { this.audioStarted = false; });
  };

  private resize = (): void => {
    this.world?.resize(Math.round(innerWidth * devicePixelRatio), Math.round(innerHeight * devicePixelRatio));
  };

  /** Something did not come. If the page has been updated meanwhile, nothing new comes to this one any more, and trying again is no use. */
  private async neverCame(words: string): Promise<void> {
    this.ui.toast(words);
    if (await replaced() && this.phase === 'menu' && !this.error) this.fail('There is a newer version of the game. Reload to get it. Everything you have won is kept.');
  }

  private fail(message: string): void {
    this.error = message;
    const panel = document.querySelector<HTMLDivElement>('#graphics-error')!;
    panel.hidden = false;
    panel.querySelector('p')!.textContent = message;
    // nothing else runs any more, so the keys and the controller are asked right here
    const button = panel.querySelector('button')!, again = () => {
      // On a hosted page the game sits in a frame. Only the page around it can bring a newer version; the frame alone would ask for the old one.
      const host = (window as { claude?: { hot?: { restart?(how: { required: 'hard-reload' }): void } } }).claude?.hot;
      if (host?.restart) { host.restart({ required: 'hard-reload' }); setTimeout(() => location.reload(), 4000); } else location.reload();
    };
    button.onclick = again; button.focus();
    window.addEventListener('keydown', e => { if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') { e.preventDefault(); e.stopImmediatePropagation(); again(); } }, true);
    let held = true; // A may still be down from driving: it has to be let go first
    setInterval(() => {
      let down = false;
      try { for (const pad of navigator.getGamepads?.() ?? []) down ||= !!pad?.buttons[0]?.pressed; } catch { /* No controllers here. */ }
      if (down && !held) again();
      held = down;
    }, 60);
  }

  private applySettings(value: Settings): void {
    value = this.purse.rack(value);
    const previous = this.settings, changed = value.car !== previous.car || value.cars[value.car]?.body !== previous.cars[previous.car]?.body;
    this.settings = value;
    if (value.help !== previous.help || value.help === 'custom' && AIDS.some(id => value.aids[id] !== previous.aids[id])) this.hillBook.help = undefined;
    if (value.camera !== previous.camera && DRIVE_CAMERAS.includes(value.camera)) {
      this.mode = value.camera;
      this.rig?.cut();
    }
    this.mount(); this.audio.setHorn(value.horn);
    if (this.screen === 'garage' && changed) { this.sheet(); this.audio.setCar(value.car, this.real, null, value.cars[value.car].body); }
    if (!this.house) this.duel?.look(this.entry(), this.settings.real);
    this.applyVolumes();
    this.vehicle?.setAids(this.aids);
    if (this.strip) this.strip.mine.rules = this.laneRules; else this.vehicle?.setAutoGears(value.autoGears); // on the strip the gears have a light of their own
    if (changed && this.world) void this.rollOut();
    if (this.stale() && this.current && this.vehicle && this.phase === 'menu' && !this.worldBusy) this.installCar(this.build(this.current), this.vehicle.state.s);
    if (this.house) { const { car, cars, metal, horn } = this.house; value = this.house = { ...value, car, cars, metal, horn }; }
    if (JSON.stringify(this.purse.allowed(value)) === JSON.stringify(value)) this.records.saveSettings(value); // what is only being tried on is not kept
  }

  /** At the table the other computer has already dressed the reader and fitted the body. A new choice waits for the next race. */
  private mount(): void {
    const race = this.duel?.racing ? this.duel : null, who = this.hud.mate = race?.mate ?? mateOf(this.settings.coDriver);
    const s = { ...this.settings, coDriver: who }, id = race?.mine, coat = race?.livery;
    if (id && monster(id) && coat) {
      const { primary, secondary, accent, body, number } = coat;
      s.cars = { ...s.cars, [id]: { ...s.cars[id], body, paint: { primary, secondary, accent } } }; s.number = number;
    }
    this.world?.apply(s); this.audio.setMate(who);
  }

  /** a car just chosen may still have to come over the line: say so */
  private async rollOut(): Promise<void> {
    const turn = ++this.roll;
    this.ui.waiting('Rolling out the car');
    try { await this.world!.carReady(); } catch (error) { console.warn('This car could not be fetched', error); void this.neverCame('This car is stuck in traffic. Try again.'); }
    if (turn === this.roll) this.ui.waiting(null);
  }

  private applyVolumes(): void {
    const { coDriver } = this.settings, blown = this.motor ? ill(this.owned?.strain ?? this.motor, 'exhaust') : 0, volumes = blown < TROUBLE ? this.settings.volumes : { ...this.settings.volumes, engine: Math.min(1, this.settings.volumes.engine * (1 + 0.8 * blown)) }; // a blowing exhaust
    this.audio.setVolumes(volumes);
    if (coDriver !== 'off') this.audio.setCoDriver(coDriver); else if (this.partner !== 'off') this.audio.speak([], true); // whoever is asked to get out stops talking
    this.partner = coDriver;
  }

  private playOpening(auto = false) {
    const p = this.privateer;
    if (this.opening || this.screen !== 'privateer' || !p.on || !p.begun || p.event?.service || p.noPicture) return;
    if (this.settings.quality === 'low') { if (!auto) this.ui.toast('The opening needs Quality on Medium or higher: Options, Picture'); return; }
    if (auto && !firstVisit(this.records.store, p.seed)) return;
    this.audio.music('none'); this.input.clear();
    this.opening = new Projector(() => {
      this.opening = undefined;
      this.previousStamp = 0;
      this.audio.music(this.homeMusic());
    });
  }

  private homeMusic(screen: UIScreen = this.screen): 'menu' | 'garage' | 'shed' | 'privateer' | 'champs' | 'dust' | 'two' {
    if (screen === 'shed') return 'shed';
    if (GARAGE_MUSIC.has(screen)) return 'garage';
    if (screen === 'privateer') return 'privateer';
    if (CHAMPS_MUSIC.has(screen)) return 'champs';
    if (screen === 'dust') return 'dust';
    if (screen === 'together' || screen === 'lobby') return 'two';
    return 'menu';
  }

  private sheet(): void {
    const id = this.sample ?? (this.screen === 'garage' && inShed(this.settings.car) ? this.settings.car : undefined);
    const covered = this.redSheet || !this.borrowed && !!id && !this.purse.has(`car:${id}`);
    const garage = !this.sample && this.screen === 'garage';
    this.showroom.shed(id, covered, garage && id === 'piggyback' && !covered, this.redSheet);
    if (garage) this.world?.drive(null, covered && id === 'piggyback');
  }

  private screenChanged(screen: UIScreen): void {
    putAway();
    const old = this.screen;
    this.screen = screen; if (screen === 'menu' || screen === 'race') this.stages.foresee(null);
    if (screen !== 'privateer') this.opening?.end();
    else if (OPENING && old !== screen) this.playOpening(true);
    if (old !== screen && (screen === 'pause' || old === 'pause' || screen === 'photo')) this.input?.clear();
    if (screen === 'garage') { this.sheet(); this.world?.fetchCars(); this.audio.setCar(this.settings.car, this.real, null, this.settings.cars[this.settings.car].body); }
    else if ((old === 'garage' || old === 'shed') && this.phase !== 'menu' && screen !== 'shed' && (this.settings.car !== this.activeCar || this.activeTruck?.body !== this.settings.cars[this.activeCar]?.body)) { this.world?.drive(this.activeCar, false, this.activeTruck); this.audio.setCar(this.activeCar, this.activeReal, null, this.activeTruck?.body); this.ui.toast('Your new car is ready. Start again to drive it.'); }
    if (old === 'garage' && screen !== 'shed' && !this.sample) this.showroom.shed();
    if (this.phase === 'menu' && !this.opening && screen !== 'loading') this.audio.music(this.homeMusic(screen));
    if (screen === 'drive' || screen === 'photo' || screen === 'replay' || old === 'photo') this.rig?.cut();
  }

  /** L-plates on, until the first licence is earned */
  private get learner(): boolean { return this.career.away !== null && !this.career.licensed(LEVELS[0]!); }
  /** the test or rally of the career that is being driven */
  private get job(): string | null { return this.requested?.options.career ?? null; }
  /** the page this run was started from */
  private get door(): 'privateer' | 'career' | 'rwc' | 'rxwc' | 'dust' | 'tracks' | 'hills' | 'strips' | 'menu' { return this.requested?.options.strip ? 'strips' : !this.hired && (this.requested?.spec.hill || this.requested?.spec.place === 'nose') ? 'hills' : this.hired ? 'privateer' : this.requested?.options.dust !== undefined ? 'dust' : this.requested?.options.rxwc !== undefined ? 'rxwc' : this.requested?.options.cross ? 'tracks' : this.job ? 'career' : this.requested?.options.rwc !== undefined ? 'rwc' : 'menu'; }
  private rwcView(s: Season): RwcView {
    const take = () => { const car = s.on?.car; if (car && car !== this.settings.car) this.applySettings({ ...this.settings, car }); };
    return { roads: s.roads, get on() { return s.on; }, get next() { return s.next; }, get count() { return s.count; }, get won() { return s.won; }, get last() { return s.last; }, begin: car => s.begin(car), giveUp: () => s.giveUp(), enter: () => { s.look(); s.prize(); take(); } };
  }
  private dustView(): DustView {
    const d = this.dust; return { roads: d.roads, get on() { return d.on; }, get next() { return d.next; }, get again() { return d.again; }, get over() { return d.over; }, get count() { return d.count; }, get marks() { return d.marks; }, get best() { return d.best; }, get arrived() { return d.arrived; }, get roadsOpen() { return d.roadsOpen; }, get trucksEarned() { return d.trucksEarned; },
      opens: c => d.opens(c), rows: () => d.rows(), begin: car => d.begin(car), giveUp: () => d.giveUp(), enter: () => { d.look(); d.prize(); const car = d.on?.car; if (car && car !== this.settings.car) this.applySettings({ ...this.settings, car }); } };
  }
  private careerView(): CareerView {
    const c = this.career, take = (car: CarId | null) => { if (car && car !== this.settings.car) this.applySettings({ ...this.settings, car }); };
    return {
      grade: id => c.grade(id), open: id => c.open(id), licensed: level => c.licensed(level), cars: () => c.cars(),
      get next() { return c.next; }, get on() { return c.on; }, get begun() { return c.begun; }, get away() { return c.away; },
      enter: () => take(c.enter(this.settings.car)), leave: () => take(c.leave(this.settings.car)),
      start: id => { const road = c.begin(id); if (road) void this.start(road, { ghost: false, career: id }); },
    };
  }

  /** nobody drives off in a car from the shop window */
  private allow(): void { if (this.house) this.house = this.purse.allowed(this.house); this.applySettings(this.house ? this.settings : this.purse.allowed(this.settings)); }

  /** this run belongs to the career for grown-ups */
  private get hired(): boolean { return !!this.requested?.options.privateer; }
  private privateerView(): PrivateerView {
    const p = this.privateer, rally = this;
    return {
      get on() { return p.on; }, get driving() { return rally.hired; }, get lost() { return rally.hired && rally.phase === 'running' ? p.event?.kind ?? null : null; }, book: p, turn: on => p.toggle(on), bench: m => bench(m),
      enter: () => { p.look(); if (!p.noPicture) this.dress(p.motor); }, show: (m, ready, neighbours = []) => {
        if (!this.house || p.noPicture) { ready?.(false); return; }
        this.dress(m ?? p.motor);
        if (m && ready) { if (this.world?.carReady) this.showroom.display(m.id, this.world, ready, neighbours); else ready(false); }
      },
      bay: (look, run) => { this.showroom.bay = look; this.rollers = run && { drive: run.drive, pressure: new Pressure(), time: 0 }; },
      opening: () => this.playOpening(), get inside() { return !!rally.house; }, handIn: () => this.handIn(),
      leave: () => { this.undress(); tractor(this.purse, this.privateer.village); }, // on the way out he looks whether it is due
      practise: test => {
        if (p.noPicture || p.look() || !p.on || !p.motor || p.event) { this.ui.go('privateer'); return; }
        this.practice = new Practice(p.motor, test ? testOf(test) : undefined);
        this.dress(p.motor); void this.start(SPARE_MILE, { ghost: false, privateer: true });
      },
      drive: () => { if (p.noPicture) { this.ui.toast('Reload before driving'); return; } const road = p.drive(); if (!road) { this.ui.go('privateer'); return; } this.dress(p.event!.motor); const { grid } = p; void this.start(road, { ghost: false, privateer: true, ...(road.hill && { bike: p.event!.motor.id as Bike, down: !!p.climb?.down }), ...(p.event!.kind === 'duel' && { against: p.challenge.foe.name }), ...(p.event!.kind === 'strip' && { against: p.lane?.foe.name }), ...(p.event!.kind === 'cross' && { cross: { heat: grid === null, grid: grid ?? 5 } }) }); },
    };
  }
  /** what three tries on a hill have done to a motorbike: a little of the tyre and the clutch each time, and more whenever it came down without its rider */
  private get fallen(): Toll {
    const m = this.motor!, ills = { ...m.ills }, blame: Toll['blame'] = {}, add = (f: FaultId, much: number) => { ills[f] = Math.min(1, (ills[f] ?? 0) + much); };
    let metres = 0;
    for (const t of this.round.tries) {
      metres += t.s + 40; add('tyres', .015); add('clutch', .012); add('engine', .004);
      if (t.end === 'back' || t.end === 'rock' || t.end === 'cheese') { add('body', .09); add('steering', .05); add('lamp', .06); blame.body = { by: 'the hill', at: t.s, much: .09 }; }
    }
    for (const f of this.falls) { metres += 110; add('tyres', .01); add('discs', .02); if (f.fallen) { add('body', .09); add('steering', .05); blame.body = { by: 'the cheese', at: 0, much: .09 }; } }
    return { ills, side: m.side, metres, spilt: 0, blame };
  }
  /** the best of the tries goes to the timekeeper, and that was the hill for this week */
  private handIn(): void {
    if (this.strip) { this.slipIn(this.strip); return; }
    const { hill } = this.vehicle as HillBike, best = this.round.best, fall = [...this.falls].sort((a, b) => a.place - b.place || a.time - b.time)[0], time = fall ? fall.time : best ? reached(best) : 1000;
    const privateer = this.hired ? this.privateer.finish({ time, bumps: 0, jump: 0, speed: 0, flicks: 0, ...(fall && { place: fall.place }) }, this.fallen) : null;
    if (!privateer) { this.quit(); this.ui.toast(MOVED); return; }
    this.bill(hill, time, privateer);
  }
  /** how it went, and what it has cost */
  private bill(spec: StageSpec, time: number, privateer: PrivateerResults): void {
    this.results = { spec, time, penalty: 0, medal: null, medals: { gold: 0, silver: 0, bronze: 0 }, splits: [], against: 'none', previousBest: null, record: false, topSpeed: 0, longestJump: 0, next: null, reward: null, privateer };
    this.audio.music('results'); this.ui.go('results', this.results);
  }
  private regulars(): Foe[] {
    const { id, week } = this.privateer.event!;
    return this.privateer.regulars(classOf(id), week);
  }
  /** puts this car where the chosen one of the normal game stood; null: an empty garage */
  private dress(m: Motor | null): void {
    this.showroom.close(); this.rollers = undefined;
    const house = this.house ??= this.settings, now = this.settings; this.motor = m; if (!m) { this.applySettings({ ...now, car: house.car, cars: house.cars, horn: house.horn }); return; }
    const car = bodyOf(m.id), look = lookOf(m.id, m.parts), paint = { ...m.paint, plain: look.plain }; this.bare = look.bare; this.bruises = ill(m, 'body') * m.side;
    const own = { ...(look.as && { body: look.as }), paint, plain: paint.primary, wrap: look.plain ? 'none' : m.wrap ?? 'none', fit: fitOf(m) } as const;
    this.applySettings({ ...now, car, metal: 0, horn: 'own', cars: { ...house.cars, [car]: own, ...(look.as && { [look.as]: own }) } });
  }
  /** the normal game's car stands there again, as it was left */
  private undress(): void { this.showroom.close(); this.rollers = undefined; const { house } = this; if (house) { this.house = this.motor = null; this.applySettings(house); } }
  /** an event of the career for grown-ups begins: all that is different about it */
  private report(): void {
    const p = this.privateer, { kind, id } = p.event!, test = kind === 'test' ? testOf(id) : undefined;
    this.lesson = test ? new Lesson(test.goal) : kind === 'round' ? new Lesson('bumps') : null; this.record = null; this.newsAt = 0;
    this.vehicle!.setAids(this.aids); if (this.owned && this.pack.length) this.owned.strain.who = this.pack.map(f => f.name); else if (this.owned && (this.foe ?? this.bout)) this.owned.strain.who = [(this.foe?.who ?? this.bout!.foe).name]; if (p.late) this.ui.toast(kind === 'cross' ? 'Not ready in time: the last row' : `${p.late} seconds added for being late`);
  }
  /** what the drive has done to the car so far */
  private get toll(): Toll {
    if (!this.owned) return this.fallen;
    const s = this.owned.strain; return { ills: { ...s.ills }, side: s.side, metres: s.metres, seconds: this.ticks * STEP, hot: s.hot, spilt: s.spilt, blame: s.blame }; }

  /** what the other computer needs to know about our car */
  private entry(): Entry { const s = this.settings; return { car: s.car, livery: liveryOf(s), metal: s.metal, tyres: this.fit.tyres, horn: s.horn, mate: mateOf(s.coDriver) }; }

  private openWay(s: StageSpec) { return openWay(s, this.records, this.carMedals, this.dust); }

  private async start(spec: StageSpec, options: StartOptions): Promise<void> {
    if (spec.back && !options.privateer && !this.duel?.racing) {
      const there = stageById(spec.id.slice(0, -5));
      if (!there || !this.openWay(there)) { this.ui.toast('Win a medal first'); return; }
    }
    if (isStrip(spec)) { if (this.duel?.racing || options.privateer && (!this.motor || this.privateer.event?.kind !== 'strip')) return; options = options.privateer ? { ghost: false, privateer: true, against: options.against } : { ghost: false, strip: options.strip ?? FAIR }; }
    if (spec.practice && (!options.privateer || !this.motor || !this.practice || this.privateer.event)) return;
    if (!spec.practice) this.practice = undefined;
    if (!options.privateer) this.undress();
    if (spec.hill && options.privateer) { if (!hillById(spec.id) || !this.motor || !solo(this.motor.id)) return; options = { ghost: false, privateer: true, bike: this.motor.id, down: options.down }; }
    else if (spec.hill) {
      if (this.duel?.racing || !hillById(spec.id)) return;
      const id = options.bike ?? this.settings.car;
      options = { ghost: options.ghost, down: options.down, bike: solo(id) && (this.purse.has(`car:${id}`) || this.purse.loan === id) ? id : 'conker' };
    } else if (!spec.arena) this.allow();
    const mine = this.duel?.racing ? this.duel.mine : options.dust !== undefined ? this.dust.on?.car : options.rwc !== undefined ? this.season.on?.car : options.rxwc !== undefined && this.crossSeason.on?.car; if (mine && mine !== this.settings.car) { if (this.duel?.racing) this.nextCar = this.settings.car; this.applySettings({ ...this.settings, car: mine }); } // also when somebody has looked at another one on the way
    if (this.duel?.racing) this.mount();
    // a place won with a sofa is no good to a real car or a motorbike, nor the other way round: that one drives a heat of its own
    if (options.cross && !options.cross.heat && !options.cross.fun === forFun(this.settings.car)) options = { ...options, cross: { heat: true, grid: 5 } };
    if (inShed(this.settings.car) && (options.privateer || options.career || options.rwc !== undefined || options.rxwc !== undefined)) return;
    this.requested = { spec, options }; this.lent = options.strip?.ride ?? null;
    const request = ++this.request, other = !!this.building && !sameStage(this.building, spec), here = !!this.current && !this.worldBusy && sameStage(this.current.stage.spec, spec);
    if (other) this.stages.drop();
    if (other || !this.building) this.told = [0, 'Surveying the route']; // otherwise it is on its way already, and the bar begins where it is
    if (other || !this.building && !here) { this.world?.expect(here ? null : spec, other); this.building = spec; }
    this.leaveVerge();
    this.waiting = this.foe = this.field = this.strip = this.bout = null; this.pack = [];
    await this.ui.ready;
    if (request !== this.request || this.error) return;
    this.ui.go('loading', { spec, against: options.against, heat: options.cross?.heat });
    this.ui.scenery(null);
    this.ui.loadingProgress(...this.told);
    await this.queue(spec, request, true);
  }

  private queue(spec: StageSpec, request: number, race: boolean): Promise<void> {
    if (this.privateer.noPicture) return Promise.resolve();
    if (!race) this.ui.scenery(spec.id, 0);
    const load = this.loading.then(async () => {
      if (request !== this.request || this.error) return;
      this.building = spec;
      if (!this.world) {
        await frameYield();
        try {
          this.world = createWorld(this.canvas, this.settings.quality === 'low');
          this.world.apply(this.settings); this.resize();
        } catch (error) {
          if (this.screen === 'privateer') {
            this.opening?.end(); this.privateer.noPicture = true; this.ui.go('privateer'); return;
          }
          const message = String(error);
          this.fail(message.includes('WebGL') ? this.records.graphicsShaky() ? 'The browser has switched its graphics off after a problem. Close the browser completely, open it again and come back.' : 'WebGL 2 is needed to draw the game. Check that hardware acceleration is enabled, then reload.' : 'The graphics could not start. Reload the game to try again.');
          console.error(error);
          return;
        }
      }
      this.stages.report = (done, label) => {
        const still = request === this.request, same = still || !!this.requested && sameStage(this.requested.spec, spec);
        if (same) this.told = [done, label];
        if (still && !race) { if (!this.current) this.ui.scenery(spec.id, done); }
        else if (this.screen === 'loading') { if (same) this.ui.loadingProgress(done, label); else this.ui.loadingProgress(0, 'Clearing the road'); }
      };
      // Let the loading screen paint before starting any heavy work.
      await frameYield();
      if (request !== this.request) return;
      if (!race && !this.current) this.world.expect(spec, false);
      // Bring the four sets of files while the road is being made. The cars themselves still load one by one.
      const invited = race && this.hired && this.requested?.options.cross ? this.regulars() : null;
      if (invited) for (const foe of invited) CarModel.expect(foe.car);
      const sounds = this.audio.prepare(spec.place, spec.id).catch(error => console.warn('Stage audio unavailable', error));
      const [loaded] = await Promise.all([this.stages.load(spec), this.prepare()]);
      if (request !== this.request || this.error) return;
      const { cross } = this.requested?.options ?? {}, run = race && loaded.stage.road.lap && cross?.heat ? forHeat(loaded) : loaded, car = this.build(run), choice = this.choice();
      if (loaded.ground !== this.current?.ground) {
        this.worldBusy = true;
        this.stages.report(0.74, 'Preparing the picture');
        try {
          for (let left = 2; ; left--) try { await this.world.load(loaded.stage, loaded.ground, (done, label) => this.stages.report(0.74 + done * 0.21, label)); break; } catch (problem) {
            if (!(problem instanceof Overtaken) || request !== this.request || !left) throw problem; // nobody has chosen another stage since, so something was lost together with the one before: once more
            console.warn('The picture is begun again', problem); await new Promise(done => setTimeout(done, 100));
          }
        } catch (error) {
          this.current = this.stages.current = null; // the old world is gone by now: whatever is chosen next has to be loaded
          throw error;
        } finally { this.worldBusy = false; }
        this.current = this.stages.current = loaded;
        this.rig = new CameraRig(loaded.stage, loaded.ground, this.scene.camera);
        this.crowds = loaded.stage.props.filter(p => p.type === 'crowd');
        const air = AIRS[loaded.stage.spec.look];
        this.audioFrame.place = loaded.stage.spec.place;
        this.audioFrame.rain = air.rain; this.audioFrame.wind = air.wind;
      }
      this.stages.report(0.95, spec.hill ? 'Warming up the bike' : 'Rolling out the car'); this.world.drive(car instanceof HillBike ? car.id : spec.arena ? this.driver : this.lent, false, spec.arena ? this.colours : this.lent ? coat(this.lent, liveryOf(this.settings).number) : undefined);
      await this.world.carReady(race).catch(error => {
        if (spec.arena === 'survive') throw error; // only the closed car we asked for
        console.warn('The car before stays', error);
      });
      this.foe = null; this.against = race && isStrip(spec) ? this.other(spec) : race && !this.job && !this.duel?.racing ? this.requested?.options.dust !== undefined ? companion(this.dust.on?.no ?? 0, this.dust.roads.findIndex(r => r.id === this.requested!.spec.id)) : foeOf(this.requested?.options.against) : null;
      const them = this.duel?.racing ? this.duel.theirs : this.against;
      if (spec.arena === 'survive') {
        // Bring them all in before the first go. Again never waits for a model, and an invisible truck must never drive.
        if (!(await this.world.rivals(BULLS)).every(Boolean)) throw new Error('A truck is missing');
      } else await this.world.rival(them && { id: them.car, livery: them.livery, metal: them.metal, mate: 'mate' in them ? them.mate : undefined }).catch(error => console.warn('The other car could not be fetched', error));
      if (race && !this.job && !this.duel?.racing && loaded.stage.road.lap) { const four = invited ?? circuitFoes(spec.place, this.settings.car), there = await this.world.rivals(four.map(f => ({ id: f.car, livery: f.livery, metal: f.metal }))); this.pack = four.filter((_, i) => there[i]); }
      { const p = loaded.stage.props.find(p => p.type === 'passer' || p.type === 'tipped'), look = race && p && !this.duel?.racing && !isLegend(this.settings.car) ? legend() : null; this.wreck = null; this.scene.modelled = false; if (look) { await this.world.park(look).catch(error => console.warn('The van stayed at home', error)); this.scene.modelled = true; if (p!.type === 'tipped') this.wreck = wreck(p!, look); } }
      const options = this.requested?.options;
      if (race && !spec.hill && !spec.arena && request === this.request && !this.job && !this.hired && options?.rwc === undefined && options?.rxwc === undefined && options?.dust === undefined && !isStrip(spec) &&
          (this.settings.car === 'runnerbean' || this.duel?.racing && them?.car === 'runnerbean')) {
        const verge = this.verge = new Verge(run.stage, run.ground, this.duel?.racing || request);
        try { await this.world.park(verge.van); }
        catch (error) { if (this.verge === verge) this.leaveVerge(); console.warn('The van stayed at home', error); }
      }
      if (request !== this.request && !this.error && this.screen !== 'loading' && this.stale()) this.installCar(this.build(loaded)); // given up meanwhile: behind the menu it goes on here, in a car that knows this road
      if (request !== this.request || this.error) return;
      // Let the menu show the scenery while audio is prepared.
      this.current = run; this.world.shut(isShut(run.stage)); this.installCar(choice === this.choice() ? car : this.build(run));
      this.phase = 'menu'; this.unveil = 12;
      this.stages.report(0.96, 'Checking the sound');
      await sounds;
      if (request !== this.request || this.error) return;
      this.stages.report(1, 'Ready');
      if (race && this.duel?.racing) { this.ui.loadingProgress(1, 'Waiting for the other player', true); this.waiting = loaded; this.duel.loaded(loaded.stage.road.length); }
      else if (race) this.begin(run);
      this.later(loaded.stage.spec);
    }).catch(error => {
      if (request !== this.request) return;
      console.error(error);
      if (race) { this.quit(undefined, undefined, true); void this.neverCame('This stage could not load. Try again.'); }
      else setTimeout(() => { if (request === this.request && !this.current && !this.error) void this.queue(spec, request, false); }, 5000); // nobody asked for this one: it simply comes later
    }).finally(() => {
      if (this.loading === load) this.building = null;
      if (request !== this.request && this.loading === load && !this.current && !this.error) void this.queue(STAGES[0], this.request, false); // given up half-way, and nothing else was chosen
    });
    this.loading = load;
    return load;
  }

  /** everything asked for is here: now what will probably be asked for next, and out with files of an older version */
  private later(spec: StageSpec): void {
    void tidy();
    const all = this.job || this.hired ? ROADS : STAGES, from = all.findIndex(s => s.id === spec.id) + 1, rest = [...all.slice(from), ...all.slice(0, from)], far = rest.findIndex(s => s.place !== spec.place);
    this.world?.fetchNext(rest.slice(0, far + 1));
  }

  /** The car and its garage come first: the menus can show them while the scenery is still on its way. */
  private prepare(): Promise<void> {
    return this.preparing ??= this.world!.prepare(() => {}).catch(error => { this.preparing = null; throw error; });
  }

  /** car and set-up as they are chosen now: what the vehicle on the road was built from */
  private get driver() {
    const id = this.requested?.options.arena ?? this.settings.car;
    if (this.requested?.spec.arena === 'survive') return DODGERS.includes(id) && this.requested.options.arena ? id : 'fubuki';
    return this.requested?.spec.arena === 'points' && !monsterFrame(id) ? 'pogo' : id;
  }
  private get colours() { return this.requested?.options.arenaLook ?? this.duel?.livery; }
  private shell() {
    const car = this.driver, { cars } = this.settings;
    return !this.lent && monster(car) ? bodyFor(car, (this.colours ?? cars[car]).body) : undefined;
  }
  private choice(): string { const m = this.motor; return JSON.stringify([this.seat, this.fit, this.real, this.shell()?.jet, m && [m.id, m.parts, m.ills, m.side, m.kit, m.knobs, this.ceiling]]); }
  private stale(): boolean { return this.choice() !== this.built || this.current !== this.builtOn; }
  private built = ''; private builtOn: LoadedStage | null = null;
  /** what is on the road: the machine that has been lent, or the arena's, or the chosen one */
  private get seat(): CarId { return this.lent ?? this.driver; }
  private get fit(): Fit { return this.lent ? TEAM : this.settings.cars[this.driver].fit; }
  /** real cars: as the option says, and in a race together as the host does. The licences were measured with the others, and stay with them; the career for grown-ups has real ones out of its own workshop */
  private get real(): boolean { return this.duel?.racing ? this.duel.real : this.settings.real && !this.house && this.career.away === null; }
  private get ceiling() { const e = this.privateer.event; return e?.limited ? CEILINGS[CLASSES.indexOf(classOf(e.id))] : undefined; }
  private build({ stage, ground }: { stage: StageData; ground: Ground }): Vehicle {
    if (stage.spec.hill) return new HillBike(stage, ground, this.requested?.options.bike ?? 'conker', this.hired && this.motor ? tuned({ ...this.motor, fit: this.fit }) : undefined);
    if (isLegend(this.driver)) stage = withoutWreck(stage); return this.motor ? createOwned(stage, ground, { ...this.motor, ceiling: this.ceiling, fit: this.fit }, isStrip(stage.spec) ? t => stripTuning(t, stage.spec) : undefined) : isStrip(stage.spec) ? this.sprinter(stage, ground) : createVehicle(stage, ground, this.driver, tuningFor(this.driver, oneSet(stage.spec, this.fit), this.real), this.shell()?.jet);
  }

  private sprinter(stage: StageData, ground: Ground): Sprinter {
    const { seat: car } = this, tuning = stripTuning(tuningFor(car, stripFit(stage.spec, this.fit, car, this.real), this.real), stage.spec);
    return Object.assign(createVehicle(stage, ground, car, tuning, this.shell()?.jet), { tuning });
  }
  private todays: { key: string; pace?: Pace } = { key: '' };
  /** What the car does on the strip as it is set up now, if that is not how the team sends it out: a fair rival has to know. */
  private today(spec: StageSpec): Pace | undefined {
    const { seat: car, fit, real } = this, key = JSON.stringify([car, fit, real, spec.id]); if (car === 'secondwind' || !fit.gears && !fit.engine) return;
    if (this.todays.key !== key) { const run = (ace: boolean) => paceOf(car, tuningFor(car, stripFit(spec, fit, car, real), real), spec, HELP.strong, ace); const hold = run(false), best = run(true); this.todays = { key, ...(hold + best < Infinity && { pace: [hold, best] }) }; } return this.todays.pace;
  }

  private installCar(car: Vehicle, s = 0): void {
    this.vehicle = car; this.owned = 'strain' in car ? car as Owned : null; this.built = this.choice(); this.builtOn = this.current;
    const bike = car instanceof HillBike ? car : null;
    this.activeCar = bike?.id ?? this.seat; this.activeTruck = monster(this.activeCar) ? this.colours ?? liveryOf(this.settings, this.activeCar) : undefined; this.activeReal = !bike && this.real; this.scene.unwrecked = isLegend(this.activeCar); this.scene.learner = this.learner;
    this.scene.alone = !!bike || !!this.current!.stage.road.lap || isStrip(this.current!.stage.spec); this.scene.tyres = bike ? 'gravel' : fitted(this.fit.tyres, this.current!.stage.spec); this.scene.ringed = !bike && this.fit.tyres !== 'team';
    const engine = this.owned?.tuning.drive ?? null; this.audio.setCar(this.activeCar, this.activeReal, engine, this.activeTruck?.body); if (this.motor) this.applyVolumes();
    this.rig?.setCar(this.activeCar);
    const limit = this.scene.limit = engine?.limit ?? limitOf(this.activeCar, this.activeReal);
    // Privateer marks the actual cut. The shift light gives the earlier warning.
    this.hud.rpmRedline = engine ? limit : redOf(limit);
    this.hud.rpmMax = topOf(limit, this.activeCar);
    const t = bike?.tuning ?? this.owned?.tuning ?? (car as Sprinter).tuning ?? tuningFor(this.activeCar, oneSet(this.current!.stage.spec, this.fit), this.activeReal);
    this.topGear = t.drive.speeds.length - 1; this.up = t.drive.shiftUp;
    this.dials = { car: this.motor?.id ?? this.activeCar, year: this.motor?.year, top: t.drive.speeds[this.topGear], high: this.hud.rpmMax, red: this.hud.rpmRedline,
      blown: !!t.drive.turboShare, night: AIRS[this.current!.stage.spec.look].lamps >= .9, out: t.electric ? kilowatts(t) : 0, back: t.electric ? t.electric.chargePower / 1000 : 0 };
    car.setAids(this.aids);
    car.setAutoGears(this.settings.autoGears);
    this.bot = bike ? null : this.chauffeur();
    car.place(s, this.lane(s));
    this.duel?.jump();
    this.syncPose();
    this.world?.resetCar(true);
  }

  /** who drives in the menus, and home from the finish */
  private chauffeur() { return createBot(this.current!.stage, 0.78, this.activeCar, this.owned?.tuning ?? (this.vehicle as Sprinter).tuning ?? tuningFor(this.activeCar, oneSet(this.current!.stage.spec, this.fit), this.activeReal)); }

  /** how quick the player is on a circuit: by the last race there, or their best time; on a new one by how they do on the roads of the rallies. null: nobody knows */
  private formOn(stage: StageData): number | null {
    const { spec } = stage, best = (on: StageSpec) => { const t = Math.min(...[false, true].map(real => this.records.get(recordKey(on, real))?.best ?? Infinity)), gold = on === spec ? stage.medals.gold : knownMedals(on)?.gold; return gold && t < Infinity ? formFrom(gold, t) : 0; }, here = Math.max(this.lastForm.get(spec.id) ?? 0, best(spec) - 0.01);
    if (here > 0) return here; const elsewhere = [...this.lastForm.values()].at(-1) ?? Math.max(...TRACKS.map(best)); if (elsewhere > 0) return elsewhere - 0.03;
    const all = MEASURED.flatMap(s => { const r = this.records.get(recordKey(s, this.activeReal)), m = r && knownMedals(s); return r && m ? [m.gold / 1.055 / r.best] : []; }).sort((a, b) => a - b);
    return all.length > 2 ? all[all.length >> 1]! - 0.04 : null; // the first race on a new circuit nobody drives as well as a road they know
  }
  private readonly lastForm = new Map<string, number>();
  /** where the player stands on the grid of a circuit: at the back in a heat, and in the final where the heat has put them */
  private get slot(): number { const { cross } = this.requested?.options ?? {}; return cross && !cross.heat ? clamp(cross.grid, 1, 5) - 1 : 4; }
  /** two cars stand side by side, one car in the middle, and nobody is put down on top of somebody else */
  private lane(s: number): number {
    if (isStrip(this.current!.stage.spec)) return 0;
    if (this.pack.length && s < 20) return GRID[this.slot]![1];
    const { foe } = this, side = this.duel?.racing ? this.duel.lane : !this.against ? 0 : s < 20 ? -LANE : foe && Math.abs(foe.car.s - s) < 7 ? foe.car.d > 0 ? -1.8 : 1.8 : 0;
    if (!side) return 0;
    const { road } = this.current!.stage, i = clamp(Math.round(s - road.s0), 0, road.count - 1);
    return clamp(side, Math.min(0, 1.3 - road.halfL[i]), Math.max(0, road.halfR[i] - 1.3));
  }

  private begin(loaded: LoadedStage, trucks = 1): void {
    const { stage } = loaded, id = recordKey(stage.spec, this.activeReal, this.activeCar);
    const target = !this.hired && stage.spec.place === 'nose' && noseTimes(this.activeCar, this.activeReal);
    const preview = target ? { ...loaded.preview, medals: target } : loaded.preview;
    this.input.newRun(monsterFrame(this.activeCar)); this.hud.rear = false;
    this.phase = 'intro'; this.intro = this.clock = this.ticks = this.trip = 0; this.unveil = 2;
    if (this.dials && this.hired && this.motor) {
      this.dials.odometer = travelled(this.motor); this.dials.running = this.motor.running ?? 0;
    }
    this.countdown = COUNTDOWN;
    this.resetAt = this.rescues = this.timeWrong = this.timeOff = this.dazed = 0;
    // The mountain splits already give each place its name.
    const names = stage.spec.place === 'nose' ? [] : (LATER[stage.spec.place as keyof typeof LATER] as Later | undefined)?.drawn?.names() ?? [];
    this.parts = stage.spec.back ? names.slice(1).map(([s], i): [number, string] => [(stage.road.lap ?? stage.road.length) - s, names[i]![1]]).reverse() : names.slice(1);
    this.rescue.clear();
    this.topSpeed = this.airDistance = this.longestJump = this.rumbleHit = this.rumbleLight = this.rumbleAt = 0;
    this.splitTimes.length = 0; this.laps = stage.road.lap ? new Laps(stage) : null;
    const test = this.job ? testOf(this.job) : undefined; this.lesson = test ? new Lesson(test.goal) : null; this.vehicle!.setAids(this.aids);
    this.results = null; this.scene.hillMark = null; this.scene.hill = undefined;
    this.replayCut = false;
    this.saluteAt = Infinity; this.coast = 0; this.showSalute = false;
    if (stage.spec.practice) {
      this.deeds = this.justForFun = false; this.greeting = [];
      this.record = this.ghost = this.calls = this.passer = null;
      this.ui.stageReady({ spec: stage.spec, practice: this.practice, dials: this.dials, preview, notes: [], record: null, ghost: false });
      this.phase = 'running'; this.countdown = 0; this.input.straighten();
      this.place(pit(this.practice!.home)); this.audio.music('none'); this.ui.go('drive'); return;
    }
    if (isStrip(stage.spec)) { this.line(loaded); return; }
    if (this.vehicle instanceof HillBike) {
      this.round = new Round(); this.falls = [];
      this.deeds = this.justForFun = false; this.greeting = [];
      this.record = this.ghost = this.calls = this.passer = null;
      this.ui.stageReady({ spec: stage.spec, dials: this.dials, preview, notes: [], record: null, ghost: false });
      this.climb(this.vehicle);
      return;
    }
    this.tape.prepare(Math.min(stage.medals.bronze + 30, 720));
    // In a race of two even an ordinary car can get a shove from a tank.
    this.arena = stage.spec.arena ? new ArenaRun(loaded.ground, this.activeCar, this.vehicle!, stage, trucks, this.aids) : null;
    const fun = this.justForFun = !!this.arena || forFun(this.activeCar) || !!this.duel?.racing && forFun(this.duel.theirCar);
    const { rwc, rxwc, dust } = this.requested!.options;
    this.deeds = !this.arena && stage.spec.place !== 'nose' && !this.records.trying /* a gift that is gone tomorrow is none */ && !this.job && !this.hired && !this.duel?.racing && rwc === undefined && rxwc === undefined && dust === undefined;
    this.flowers = monsterFrame(this.activeCar) && (this.deeds || !!this.duel?.racing && !this.records.trying);
    this.oleUntil = this.roseAt = 0;
    this.shed.begin(); this.pressing = false; this.hud.presses = 0; this.record = this.job || fun ? null : this.records.get(id);
    const { help } = this.settings; // whoever cannot be seen does not race
    const comes = stage.props.find(p => p.type === 'passer'); this.passer = comes && !this.against && !this.pack.length && !this.duel?.racing && Passer.comesFor(this.activeCar) ? new Passer(stage.road, loaded.ground, comes.s, Math.sign(comes.d) || 1, legend()) : null;
    const due = this.hired ? this.privateer.challenge.time : undefined; // for money nobody waits
    this.foe = this.against && this.world!.company ? new FoeDriver(this.against, stage, loaded.ground, due ? steadyPace(stage.medals.gold, due) : paceFor(stage.medals.gold, this.record?.best, help), due ? 0 : mercyFor(help, this.lost), this.activeReal, due ?? this.record?.best, null, !!due) : null;
    this.field = this.pack.length ? new Field(this.pack, stage, loaded.ground, temperFor(this.settings, this.beaten, this.formOn(stage), isShut(stage)), this.activeReal, this.slot, this.hired ? meetingRules(classOf(this.privateer.event!.id), stage.spec, !!this.requested?.options.cross?.heat) : null) : null; if (this.field) this.vehicle!.place(...(GRID[this.slot] as [number, number]));
    const packed = fun ? null : this.memoryGhost?.id === id ? this.memoryGhost.data : this.records.ghost(id);
    this.ghost = this.requested?.options.ghost && !this.foe && !isShut(stage) ? Ghost.open(packed, stage.road, stage.spec) : null;
    this.calls = new Calls(stage.notes);
    this.calls.reset();
    if (this.hired) this.report();
    this.vehicle!.setHeld(!this.arena);
    this.syncPose();
    this.audio.music('none');
    const roads = { road: stage.road, once: stage.once, joker: stage.joker };
    this.ui.stageReady({ spec: stage.spec, body: this.activeTruck?.body, roads, dials: this.dials, preview, notes: stage.notes, record: this.record, ghost: !!this.ghost, rival: this.duel?.racing ? this.duel.rivalName : undefined, against: this.foe?.who.name });
    this.ui.go('drive');
    if (this.arena) { this.phase = 'running'; this.countdown = 0; this.greeting = []; return; }
    if (this.against && !this.foe) this.ui.toast(`${this.against.name} is stuck in traffic. You drive alone.`);
    this.greeting = this.welcome.words(id, stage.spec.place);
  }

  /** the co-driver, if there is one, says something at once */
  private tell(clips: string[], urgent = false, beat = 0): void { if (this.settings.coDriver !== 'off') this.audio.speak(clips, urgent, beat); }

  /** Something has happened that is worth a word when there is time for it */
  private remark(kind: Remark): void { if (this.settings.coDriver !== 'off' && this.phase === 'running') this.calls?.remark(kind, this.clock); }

  private leaveVerge() {
    if (!this.verge) return;
    this.verge = null; this.scene.parked = null; void this.world?.park(null);
  }

  /** the race of two is over for us: now the car that was picked too late for it. `stay`: the one on the road rolls on, for the other player may still be driving */
  private changeCar(stay = false): void { const { nextCar } = this; this.nextCar = null; if (!nextCar) return; if (stay) this.world?.drive(this.activeCar); this.applySettings({ ...this.settings, car: nextCar }); }

  private quit(two = !!this.duel?.racing, to: 'lobby' | 'shed' | 'ready' | 'stages' | 'random' | 'privateer' | 'career' | 'rwc' | 'rxwc' | 'dust' | 'tracks' | 'hills' | 'strips' | 'menu' = two ? 'lobby' : this.door, failed = false): void {
    const running = this.phase === 'running';
    const lost = !failed && this.hired && !this.requested?.spec.practice && (running || this.privateer.event?.kind === 'trial') && !this.privateer.retire(running ? this.toll : undefined);
    if (failed) this.requested = null;
    if (this.duel?.racing) { if (this.phase === 'finished') this.duel.drop(); else this.duel.out(); }
    this.changeCar(); if (two) this.mount();
    if (two || this.against || this.pack.length || this.arena?.survive) {
      void this.world?.rival(null);
      for (let i = 0, n = this.arena?.survive ? BULLS.length : 4; i < n; i++) this.vehicle?.meet(null, undefined, 0, i);
    }
    if (failed || this.requested?.spec.arena) this.requested = this.arena = null;
    this.leaveVerge(); if (this.strip) { this.strip = this.card = this.bout = null; this.built = ''; } this.lent = null; // the help and the gearbox of every other road come back
    this.against = this.foe = this.field = this.passer = this.wreck = null; this.pack = []; this.scene.others = undefined; if (this.scene.modelled) { this.scene.modelled = false; this.scene.parked = null; void this.world?.park(null); }
    this.waiting = null;
    this.request++;
    // the stage on its way is not wanted either, unless it is half on the screen already or the one that comes next anyway
    if (this.building && !this.worldBusy && (failed || this.current || !sameStage(this.building, STAGES[0]))) { this.stages.drop(); this.world?.expect(null, true); if (failed) this.building = null; }
    this.phase = 'menu'; this.unveil = 0; this.held = false;
    this.ghost = null;
    this.scene.hill = undefined; this.scene.hillMark = null;
    this.calls = null;
    this.tape.clear(true);
    this.results = null;
    this.gameControls = null;
    this.world?.drive(null);
    if (this.vehicle && this.current && this.stale()) this.installCar(this.build(this.current));
    if (this.vehicle) { this.vehicle.setHeld(false); this.place(0); }
    this.audio.music(this.homeMusic(to));
    this.practice = undefined; this.ui.go(to); if (lost) this.ui.toast(MOVED);
    if (!this.current && !this.error) void this.queue(STAGES[0], this.request, false);
  }

  private skipIntro(): boolean {
    if (this.phase !== 'intro') return false;
    this.phase = 'countdown';
    this.rig?.cut();
    return true;
  }

  private count(left: number): void {
    if (left <= COUNT.length && this.countdown > COUNT.length) this.tell(COUNT, true, 1);
    this.countdown = left;
    if (left <= 1e-8) this.go();
  }

  private go(): void {
    this.phase = 'running';
    this.vehicle!.setHeld(false); this.field?.go(); this.foe?.go(); if (this.foe?.ahead) this.ui.toast(`Catch ${this.foe.who.name}!`);
    this.clock = this.ticks = this.countdown = 0;
    this.tape.push(this.vehicle!.state, 0);
    this.rig?.cut();
    this.tell(GO, true);
  }

  private syncPose(): void {
    this.accumulator = 0;
    this.rig?.cut();
    if (!this.vehicle) return;
    copyCar(this.previous, this.vehicle.state);
    copyCar(this.pictured, this.vehicle.state);
  }

  /** how fast one may be let go here: no faster than the next bends allow */
  private rolling(s: number, open = this.current!.stage.road.wide !== undefined): number {
    const { stage: { road, spec } } = this.current!, i = Math.round(s - road.s0); let v = factsOf(spec.place)?.lap?.roll ?? (open ? 14 : 0);
    if (v) for (let k = i; k < Math.min(road.count, i + 70); k++) v = Math.min(v, Math.sqrt(6 / Math.max(1e-6, Math.abs(road.k[k]!)) + 8 * (k - i)));
    return v;
  }

  private place(s: number, teleport = false, fast = 0, d?: number, yaw?: number): void {
    const car = this.vehicle;
    if (!car || !this.current || !Number.isFinite(s)) return;
    const road = this.current.stage.road;
    const at = clamp(s, road.s0 + 1, road.s0 + road.count - 2);
    const again = this.phase !== 'running'; // what was knocked down in this run stays down
    if (this.arena && d !== undefined) car.place(at, d, again, fast, yaw);
    else car.place(at, this.lane(at), again, fast);
    this.duel?.jump();
    this.dazed = this.timeWrong = this.timeOff = this.airDistance = 0; this.shed.moved();
    this.rescue.clear();
    if (this.phase === 'running') {
      this.replayCut = true;
      this.resetAt = car.state.s;
      if (teleport) while (this.splitTimes.length < this.current.stage.splits.length && this.current.stage.splits[this.splitTimes.length] < s) this.splitTimes.push(this.clock);
    }
    this.syncPose();
    this.world?.resetCar(again);
  }

  /** No loading, countdown, road penalties or change of car between tries. */
  private climb(bike: HillBike): void {
    this.clock = this.ticks = this.trip = this.rumbleAt = this.rumbleHit = this.rumbleLight = 0;
    this.tape.prepare(72); this.phase = 'running'; this.input.straighten();
    const down = !!(bike.cheese && this.requested?.options.down && (this.hired || this.hillBook.down.open));
    if (!down) this.round.next();
    const mark = down || this.hired ? null : this.hillBook.best(bike.hill);
    const best = down ? this.hired ? null : this.hillBook.down.fastest : mark, film = best?.ghost ?? null;
    this.scene.hillMark = mark; this.scene.hill = bike.hill.hill;
    this.ghost = this.requested?.options.ghost && !inShed(bike.id) && best && Ghost.carOf(film) === best.bike
      ? Ghost.open(film, bike.stage.road, bike.hill) : null;
    bike.place(0);
    if (down) bike.descend(); else bike.cheese?.reset(this.round.tries.length);
    this.syncPose();
    this.world?.resetCar(true); this.audio.music('none');
    if (this.screen !== 'drive') this.ui.go('drive');
  }

  /** The player may know that this machine exists. */
  private seen(id: CarId): boolean { return !CAR_SPEC[id].soon && (inShed(id) ? this.shed.has(id) : sold(id) || this.purse.has(`car:${id}`)); }
  /** whoever comes to the other lane of the drag strip */
  private other(spec: StageSpec): Foe | null {
    if (this.hired) return (this.bout = this.privateer.lane)?.foe ?? null;
    const { seat: car, real } = this, foe = opponent(this.requested?.options.strip ?? FAIR, car, real, spec, this.drags.usual(car, real, spec), id => this.seen(id), this.lastFoe, Math.random, this.today(spec));
    this.lastFoe = foe.car; return foe;
  }
  private get laneRules(): Rules { const { help, autoGears } = this.settings; return { strict: this.hired || help !== 'strong' && help !== 'extra' && help !== 'full', byHand: !autoGears, hold: holdOf(this.aids) }; }
  /** Both of them roll up to the line, and the lights begin. */
  private line({ stage, ground, preview }: LoadedStage): void {
    const { activeCar: id, activeReal: real, against, vehicle, bout, hired } = this, { spec } = stage;
    const medals = hired ? preview.medals : dragMedals(id, real, spec), plan = !against || !this.world!.company ? null : hired ? bout : planFor(this.requested!.options.strip!, against, id, real, spec, this.drags.usual(id, real, spec), this.sunk, Math.random, this.today(spec));
    this.deeds = this.justForFun = false; this.greeting = []; this.record = this.ghost = this.calls = this.passer = this.card = null;
    this.tape.prepare((bout ? bout.mine[0] : medals.bronze) + 60);
    const rival = plan && new StripFoe(against!, stage, ground, plan.plan, bout?.tuning ?? real);
    this.strip = new StripRace(stage, vehicle!, (vehicle as Sprinter).tuning!, id, this.laneRules, rival, plan?.wait ?? 0, Math.random());
    vehicle!.setAids(this.aids); if (hired) this.report(); this.syncPose(); this.world?.resetCar(true);
    this.phase = 'running'; this.countdown = 0; this.input.straighten(); this.audio.music('none');
    this.ui.stageReady({ spec, dials: this.dials, preview: { ...preview, medals }, notes: [], record: hired ? null : this.drags.record(id, real, spec), ghost: false, against: rival?.who.name });
    if (this.screen !== 'drive') this.ui.go('drive');
    if (against && !rival) this.ui.toast(`${against.name} is stuck in traffic. You drive alone.`);
  }
  /** The same two once more. Nothing has to be loaded, unless the car was changed on the way. */
  private again(): void {
    if (!this.current || this.worldBusy) return;
    if (this.stale()) { void this.start(this.requested!.spec, this.requested!.options); return; }
    this.installCar(this.build(this.current)); this.begin(this.current);
  }
  private sprint(race: StripRace, from: number): void {
    const { mine } = race, { car } = mine, lamp = race.lamps(mine), { perfect } = mine, home = !!mine.time, theirs = race.rival?.lane.time;
    race.step(STEP, home && !mine.chute ? neutral : this.gameControls === 'bot' ? race.ace() : this.gameControls ?? this.input.step(car.speed, STEP, CAR_SPEC[this.activeCar].shed), this.events);
    const now = race.lamps(mine); if (now !== lamp && now > 1) this.audio.ui(now === 5 ? 'go' : now === 6 ? 'penalty' : 'count');
    if (mine.perfect > perfect) this.rumbleHit = Math.max(this.rumbleHit, .45);
    if (this.phase === 'finished' && !theirs && race.rival?.lane.time) { this.both(race); this.ui.slipChanged(); }
    this.clock = Math.max(0, race.clock); const time = race.film; if (time < 0) return;
    this.trip += Math.abs(car.speed) * STEP; this.trouble();
    for (let i = from; i < this.events.length; i++) this.tape.events.push({ time, event: this.events[i]! });
    if (!time || ++this.ticks % 2 === 0 && race.over < (mine.chute ? 7 : 3.2)) { this.tape.push(car, time, this.replayCut); this.replayCut = false; }
    if (mine.time) {
      if (!home) this.arrive(race); else if (this.screen === 'drive' && race.over > (mine.chute ? 4.8 : 1.6)) this.ui.go('slip', this.card!);
      return;
    }
    // Somebody lies on the roof, or stands before a wall.
    this.timeWrong = car.upsideDown ? this.timeWrong + STEP : 0; this.timeOff = mine.away && Math.abs(car.speed) < .5 ? this.timeOff + STEP : 0;
    if (this.timeWrong > 1.5) { if (this.hired) this.upright(); else { this.again(); this.ui.toast('Once more!'); } }
  }
  /** In a meeting nobody starts twice. The marshals put the car back on its wheels, in its own lane, and the clock runs on. */
  private upright(): void {
    const { strip, vehicle } = this; if (!strip?.mine.away || this.phase !== 'running') return;
    vehicle!.place(vehicle!.state.s, strip.mine.d, false); this.replayCut = true; this.timeWrong = this.timeOff = 0; this.input.straighten();
    this.syncPose(); this.world?.resetCar(false); this.ui.toast('Back in your lane');
  }
  private arrive(race: StripRace): void {
    if (this.hired) { this.judge(race); return; }
    const { mine } = race, { activeCar: car, activeReal: real } = this, { spec } = this.current!.stage, against = this.requested!.options.strip!, before = this.drags.best(car, real, spec);
    const fair = !mine.soon && !mine.wide, medals = dragMedals(car, real, spec), medal = fair ? awardMedal(mine.time, medals) : null, record = fair && !this.records.trying && this.drags.keep(car, real, spec, mine.slip), { winner } = race;
    this.phase = 'finished'; this.audioFrame.easing = mine.car.throttle; if (winner > 0) this.cheer = 1;
    if (winner) this.sunk = winner > 0 ? Math.min(0, this.sunk) - 1 : Math.max(0, this.sunk) + 1;
    this.card = { spec, car, real, race, against, medal, before, record };
    const { ride, round } = against;
    if (ride && round !== undefined) { // nobody in the other lane: a walkover
      const won = race.rival ? winner > 0 : fair, lost = this.fuel.lost(ride) + Number(!won), cup = this.fuel.enter(ride, round, won); this.card.evening = { ride, round, won, lost, cup };
    }
    this.audio.ui(record && before ? 'record' : medal ? 'medal' : 'finish');
    if (record && before) this.tell(['newrecord'], true); else if (medal || winner > 0) this.tell(['praise' + (Math.floor(mine.time * 10) % 6 + 1)], true);
  }

  /** In a meeting it counts at once: whoever shuts the window behind the line has raced all the same. */
  private judge(race: StripRace): void {
    const { mine, rival, winner } = race, them = rival?.lane, foul = mine.soon ? 'soon' : mine.wide ? 'wide' : undefined, { spec } = this.current!.stage, m = this.motor!;
    const paper = this.privateer.finish({ time: mine.time, bumps: 0, jump: 0, speed: mine.speed, flicks: 0, foul, ...(them && { won: winner > 0, by: race.lead, ...(them.time && { foe: them.time }) }) }, this.toll);
    this.phase = 'finished'; if (!paper) { this.quit() /* no retiring from it: the book has the race from the other window */; this.ui.toast(MOVED); return; }
    this.audioFrame.easing = mine.car.throttle; paper.tractor = tractor(this.purse, this.privateer.village); if (winner > 0) this.cheer = 1;
    this.card = { spec, car: this.activeCar, real: true, race, against: FAIR, medal: null, before: null, record: false, meeting: { name: nameOf(m.id), paper } };
    this.audio.ui(winner > 0 ? 'medal' : 'finish');
  }
  /** the other one is home as well: now their time is known, and by how much */
  private both(race: StripRace): void {
    const rally = this.card?.meeting?.paper.rally, time = race.rival?.lane.time; if (!rally || !time) return;
    rally.by = race.lead; for (const row of rally.rows) if (row.who >= 0) row.time = time;
  }
  /** from the slip to the page with the bill. Nobody waits for the other one, however far behind they are */
  private slipIn(race: StripRace): void {
    const { card } = this; if (!card?.meeting || this.phase !== 'finished') return;
    const from = this.events.length; for (let n = 0; race.rival && !race.rival.lane.time && n < 60 / STEP; n++) this.sprint(race, this.events.length); this.events.length = from;
    this.bill(card.spec, race.mine.time, card.meeting.paper);
  }

  private ride(bike: HillBike, from: number) {
    if (this.phase === 'menu' || bike.after >= RUN_OUT) return;
    const car = bike.state, hands = this.phase === 'finished' || this.gameControls === 'bot' ? neutral : this.gameControls ?? this.input.step(car.speed, STEP, CAR_SPEC[bike.id].shed);
    bike.step(STEP, hands, this.events);
    if (!bike.started) return;
    if (!this.ticks) this.tape.push(this.previous, 0);
    const time = ++this.ticks * STEP;
    this.clock = bike.time; this.trip += car.speed * STEP;
    for (let i = from; i < this.events.length; i++) this.tape.events.push({ time, event: this.events[i] });
    const finish = bike.end && this.phase === 'running';
    // On the first step off the bike, two spare numbers (or the pedal stroke) become a landing point.
    const dismount = (bike.id === 'secondwind' || !!bike.down?.fallen) && !!car.shed?.[1] && !this.previous.shed?.[1];
    if (dismount) copyCar(this.previous, car);
    if (finish || dismount || !(this.ticks % 2)) this.tape.push(car, time, dismount);
    if (finish) {
      this.phase = 'finished';
      const hill = bike.hill;
      if (bike.down) {
        const time = bike.end === 'home' ? bike.time : null, place = bike.down.place;
        if (this.hired) this.falls.push({ place: time === null ? 8 : place, time: time ?? STUCK, fallen: !!bike.down.fallen });
        const record = time !== null && !this.hired && !this.records.trying && this.hillBook.down.keep(bike.id, time, place, () => packGhost(this.tape, bike.stage.road, hill, bike.id));
        this.ui.go('hillScore', { down: true, hill, bike: bike.id, place, time, fallen: !!bike.down.fallen, record, ...(this.hired && { tries: this.falls.length }) });
        this.audio.ui(record ? 'record' : !inShed(bike.id) && time !== null ? 'medal' : 'finish');
        return;
      }
      if (bike.cheese && bike.end === 'top' && !this.hired) this.hillBook.down.unlock(!this.records.trying);
      const ride = this.round.finish(bike);
      if (this.hired) { this.ui.go('hillScore', { hill, ride, round: this.round, record: false }); this.audio.ui(ribbon(hill, ride) ? 'medal' : 'finish'); return; }
      const record = !this.records.trying && this.hillBook.keep(hill, ride, () => packGhost(this.tape, bike.stage.road, hill, bike.id));
      this.ui.go('hillScore', { hill, ride, round: this.round, record });
      this.audio.ui(record ? 'record' : !inShed(bike.id) && ribbon(hill, ride) ? 'medal' : 'finish');
    }
  }

  /** what has just broken, one thing after the other */
  private trouble(): void {
    const { news } = this.owned?.strain ?? {}; if (!this.hired || !news?.length || this.clock < this.newsAt) return;
    const f = news.shift()!; this.ui.toast(BREAKS[f]); this.newsAt = this.clock + 1.8; if (f === 'exhaust') this.applyVolumes();
  }

  private resetCar(why = 'Back on the road'): void {
    if (this.vehicle instanceof HillBike && (this.phase === 'running' || this.phase === 'finished')) { this.climb(this.vehicle); return; }
    if (this.strip) { if (this.hired) this.upright(); else if (!this.card?.evening?.won) this.again(); return; }
    if (this.phase !== 'running') return;
    if (this.arena) { this.arena.right(); this.syncPose(); return; }
    if (this.practice && this.current) {
      const loop = loopAt(this.vehicle!.state.s), changed = this.practice.dirty;
      if (changed) this.dress(this.practice.motor);
      this.practice.reset(loop); this.input.straighten(); this.airDistance = 0; this.installCar(this.build(this.current), pit(loop));
      if (this.dials) { this.dials.odometer = travelled(this.practice.motor); this.dials.running = this.practice.motor.running ?? 0; }
      if (changed) this.ui.stageReady({ spec: this.current.stage.spec, practice: this.practice, dials: this.dials, preview: this.current.preview, notes: [], record: null, ghost: false });
      return;
    }
    if (stranded(this.current!.stage, this.resetAt, this.vehicle!.state)) { const at = Math.min(this.resetAt, RUN_UP); this.place(at, false, this.rolling(at, true)); }
    else this.place(this.lesson?.goal === 'stop' ? Math.min(this.resetAt, this.current!.stage.road.length - 40) : this.resetAt, false, this.rolling(this.resetAt));
    this.remark('reset');
    if (this.lesson?.knock(99)) this.ui.penalty(0, `Bump ${this.lesson.bumps}`);
    this.ui.toast(++this.rescues % 4 === 3 && this.settings.help !== 'full' && !this.hired ? 'There is more driving help under Pause, Options' : why);
  }

  private setCamera(mode: CameraMode): void {
    this.applySettings({ ...this.settings, camera: mode });
    this.ui.settingsChanged();
  }

  private nextCamera(): void {
    if (this.arena?.survive) return;
    this.setCamera(DRIVE_CAMERAS[(DRIVE_CAMERAS.indexOf(this.mode) + 1) % DRIVE_CAMERAS.length]);
  }

  /** the race of two that is being driven here now */
  private get live(): Duel | null { return this.duel?.called && this.phase !== 'menu' && this.phase !== 'replay' ? this.duel : null; }

  /** A race of two runs on the clock both computers share. Nothing holds it up: a page that has slept has lost time, not a place in the race. */
  private raceTime(duel: Duel, stamp: number, dt: number): void {
    const until = duel.until(stamp);
    if (this.phase === 'intro') { this.intro = Math.max(0, INTRO + COUNTDOWN - until); if (until <= COUNTDOWN) this.skipIntro(); }
    if (this.phase === 'countdown') { this.count(Math.max(0, until)); }
    if (this.phase === 'running') {
      const late = -until - this.ticks * STEP;
      if (late > 0.1) this.ticks += Math.floor((late - 0.1) / STEP) + 1;
      this.accumulator = Math.max(0, -until - this.ticks * STEP);
    } else this.accumulator = Math.min(0.1, this.accumulator + dt);
    const ground = this.current!.ground;
    duel.update(stamp - STEP * 1000, (x, z) => ground.height(x, z));
    this.vehicle!.meet(this.world!.company ? duel.body(this.accumulator - STEP) : null, duel.theirCar, duel.lag); // what nobody can see is not in the way
  }

  /** tells the other computer about our car, and the picture about theirs */
  private exchange(duel: Duel, stamp: number): void {
    const { state } = this.vehicle!, { lights, horn } = this.scene, { rival } = duel, them = duel.theirs, f = this.rivalFrame;
    for (const event of this.events) duel.event(event);
    if (this.phase === 'running') duel.pass(state.s, this.ticks * STEP);
    duel.send(state, stamp - this.accumulator * 1000, (horn ? Signal.Horn : 0) | (lights.head ? Signal.Lamps : 0) | (lights.brake ? Signal.Brake : 0) | (lights.reverse ? Signal.Reverse : 0) | (this.phase === 'finished' ? Signal.Finished : 0) | (this.oleUntil > this.clock && this.phase === 'running' ? Signal.Cheer : 0));
    if (this.verge && them?.car === 'runnerbean') this.verge.hear(rival.events, this.clock);
    if (!duel.shown || !them || !this.world!.company) { this.scene.rival = null; return; }
    f.car = rival.car; f.id = them.car; f.livery = them.livery; f.metal = them.metal; f.tyres = fitted(them.tyres, this.current!.stage.spec); f.ringed = them.tyres !== 'team'; f.horn = rival.horn; f.hornKind = them.horn; f.mate = them.mate; f.events = rival.events; f.jumped = rival.jumped;
    f.lights.head = !!(rival.signals & Signal.Lamps); f.lights.brake = !!(rival.signals & Signal.Brake); f.lights.reverse = !!(rival.signals & Signal.Reverse);
    this.scene.rival = f;
  }

  private step(): void {
    const vehicle = this.vehicle!, car = vehicle.state, stage = this.current!.stage;
    const state = this.phase, live = !!this.live;
    const beforeS = car.s, beforeAir = car.airTime, fromEvents = this.events.length;
    copyCar(this.previous, car);
    if (vehicle instanceof HillBike) { this.ride(vehicle, fromEvents); return; }
    if (this.strip && state !== 'menu') { this.sprint(this.strip, fromEvents); return; }
    // Take the edge before input.step consumes a brief tap. A held button is one toot.
    if (state === 'running' && this.deeds && !this.gameControls && this.screen === 'drive' && this.input.tooted && !inShed(this.activeCar) && !this.shed.has('piggyback')) this.found(this.shed.deed('toots'));
    let controls = neutral;
    if (state === 'menu') controls = this.bot!.control(car, STEP);
    if (state === 'running' || state === 'countdown' || state === 'intro') {
      controls = this.gameControls === 'bot' ? this.bot!.control(car, STEP) : this.gameControls ?? (live && this.screen !== 'drive' ? car.speed > 0.8 ? rolling : neutral : this.input.step(car.speed, STEP, CAR_SPEC[this.activeCar].shed));
    }
    if (state === 'finished' && !this.arena && (car.speed > 0.8 || this.activeCar === 'soletrader' && car.speed >= 0.5)) {
      const bicycle = this.activeCar === 'secondwind'; controls = homeward(this.bot!.control(car, STEP), bicycle);
      if (stage.spec.back && car.speed > .8) controls[bicycle ? 'handbrake' : 'brake'] = 1; // 90 metres of road after the line
    }
    if (controls === rolling && this.activeCar === 'secondwind') controls = freewheel;
    if (this.field) { const { drivers } = this.field; for (let i = 0; i < drivers.length; i++) vehicle.meet(drivers[i]!.ghost ? null : drivers[i]!.car, drivers[i]!.who.car, NEWS, i, drivers[i]!.mass); this.field.step(STEP, car, this.activeCar, vehicle.mass); }
    if (this.passer && (state === 'running' || state === 'finished')) { this.passer.step(STEP, car, this.clock); vehicle.meet(this.passer.here ? this.passer.car : null, undefined, 0, 0, VAN.mass, VAN_SHAPE); }
    if (this.foe) { vehicle.meet(this.foe.car, this.foe.who.car, NEWS, 0, this.foe.mass); this.foe.step(STEP, car, this.activeCar, undefined, vehicle.mass); }
    if (this.field && car.joker && state === 'running' && this.aids.lane > 0) controls = this.field.care(STEP, car, controls, this.activeCar === 'secondwind');
    if (this.laps) vehicle.turnOff(state === 'running' && this.aids.lane > 0 && this.laps.due(car));
    this.hud.rear = controls.rear !== undefined;
    const flight = state === 'running' && (this.flowers || this.arena?.chain) ? this.shed.flight : null;
    if (this.arena?.survive?.squashed) controls = neutral;
    vehicle.step(STEP, flight ? flight.hands(car, controls) : controls, this.events);

    if (live && (state === 'intro' || state === 'countdown')) { /* see raceTime */ }
    else if (state === 'intro') {
      this.intro += STEP;
      if (this.intro >= INTRO || controls.throttle > 0.15 || controls.brake > 0.15) this.skipIntro();
    } else if (state === 'countdown') {
      this.count(Math.max(0, this.countdown - STEP));
    } else if (state === 'running') {
      if (this.activeCar === 'moonster' || inShed(this.activeCar)) {
        if (controls.aero && !this.pressing) { this.hud.presses!++; if (this.deeds && this.activeCar !== 'moonster') this.shed.used(this.activeCar); }
        this.pressing = !!controls.aero;
      }
      this.ticks++;
      this.trip = this.practice ? 0 : this.owned ? this.owned.strain.metres : this.trip + Math.abs(car.speed) * STEP;
      const time = this.clock;
      this.clock = this.ticks * STEP;
      if (this.arena) {
        const run = this.arena.chain ?? this.arena.survive, roses = run?.roses;
        this.arena.step(STEP, controls, this.events, this.input, fromEvents);
        if (run) {
          const flowers = run.roses - roses!, shout = this.clock >= this.oleUntil ? run.shout : '';
          if (flowers && (!this.roseAt || this.clock - this.roseAt > CHEER)) this.roseAt = this.clock;
          if (shout === 'ole') { this.oleUntil = this.clock + CHEER; this.ui.ole?.(); say('OLÉ!'); }
          if (shout === 'ooh') say('Ooh!');
          if (flowers || shout) this.events.push({ type: 'cheer', flowers, roses: run.roses, shout });
          run.shout = '';
          if (run.done) this.endShow(run);
        }
        return;
      }
      // The marshals have to light the flares while the driver can still see the arch.
      if (stage.spec.place === 'medina' && beforeS < stage.road.length - 46 && car.s >= stage.road.length - 46 && Math.abs(car.d) < 10 && this.saluteAt === Infinity) this.saluteAt = this.clock;
      if (this.verge && this.activeCar === 'runnerbean') this.verge.step(car, this.clock, this.events);
      const speed = Math.hypot(car.vel[0], car.vel[2]);
      this.topSpeed = Math.max(speed, this.topSpeed);
      if (this.deeds && !car.upsideDown && !car.airTime && !this.shed.has('boilwash')) this.found(this.shed.turned(car.angVel[1] * STEP, STEP));
      if (this.deeds) {
        this.found(this.shed.drove(car, speed, STEP));
        this.found(this.shed.coast(STEP, car.speed > 1 && !car.airTime && !car.upsideDown && controls.throttle < .05));
        if (!this.gameControls && this.screen === 'drive' && controls.throttle > .5 && controls.brake > .5 && !this.shed.has('soletrader')) this.found(this.shed.deed('both'));
      }
      const flown = this.airDistance;
      if (car.airTime > 0) this.airDistance += speed * STEP;
      else if (beforeAir > 0) {
        if (this.lesson?.goal === 'jump' && this.airDistance > 4) this.ui.toast(`${Math.floor(this.airDistance)} metres!`);
        if (this.deeds && this.airDistance >= JUMP && !this.shed.has('sidekick')) this.found(this.shed.deed('jump'));
        this.longestJump = Math.max(this.longestJump, this.airDistance); this.airDistance = 0;
      }
      if (this.practice) {
        const arch = this.practice.step(this.clock, this.previous.pos[2], car, speed, !car.airTime && beforeAir > 0 ? flown : 0, this.events, fromEvents, vehicle.gauges?.flick);
        if (arch !== undefined) this.missedStop(arch);
        else if (car.upsideDown || Math.abs(car.d) > 95) this.resetCar();
        return;
      }
      const partner = this.settings.coDriver;
      if (partner !== 'off') {
        if (car.airTime > 0.5 && beforeAir <= 0.5) this.remark('air');
        if (speed > 13 && car.d > -2 && car.d < 2) this.remark('praise');
        this.calls!.update(car.s, speed, this.clock, this.say, CO_DRIVER[partner].early);
      }
      for (let i = fromEvents; i < this.events.length; i++) {
        const event = this.events[i];
        this.tape.events.push({ time: this.clock, event });
        if (flight && event.type === 'trick') flight.trick(beforeAir);
        if (this.deeds) this.found(this.shed.event(this.activeCar, event, this.clock));
        else this.shed.tally(event);
        if (event.type === 'flick') this.ui.toast(this.lesson?.goal === 'flicks' ? `Flick ${++this.lesson.flicks}!` : 'Scandi flick!');
        if (event.type !== 'impact') continue;
        if (event.kind !== Hit.Pole && this.lesson?.knock(event.speed)) this.ui.penalty(0, `Bump ${this.lesson.bumps}`);
        if (event.speed > 5 && event.kind !== Hit.Pole) this.remark('crash');
        if (event.speed > 8 && event.kind !== Hit.Pole && !this.dazed && factsOf(stage.spec.place)?.lap) this.dazed = DAZED;
      }
      while (this.splitTimes.length < stage.splits.length && car.s >= stage.splits[this.splitTimes.length]) {
        const index = this.splitTimes.length, crossing = lineTime(beforeS, car.s, stage.splits[index], time, STEP);
        this.splitTimes.push(crossing);
        this.split(index, crossing, false);
      }
      const news = this.laps?.step(car); if (news === 'joker') this.ui.toast('Joker done!'); else if (news) this.ui.toast(this.laps!.lap < this.laps!.of ? `Lap ${this.laps!.lap} of ${this.laps!.of}` : this.laps!.jokers ? 'Last lap!' : 'Last lap! Take the joker!');
      this.trouble();
      const there = this.lesson?.step(STEP, car.s - stage.road.length, speed, text => this.ui.toast(text));
      if (there === 'there') { this.finish(this.clock); return; }
      if (there === 'again') { this.missedStop(stage.road.length); return; }
      const finish = arrived(stage.road, car) && this.lesson?.goal !== 'stop';
      if (this.parts.length && !finish && car.s >= this.parts[0]![0]) { let name = ''; while (this.parts.length && car.s >= this.parts[0]![0]) name = this.parts.shift()![1]; this.ui.toast(name); }
      if (!finish) this.recovery(controls, beforeS);
      if (flight?.step(car, beforeAir, flown, speed, this.activeCar === 'pogo')) {
        if (!this.shed.rose) {
          this.roseAt = this.clock;
          this.purse.roses();
          const frame = this.activeCar, body = bodyFor(frame, this.activeTruck?.body);
          this.shed.rose = monster(frame) && body && !this.purse.has('car:moonster') ? this.shed.catchRose(frame, body.id) : 'cheer';
          if (this.shed.won) this.purse.roses();
        }
        this.oleUntil = this.clock + CHEER;
        this.ui.ole?.(); say('OLÉ!');
      }
      if (finish) {
        const crossing = lineTime(beforeS, car.s, stage.road.length, time, STEP);
        interpolateCar(this.finishPose, this.previous, car, saturate((crossing - time) / STEP));
        this.finish(crossing, this.finishPose);
        return;
      }
      if (this.ticks % 2 === 0 || this.replayCut) {
        this.tape.push(car, this.clock, this.replayCut);
        this.replayCut = false;
      }
    } else if (state === 'menu' && (car.s >= stage.road.length - 15 || car.upsideDown || Math.abs(car.d) > 14)) {
      this.place(car.s >= stage.road.length - 15 ? 0 : Math.max(0, beforeS));
      this.bot = this.chauffeur();
    } else if (state === 'finished') {
      if (car.speed < 0.5 || stage.spec.back && car.s >= stage.road.length + 80) vehicle.setHeld(true);
      // Keep the roll past the flags in the film. The time and the ghost are already put away.
      if (this.saluteAt < Infinity && this.coast < 4 / STEP && ++this.coast % 2 === 0) this.tape.push(car, this.clock + this.coast * STEP);
    }
  }

  private missedStop(arch: number): void { this.place(arch - 70); this.ui.toast('Too far! Once more.'); }

  private found(id: ShedCar | null): void { if (id) this.ui.found?.(id); }

  private recovery(controls: Controls, beforeS: number): void {
    const car = this.vehicle!.state, { stage: { road }, ground } = this.current!;
    if (this.dazed && (this.dazed = Math.max(0, this.dazed - STEP)) === 0 && (car.speed < 16 || car.upsideDown)) { this.resetCar('Off you go again!'); return; }
    const at = clamp(Math.round(car.s - road.s0), 0, road.count - 1);
    const lane = car.joker && this.current!.stage.joker || road, on = Math.abs(car.d) <= room(lane, at, car.d);
    if (on && !car.upsideDown && car.airTime === 0) this.resetAt = car.s;
    if (this.deeds) this.found(this.shed.rest(STEP, on && !car.upsideDown && !car.airTime && car.vel[0] ** 2 + car.vel[2] ** 2 < .16, controls));
    this.timeOff = on ? 0 : this.timeOff + STEP; if (this.timeOff > 2.5) this.remark('offroad');
    const parking = this.lesson?.goal === 'stop' && car.s > road.length - 60; // there one may well have to go back a little
    this.timeWrong = car.s < beforeS - 0.013 && !parking ? this.timeWrong + STEP : Math.max(0, this.timeWrong - STEP * 2); if (this.timeWrong >= 2) this.remark('wrongway');
    const closed = offLimits(this.current!.stage, car), help = this.rescue.step(car, controls, road.wide ? lane : road, ground, STEP, closed || overEdge(this.current!.stage, car, at), this.activeCar === 'secondwind'); // the two ways of a fork have bands of their own
    if (help === 'water') this.resetCar(tooHot(this.current!.stage.props, car.pos[0], car.pos[2]) ? 'Phew, hot! Back on the road' : 'Fished out of the water');
    else if (help === 'edge') this.resetCar('Caught you! Back on the road');
    else if (help === 'road') this.resetCar(closed && !car.upsideDown ? 'The joker is closed' : undefined);
  }

  private split(index: number, time: number, finish: boolean): void {
    const best = this.record?.splits[index];
    const split = this.splitEvent;
    split.index = index; split.time = time; split.finish = finish;
    split.against = best === undefined ? 'none' : 'best';
    split.delta = best === undefined ? NaN : time - best;
    const { stage } = this.current!; split.place = this.hired ? this.privateer.placeAt(time, finish ? 1 : stage.splits[index]! / stage.road.length) || undefined : this.job && !this.lesson ? this.career.placeAt(this.job, time, finish ? 1 : stage.splits[index]! / stage.road.length, this.activeCar) : undefined;
    if (!finish && Math.abs(split.delta) > 0.05) this.remark(split.delta < 0 ? 'splitup' : 'splitdown');
    this.ui.split(split);
    if (finish) this.audio.ui('finish');
  }

  private endShow(run: Chain | Survive) {
    const { spec, medals } = this.current!.stage;
    this.phase = 'finished'; this.vehicle!.setHeld(true);
    const dodge = 'won' in run ? run : null, points = 'score' in run ? run : null;
    const record = !this.records.trying && this.ringBest.finish(points?.score ?? 0, dodge?.won ? dodge.count : 0, dodge?.roses);
    this.results = {
      spec, time: dodge ? SECONDS - dodge.seconds : this.clock,
      dodge: dodge ? { won: dodge.won, count: dodge.count, roses: dodge.roses, best: this.ringBest.trucks, flowers: this.ringBest.roses } : undefined,
      ring: points ? { score: points.score, roses: points.roses, cups: points.cups, highest: points.highest, best: this.ringBest.score } : undefined,
      penalty: 0, medal: null, medals, splits: [], against: 'none', previousBest: null, record,
      topSpeed: 0, longestJump: 0, next: null, reward: null,
    };
    this.ui.go('results', this.results);
  }

  private finish(time: number, pose = this.vehicle!.state): void {
    if (this.arena) return;
    const { stage } = this.current!, spec = stage.spec, record = this.record, late = this.laps?.penalty ?? 0; if (late) { this.ui.penalty(late, 'No joker'); time += late; }
    this.clock = time;
    this.phase = 'finished'; this.audioFrame.easing = this.vehicle!.state.throttle; // the computer takes its foot off at once, and it sounded as if somebody had switched the engine off
    while (this.splitTimes.length < stage.splits.length) this.splitTimes.push(time);
    this.splitTimes.push(time);
    this.split(stage.splits.length, time, true);
    if (this.tape.duration < time) this.tape.push(pose, time, this.replayCut);
    if (this.deeds && time < 1800 && !this.shed.has('margherita')) this.shed.deed('finish');
    if (this.deeds && this.audioFrame.rain > .3 && !this.shed.has('kettle')) this.shed.deed('rain');
    if (this.deeds && this.topSpeed < SLOW && !this.shed.has('greatgrandad')) this.shed.deed('slow');
    if (this.deeds && LOOK_ICON[spec.look] === 'night' && !this.shed.has('soupkitchen')) this.shed.deed('supper');
    if (this.deeds && spec.look === 'sakura_morning' && !this.shed.has('fullenglish')) this.shed.deed('breakfast');
    const ascent = spec.place === 'nose' && !this.hired ? noseTimes(this.activeCar, this.activeReal) : null;
    const { job, justForFun } = this, medals = ascent ?? dustTimes(spec.id, this.activeCar, this.activeReal) ?? roadMedals(stage.medals, this.activeReal), heat = !!this.requested!.options.cross?.heat, standing = this.field?.table('You', time, heat) ?? null, medal = job || heat || justForFun ? null : standing ? ([null, 'gold', 'silver', 'bronze'] as const)[standing.place] ?? null : awardMedal(time, medals), isRecord = !justForFun && !job && !heat && (!record || time < record.best);
    if (this.deeds && medal === null && !justForFun && !heat && !standing && !this.shed.has('longweekend')) this.shed.deed('late');
    const fixed = STAGES.findIndex(s => s.id === spec.id), locked = !job && !spec.back && !this.openWay(spec);
    this.results = {
      spec, time, penalty: late, medal, medals, standing, cup: this.requested!.options.rxwc !== undefined ? 'rxwc' : undefined,
      splits: this.splitTimes.map((split, i) => ({ time: split, delta: record?.splits[i] === undefined ? NaN : split - record.splits[i] })),
      against: record ? 'best' : 'none', previousBest: record?.best ?? null, record: isRecord,
      topSpeed: this.topSpeed, longestJump: this.longestJump, next: justForFun || fixed < 0 ? null : STAGES[fixed + 1] ?? null, reward: null,
    };
    if (this.shed.rose) this.results.rose = this.shed.rose;
    if (this.shed.fresh.length) this.results.found = this.shed.fresh.slice();
    // the shed keeps a book of its own for each machine, motorbikes included
    const car = this.activeCar, own = special(car) && !job && !this.duel?.racing ? { car, before: this.shed.best(car, recordKey(spec) + (heat ? '.one' : '') /* a heat has one lap; times under '.heat' are from when it had three */, time), counts: Object.fromEntries(this.shed.counts) } : null;
    if (justForFun) {
      this.audio.music('results');
      if (this.duel?.racing) { this.duel.done(time); this.changeCar(true); this.ui.go('lobby'); this.audio.ui('finish'); return; }
      if (own && inShed(own.car)) {
        this.results.shed = { ...own, car: own.car };
        if (bodyFor(car, this.activeTruck?.body)?.jet) this.results.shed.jet = true;
        if (this.foe) { const lead = this.foe.lead(time); this.results.rival = { name: this.foe.who.name, won: lead > 0, by: Math.abs(lead) }; }
      }
      this.ui.go('results', this.results); return;
    }
    if (ascent) this.results.ascent = { car: this.activeCar, board: noseTable(this.activeCar, this.activeReal, time)! };
    else if (own) this.results.bike = own;
    if (job) this.results.career = this.career.finish(job, { time, bumps: this.lesson?.bumps ?? 0, jump: this.longestJump, speed: this.topSpeed, flicks: this.lesson?.flicks ?? 0 }, this.activeCar);
    if (this.hired) { // no medal, no record, no coins
      const privateer = this.privateer.finish({ time, bumps: this.lesson?.bumps ?? 0, jump: this.longestJump, speed: this.topSpeed, flicks: this.lesson?.flicks ?? 0, table: standing?.table, ...(this.foe && { foe: time + this.foe.lead(time) }) }, this.toll);
      if (!privateer) { this.quit(); this.ui.toast(MOVED); return; }
      privateer.tractor = tractor(this.purse, this.privateer.village);
      Object.assign(this.results, { medal: null, record: false, next: null, privateer }); this.audio.music('results'); this.ui.go('results', this.results); return;
    }
    if (standing) this.lastForm.set(spec.id, formOf(stage, time));
    if (heat) { this.audio.music('results'); this.ui.go('results', this.results); return; } // it only says where one stands in the final
    // On a circuit the best place counts, whenever that was, and the best time beside it.
    if ((standing || spec.back) && record && !isRecord && gradeOf(medal) > gradeOf(record.medal)) {
      const id = recordKey(spec, this.activeReal); this.records.save(id, { ...record, medal }, this.records.ghost(id));
    }
    const wanted = job || standing ? null : platinumOf(spec, this.activeReal), shone = !!wanted && time <= wanted, first = shone && !record?.platinum, platinum = first ? wanted : record?.platinum;
    // a car with fans may win it too, but the island asks for one without
    const fair = record?.platinum && record.fair !== false || shone && !CAR_SPEC[this.activeCar].fan && !inShed(this.activeCar) /* some of their horns push */, honour = platinum && { platinum, fair }; if (platinum) this.results.platinum = { time: platinum, first };
    if (isRecord) {
      const ghost = standing && !spec.back ? null : packGhost(this.tape, stage.road, spec, this.activeCar);
      const id = recordKey(spec, this.activeReal, this.activeCar);
      if (!this.records.trying) this.memoryGhost = ghost ? { id, data: ghost } : null;
      this.records.save(id, { best: time, medal, ...honour, splits: this.splitTimes.slice() }, ghost);
    } else if (honour && (first || fair !== (record!.fair !== false))) { const id = recordKey(spec, this.activeReal); this.records.save(id, { ...record!, ...honour }, this.records.ghost(id)); } // not the best time, and an honour all the same
    if (!spec.back && standing?.place === 1 && CAR_SPEC[this.activeCar].dots) this.purse.dot();
    if (standing) this.beaten = standing.place === 1 ? Math.min(0, this.beaten) - 1 : standing.place > 2 ? Math.max(0, this.beaten) + 1 : this.beaten;
    const lead = this.foe?.lead(time) ?? 0, won = lead > 0; if (this.foe) { this.results.rival = { name: this.foe.who.name, won, by: Math.abs(lead) }; this.lost = won ? Math.min(0, this.lost) - 1 : Math.max(0, this.lost) + 1; }
    if (ascent) {
      this.audio.music('results');
      if (isRecord && record) this.tell(['newrecord'], true); else if (medal) this.tell(['praise1'], true);
      this.ui.go('results', this.results); return;
    }
    const mine = this.results.car = job || this.laps ? null : this.carMedals.finish(this.activeCar, spec, time, this.activeReal);
    const reward = this.results.reward = job ? this.results.career!.reward : this.purse.finish(medal, isRecord, won, (mine?.coins ?? 0) + (first ? PLATINUM_PAY : 0));
    const { rwc, rxwc, dust } = this.requested!.options; if (dust !== undefined) { this.results.dust = this.dust.finish(dust, spec, this.activeCar, time, this.activeReal) ?? undefined; if (this.results.dust) this.results.medals = this.results.dust.medals; } if (rxwc !== undefined && standing) this.results.rxwc = this.crossSeason.finish(rxwc, spec, this.activeCar, time, standing.table[0]!.time) ?? undefined;
    if (rwc !== undefined) this.results.rwc = this.season.finish(rwc, spec, this.activeCar, time, stage.medals.gold) ?? undefined;
    this.audio.music('results');
    if (locked && (medal || mine?.medal) && !this.records.trying) this.results.opened = this.openWay(spec) ?? undefined;
    if (isRecord && (medal || record)) this.tell(['newrecord'], true); else if (medal || won) this.tell(['praise' + (Math.floor(time * 10) % 6 + 1)], true);
    if (this.duel?.racing) { this.duel.done(time); this.changeCar(true); this.ui.go('lobby', reward); this.audio.ui(medal ? 'medal' : 'finish'); return; }
    this.ui.go('results', this.results);
  }

  private watchReplay(): void {
    if (this.tape.count < 2) return;
    if (this.vehicle instanceof HillBike) {
      if (this.phase !== 'finished') return;
      // Even a very quick press deserves the whole fall. Only the film wants these last few thumps.
      const from = this.events.length;
      for (let i = Math.round((RUN_OUT - this.vehicle.after) / STEP); i > 0; i--) this.ride(this.vehicle, this.events.length);
      this.events.length = from;
    } else if (!this.results && !this.strip?.over) return;
    this.phase = 'replay';
    this.playback.speed = 1;
    this.playback.duration = this.tape.duration;
    this.playback.playing = true;
    this.seek(0);
    this.chooseReplayView(0);
    this.audio.music('none');
    this.ui.go('replay');
  }

  private seek(time: number): void {
    this.playback.time = clamp(time, 0, this.playback.duration);
    this.showSalute = this.playback.time === 0; // only a continuous showing, never on a seek into the film
    this.audioFrame.sought = true;
    this.replaySample = -1;
    this.rig?.cut();
    this.world?.resetCar();
    let lo = 0, hi = this.tape.events.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (this.tape.events[mid].time < this.playback.time) lo = mid + 1; else hi = mid;
    }
    this.replayEvent = lo;
  }

  private chooseReplayView(index: number): void {
    this.replayView = (index + REPLAY_VIEWS.length) % REPLAY_VIEWS.length;
    this.playback.cameraName = REPLAY_VIEWS[this.replayView].name;
    this.rig?.cut();
  }

  private replayCommand(command: ReplayCommand): void {
    if (command.type === 'exit') {
      const quiet = this.vehicle instanceof HillBike || !!this.strip; if (!this.results && !quiet) return;
      this.playback.playing = false;
      this.phase = 'finished';
      this.syncPose();
      if (this.results) this.audio.music('results');
      return;
    }
    if (this.phase !== 'replay') return;
    switch (command.type) {
      case 'toggle':
        if (!this.playback.playing && this.playback.time >= this.playback.duration) this.seek(0);
        this.playback.playing = !this.playback.playing;
        break;
      case 'speed': this.playback.speed = clamp(command.value, 0.25, 4); break;
      case 'seek': this.seek(command.time); break;
      case 'step': this.playback.playing = false; this.seek(this.playback.time + command.seconds); break;
      case 'camera': this.chooseReplayView(this.replayView + command.step); break;
    }
  }

  private replayFrame(dt: number): void {
    const playback = this.playback;
    if (playback.playing && dt > 0) {
      playback.time = Math.min(playback.duration, playback.time + dt * playback.speed);
      while (this.replayEvent < this.tape.events.length && this.tape.events[this.replayEvent].time <= playback.time) {
        this.events.push(this.tape.events[this.replayEvent++].event);
      }
      if (playback.time >= playback.duration) playback.playing = false;
    }
    const sample = this.tape.sample(playback.time, this.pictured);
    for (let i = Math.max(0, this.replaySample + 1); this.replaySample >= 0 && i <= sample; i++) {
      if (this.tape.cutAt(i)) { this.rig?.cut(); this.world?.resetCar(); break; }
    }
    this.replaySample = sample;
    this.ui.replay(playback);
  }

  private async photoShoot(): Promise<void> {
    try {
      const blob = await this.world?.snapshot();
      if (!blob) throw new Error('Empty picture');
      this.ui.toast(await keep(blob, 'flat-over-crest.png'));
    } catch { this.ui.toast('The picture could not be saved'); }
  }

  private updateHud(): void {
    const car = this.pictured, h = this.hud, { strip } = this;
    const displayTime = strip ? strip.mine.time || Math.max(0, strip.now - strip.mine.green - STEP + this.accumulator) : this.phase === 'running' ? Math.max(0, this.clock - STEP + this.accumulator) : 0;
    h.speed = car.speed; h.gear = car.gear; h.rpm = car.rpm; h.power = car.power; h.fan = car.fan; h.kw = car.power === undefined ? undefined : this.vehicle!.gauges?.kw; h.cockpit = this.mode === 'cockpit'; h.trip = this.trip;
    h.pose = car; h.aids = this.vehicle!.gauges; h.strain = this.owned?.strain; h.lamps = this.scene.lights.head;
    h.others = this.field?.drivers; h.ring = this.arena?.chain; h.dodge = this.arena?.survive;
    h.dodge?.point(this.scene.camera, window.innerWidth / Math.max(1, window.innerHeight));
    if (!this.field && this.scene.rival) {
      this.opponent[0] = this.scene.rival; h.others = this.opponent;
    }
    h.strip = strip ?? undefined; h.shiftLight = strip ? strip.mine.light === 4 : car.power === undefined && car.gear > 0 && car.gear < this.topGear && !car.shifting && car.rpm >= this.up;
    h.s = car.s; h.time = displayTime; h.race = this.field && this.laps ? this.race : null; if (h.race && this.field && this.laps) { const { race, laps } = this; race.place = this.field.place(car.s); race.of = this.field.drivers.length + 1; race.lap = laps.lap; race.laps = laps.of; race.joker = this.current!.stage.joker ? laps.jokers > 0 : null; }
    h.climb = this.vehicle instanceof HillBike ? this.vehicle : undefined;
    if (h.climb) h.climbTry = this.round.tries.length + 1;
    h.countdown = this.practice || strip || h.climb || this.phase === 'intro' ? -10 : this.phase === 'countdown' ? this.countdown : -displayTime;
    h.wrongWay = this.timeWrong >= 2;
    h.resetPrompt = strip ? this.timeOff > 2 : this.rescue.hint;
    h.photoHint = !this.practice && !strip && this.phase === 'running' && car.speed < 0.2 && this.clock > 8 && !h.resetPrompt && !this.duel?.racing;
    h.ghostGap = this.duel?.racing ? this.phase === 'running' ? this.duel.gap(car.s, displayTime) : NaN : this.foe ? this.phase === 'running' ? this.foe.gap(car.s, displayTime) : NaN : this.ghost && this.phase === 'running' ? displayTime - this.ghost.atDistance(car.s) : NaN;
    if (h.climb?.down) h.ghostGap = NaN;
    h.ghostS = this.scene.rival?.car.s ?? this.ghost?.s ?? NaN;
    this.ui.hud(h);
  }

  private draw(dt: number, paused: boolean, foreground: boolean): void {
    this.scene.dots = this.purse.dots;
    const scene = this.scene, car = this.pictured, rig = this.rig!, stage = this.current!.stage, state = this.phase;
    const isPhoto = this.screen === 'photo', replay = state === 'replay';
    const view = isPhoto ? 'photo' : replay ? REPLAY_VIEWS[this.replayView].mode
      : state === 'menu' || this.screen === 'loading' ? 'menu' : state === 'intro' ? 'intro' : this.arena?.survive ? 'chase' : this.strip?.cord ? 'chute' : this.mode;
    for (let i = 0; i < this.events.length; i++) {
      const event = this.events[i];
      if (event.type === 'trick' && event.what === 'jack' && car.shed?.[2] && state === 'running') {
        this.rumbleHit = Math.max(this.rumbleHit, .65);
        this.rumbleLight = Math.max(this.rumbleLight, .38);
      }
      if (event.type === 'impact' || event.type === 'land') {
        const hard = event.speed * (event.type === 'impact' && event.kind === Hit.Pole ? 0.12 : event.type === 'impact' && (event.kind === Hit.Fence || event.kind === Hit.Block) ? 0.4 : 1); // a pole is a tap, no more
        rig.bump(hard / (event.type === 'impact' ? 15 : 11));
        if (state === 'running') {
          this.rumbleHit = Math.max(this.rumbleHit, clamp(hard / 27, 0, 0.58));
          this.rumbleLight = Math.max(this.rumbleLight, clamp(hard / 35, 0, 0.42));
        }
      }
    }
    const time = paused ? 0 : replay ? dt * this.playback.speed : dt;
    scene.cheese = this.vehicle instanceof HillBike ? this.vehicle.cheese?.show(replay ? this.playback.time : undefined) : undefined;
    rig.downhill = scene.cheese?.down ? scene.cheese : undefined;
    rig.update(car, view, this.screen === 'drive' && this.input.lookBack && !isPhoto, this.settings.cameraShake,
      isPhoto && foreground ? dt : replay && foreground ? dt : time, saturate(this.intro / INTRO), this.photo.focal, this.screen === 'drive' && foreground ? this.input.lookAside : 0);
    scene.dt = time;
    const age = (replay ? this.playback.time : this.clock + this.coast * STEP) - this.saluteAt;
    const celebrating = age >= 0 && age < 3.8 && (replay ? this.showSalute : state === 'running' || state === 'finished');
    scene.salute = celebrating ? (this.hired || this.requested?.options.dust !== undefined ? 1 : .42) * (this.settings.quality === 'low' ? .4 : 1) : 0;
    scene.car = car; scene.pillion = this.settings.coDriver !== 'off' && !stage.spec.hill && !this.current?.stage.road.lap && !this.strip; // round a circuit and down the strip everybody is alone
    if (replay) { this.reel.time = this.playback.time; scene.reel = this.reel; } else scene.reel = null;
    scene.strip = this.strip?.view(this.settings.units === 'mph' ? 2.23694 : 3.6, replay ? this.strip.zero + this.playback.time : undefined);
    // The downhill film includes the starter lowering the flag. The race clock starts when it hits the grass.
    const ghostTime = Math.max(0, (rig.downhill ? this.ticks * STEP : this.clock) - STEP + this.accumulator);
    scene.rose = state === 'running' && this.roseAt ? ghostTime - this.roseAt : undefined;
    if (this.verge) scene.parked = state === 'menu' ? null : this.verge.show(car, replay ? this.playback.time : ghostTime);
    scene.ghost = this.ghost && state === 'running' && (!stage.spec.hill || ghostTime > .3) && ghostTime <= this.ghost.duration ? this.ghost.sample(ghostTime) : null;
    if (rig.downhill && scene.ghost) slideWithBike(scene.ghost);
    scene.lens = isPhoto || replay && this.replayView === 0 ? this.lens : null;
    this.lens.focus = rig.focusDistance(car); this.lens.fstop = isPhoto ? this.photo.aperture : 5.6;
    scene.exposure = isPhoto ? this.photo.exposure : 0; scene.begun = replay ? this.playback.time : state === 'running' ? this.clock : 0;
    scene.odometer = this.dials?.odometer !== undefined && this.hired && !replay ? this.dials.odometer + this.trip : undefined;
    scene.filter = isPhoto ? this.photo.filter : 'none';
    scene.lights.head = AIRS[stage.spec.look].lamps >= 0.4;
    this.brakeLit = car.brake > 0.1 || car.handbrake > 0.15 || recharging(car) ? 0.12 : Math.max(0, this.brakeLit - time); scene.lights.brake = this.brakeLit > 0; // a touch of the pedal is no camera flash
    scene.lights.reverse = car.gear < 0;
    const m = this.motor; scene.bare = m ? this.bare : undefined; scene.battered = m ? this.bruises : undefined; scene.fumes = undefined; scene.lights.power = undefined;
    if (m) { const { strain } = this.owned ?? {}, dark = (strain?.ills.lamp ?? ill(m, 'lamp')) >= TROUBLE; scene.lights.power = (m.parts.lamps ? 1 : 0.55) * (dark ? 0.55 : 1); if (strain && this.phase !== 'replay') { this.fumes[0] = strain.smoke; this.fumes[1] = strain.steam; scene.fumes = this.fumes; } }
    scene.horn = !paused && foreground && this.screen === 'drive' && (this.phase === 'countdown' || this.phase === 'running') && (this.input.horn || this.looms() || this.activeCar === 'secondwind' && !!pedalState(car.shed, scene.hill)?.[3]);
    this.updateAudio(time, paused);
    if (this.screen === 'drive') this.updateHud();
    this.world!.frame(scene);
    if (this.unveil && !--this.unveil) void this.reveal();
  }
  /** the photograph and the loading page go once there is really something behind them: the first time ever, the card takes seconds to draw a stage */
  private async reveal(): Promise<void> { this.held = this.phase === 'menu'; await this.world!.settled(); this.held = false; if (this.current) this.ui.scenery(null); }

  private updateAudio(dt: number, paused: boolean): void {
    const audio = this.audioFrame, cam = audio.camera, scene = this.scene.camera, car = this.pictured;
    cam.mode = scene.mode;
    for (let i = 0; i < 3; i++) {
      cam.forward[i] = -scene.back[i];
      cam.vel[i] = dt > 0 && !scene.cut ? clamp((scene.pos[i] - this.audioPos[i]) / dt, -85, 85) : 0;
      this.audioPos[i] = scene.pos[i];
    }
    let crowdDist = Infinity;
    for (let i = 0; i < this.crowds.length; i++) {
      const c = this.crowds[i], dx = scene.pos[0] - c.x, dz = scene.pos[2] - c.z;
      crowdDist = Math.min(crowdDist, dx * dx + dz * dz);
    }
    audio.crowdDistance = Math.sqrt(crowdDist);
    audio.horn = this.scene.horn; audio.hill = this.scene.hill; audio.cheese = this.scene.cheese;
    this.cheer = audio.horn ? 1 : Math.max(0, this.cheer - dt * 0.55); // they answer the horn, and calm down again
    if (this.scene.hill && this.vehicle instanceof HillBike) {
      this.scene.cheering = crowd(audio, this.vehicle.hill, car, this.cheer, this.settings.units === 'mph');
    } else {
      this.scene.cheering = false;
      audio.crowd = saturate(1 - audio.crowdDistance / 70) * lerp(0.42, 1, Math.max(this.cheer, saturate(Math.abs(car.speed) / 29))) * (1 + 0.5 * this.cheer);
      if (this.arena) {
        const link = this.arena.chain?.chain ?? 0;
        audio.crowdDistance = Math.min(audio.crowdDistance, 29 - 3 * link);
        audio.crowd = Math.max(audio.crowd, .24 + .083 * link);
      }
      // At the other end of the table only the cheer travels.
      if (this.phase === 'running' && (this.oleUntil > this.clock || this.live?.shown && this.live.rival.signals & Signal.Cheer)) {
        audio.crowdDistance = Math.min(audio.crowdDistance, 2);
        audio.crowd = Math.max(audio.crowd, 1);
      }
    }
    audio.forest = factsOf(audio.place)?.woods ?? (audio.place === 'glen' || audio.place === 'jarvi' ? 0.82 : audio.place === 'terra' ? 0.16 : 0.46);
    audio.heard = this.world?.heard ?? 0; audio.paused = paused; audio.rival = this.scene.rival; audio.others = this.heard.length ? this.heard : this.scene.others;
    audio.servo = this.blade(dt, this.activeCar, car, false); if (audio.easing) audio.easing = this.phase === 'finished' ? Math.max(0, audio.easing - dt / 0.9) : 0;
    audio.replaySpeed = this.phase === 'replay' ? this.playback.speed : 1;
    this.audio.update(dt, audio);
    audio.sought = false;
    if (!paused && this.greeting.length) { if (this.phase === 'intro' || this.phase === 'countdown') this.tell(this.greeting, true); this.greeting = []; }
    if (!paused) { for (let i = 0; i < this.events.length; i++) this.audio.event(this.events[i]); for (const t of this.world!.thuds) this.audio.thud(t); }
    // what is heard is seen: only for the picture, after the film and the other player have got theirs. The tractor has its own time for it
    if (this.audio.bang() > 0.25 && !paused && !this.arena?.survive && (!CAR_SPEC[this.activeCar].up || monsterFrame(this.activeCar))) this.events.push(FLAME);
    if (this.audio.bang(true) > 0.25 && this.scene.rival && !paused && (!CAR_SPEC[this.scene.rival.id].up || monsterFrame(this.scene.rival.id))) this.duel?.rival.events.push(FLAME);
    if (this.phase !== 'running' || paused || !this.settings.rumble || this.clock < this.rumbleAt) return;
    if (audio.cheese) this.rumbleHit = Math.max(this.rumbleHit, tremor(audio.cheese, car));
    let slip = 0, rough = 0;
    for (let i = 0; i < 4; i++) {
      const w = car.wheels[i];
      if (!w.contact) continue;
      slip = Math.max(slip, Math.abs(w.slipLong));
      rough += w.surface === Surface.Tarmac || w.surface === Surface.WetTarmac ? 0 : Math.abs(w.travel);
    }
    const light = Math.min(0.15, rough * 0.95) * saturate(Math.abs(car.speed) / 20) + Math.min(0.12, slip * 0.012);
    const feet = this.activeCar === 'secondwind' && pedalState(car.shed, this.scene.hill);
    const parp = feet && feet[3] ? (.14 + .42 * feet[0]) * (.78 + .22 * Math.sin(flaps(feet[3], feet[0]) * 6.283185)) : 0;
    const pull = parp || 0.16 * (CAR_SPEC[this.activeCar].brawn ?? 0) * car.throttle * car.boost; // one has it in one's hands
    if (light > 0.022 || Math.max(this.rumbleHit, pull) > 0.02) this.input.rumble(Math.max(this.rumbleHit, pull), Math.max(light, this.rumbleLight), 85);
    this.rumbleAt = this.clock + 0.081;
    this.rumbleHit = this.rumbleLight = 0;
  }

  /** The menus show the chosen car in the garage: within seconds of the start, whatever the scenery is doing, and out of a paused run too. */
  private sight = { look: '', pictures: 0, taken: '', front: false };
  /** once the car has stood there for a moment: a small picture of it for the other pages, and a better one as soon as it is seen from the front */
  private portrait(): void {
    const { car, metal } = this.settings, standing = this.world!.standing, look = JSON.stringify([standing, liveryOf(this.settings), metal]), k = this.sight;
    if (look !== k.look || this.showroom.scene.doors) { k.look = look; k.pictures = 0; }
    if (standing !== car || ++k.pictures < (CAR_SPEC[car].doors ? 110 : 24) || k.taken === look && (k.front || !this.showroom.front)) return; // doors take a while to come down
    k.taken = look; k.front = this.showroom.front; this.ui.portrait(shownOn(this.canvas), this.showroom.box(innerWidth / innerHeight));
  }

  /** which way the motor of the spoiler turns: the same reckoning as in the picture (src/gfx/car.ts) */
  private blade(dt: number, id: CarId, car: VehicleState, parked: boolean): number {
    if (!CAR_SPEC[id].pops || !(dt > 0)) return 0;
    this.popup.update(dt, car.pos, car.speed, parked ? car.throttle > 0.04 || car.rpm > CAR_SPEC[id].limit * 0.5 : car.blade); return this.popup.way;
  }

  /** The engine of the car in the garage, for as long as it is really seen there. A tap on the screen is a short stab at the pedal, however short */
  /** The Daft and its brother announce themselves as the van of The Big Nothing does: long, short, short, and once more when they are past */
  private looms(): boolean {
    const { car, rival, others } = this.scene; if (!car || !CAR_SPEC[this.activeCar].brawn || this.phase !== 'running') return false;
    for (let i = -1; i < (others?.length ?? 0); i++) { const by = i < 0 ? rival : others![i]; if (by && !by.ghost && car.speed > by.car.speed + 5 && horn(car.s - by.car.s)) return true; }
    return false;
  }
  private readonly popup = new Popup(); private readonly revving = new Revving(); private press = { on: false, until: 0 }; private buzzAt = 0;
  private rollers?: { drive: Drive; time: number; pressure: Pressure };
  private rev(dt: number, stamp: number, foreground: boolean): void {
    const { revving, showroom } = this, id = this.home && this.screen === 'garage' && foreground && this.audioStarted ? this.world!.standing : null, car = showroom.scene.car!;
    if (this.screen !== 'garage') this.press.on = false;
    const run = this.rollers;
    if (run && this.screen === 'privateer' && this.motor && foreground && run.time < 5.25) {
      const { drive:d, pressure } = run;
      run.time += dt; const t = run.time, up = t < 4, gas = up ? 1 : 0, start = CAR_SPEC[this.motor.id].electric ? 0 : d.idle;
      car.gear = 0; car.throttle = gas; car.power = gas; car.limiter = car.shifting = false;
      car.rpm = start+(d.limit-start)*(up ? t/4 : saturate(1-(t-4)/1.18));
      if (d.charge) { pressure.tick(d,car.rpm,gas,false,dt,20); car.boost = pressure.boost; }
      else car.boost = d.turboShare ? gas*saturate((car.rpm-d.boostStart)/(d.boostFull-d.boostStart)) : 0;
      showroom.twist = up ? .26 : -.4;
      this.audio.rev(this.motor.id,car,saturate((5.25-t)*3),0,d); return;
    }
    this.rollers = undefined;
    const foot = id ? this.press.on || performance.now() < this.press.until ? 1 : this.input.foot : 0;
    if (revving.update(dt, foot, id, car, this.real)) this.audio.crank();
    this.audio.rev(revving.running && revving.loud ? id : null, car, revving.loud, id ? this.blade(dt, id, car, true) : 0); showroom.twist = revving.twist;
    if (!revving.loud || !this.settings.rumble || stamp < this.buzzAt) return;
    this.buzzAt = stamp + 80; this.input.rumble(car.limiter ? 0.3 : 0, Math.min(0.28, 0.05 + 0.25 * car.throttle), 90);
  }

  private showHome(dt: number): boolean {
    let shown = false;
    if (this.world && !document.hidden && (this.sample || this.screen === 'garage' || this.phase === 'menu' && HOME.has(this.screen))) {
      if (!this.home) this.showroom.enter();
      // When the sheet has come off in the garage, step back to take in the reader as well.
      const onShow = this.showroom.scene.shed, before = onShow?.pull ?? -1;
      if (this.screen === 'garage' && !this.sample && onShow?.id === 'piggyback' && !onShow.standing && (onShow.pull ?? -1) >= 1.5) this.sheet();
      const round = !!this.sample || ROUND.has(this.screen), id = this.showroom.scene.dealer ?? this.world.standing ?? this.settings.car, fit = (this.settings.cars[id] ?? this.settings.cars[this.settings.car]).fit, look = this.screen === 'setup' ? this.fitting ?? 'menu' : this.screen === 'stickers' ? 'stickers' : this.screen === 'privateer' ? 'beside' : round ? 'round' : 'menu';
      this.showroom.scene.learner = this.learner; this.showroom.scene.alone = !!CAR_SPEC[id].cross && this.settings.taken.rally !== id; /* the second seat goes in once it is taken for a rally */ this.showroom.scene.bare = this.motor ? this.bare : undefined; this.showroom.scene.battered = this.motor ? this.bruises : undefined;
      try { const scene = this.showroom.update(dt, id, look, innerWidth / innerHeight, round && this.doors, fit, fitted(fit.tyres, this.ahead), liftOf(fit)); shown = this.world.garage(this.house && !this.motor ? { ...scene, car: null } : scene); if (shown && !scene.shed && this.screen !== 'setup' && !this.house) this.portrait(); }
      catch (error) { console.error(error); this.fail('The graphics stopped drawing. Reload the game to continue.'); return true; }
      if (onShow?.red && shown) {
        const t = onShow.pull ?? -1;
        if (before < .1 && t >= .1) this.audio.honk('cow');
        if (before < .64 && t >= .64) this.audio.honk('own');
      }
    }
    if (shown !== this.home) { this.home = shown; this.ui.indoors(shown); if (!shown) this.rig?.cut(); }
    if (!shown) return false;
    if (this.unveil) { this.unveil = 0; this.ui.scenery(null); }
    this.audioFrame.paused = true; this.audio.update(dt, this.audioFrame);
    return true;
  }

  private frame = (stamp: number): void => {
    if (this.error) return;
    nextPicture(this.frame);
    const dt = this.previousStamp ? clamp((stamp - this.previousStamp) / 1000, 0, 0.1) : 0;
    this.previousStamp = stamp;
    const foreground = !document.hidden && this.focus;
    this.input.poll(stamp / 1000, dt, foreground);
    if (this.opening && this.world && this.home) {
      const { quality, volumes } = this.settings;
      if (this.opening.frame(this.world.r, quality === 'medium', volumes.master && volumes.music ? this.audio.musicBus : undefined, !this.current && !!this.building)) return;
    }
    if (this.privateer.noPicture) { if (this.screen !== 'privateer') this.fail('The graphics card gave up. Reload the game to continue.'); return; }
    if (this.waiting && this.duel?.called) { const loaded = this.waiting; this.waiting = null; this.begin(loaded); }
    const live = this.live;
    if (!live && !foreground && !document.hidden && this.skipped++ % 4) { this.world?.idle(); return; } // somebody is using another window: fewer pictures are enough
    if (foreground) this.skipped = 0;
    this.rev(dt, stamp, foreground); if (this.showHome(dt)) return;
    if (!this.vehicle || this.worldBusy || !this.current || !this.rig || this.held && this.phase === 'menu' || this.screen === 'loading' && this.stages.busy) { this.world?.idle(true); return; } // nobody sees through the loading page, and the road is made sooner
    this.events.length = 0;
    const replay = this.phase === 'replay';
    const activeScreen = this.phase === 'menu' ? this.screen !== 'loading' : this.strip && this.phase === 'finished' ? this.screen === 'drive' || this.screen === 'slip' || this.screen === 'results'
      : this.screen === (replay ? 'replay' : this.phase === 'finished' ? this.vehicle instanceof HillBike && this.screen !== 'results' ? 'hillScore' : 'results' : 'drive');
    const frozen = !live && (!foreground || !activeScreen);
    if (replay) this.replayFrame(frozen ? 0 : dt);
    else if (!frozen) {
      if (live) this.raceTime(live, stamp, dt); else this.accumulator = Math.min(0.1, this.accumulator + dt);
      for (let steps = 0; this.accumulator + 1e-10 >= STEP && steps < 12; steps++) {
        this.accumulator -= STEP;
        this.step();
      }
      this.accumulator = Math.max(0, this.accumulator);
      interpolateCar(this.pictured, this.previous, this.vehicle.state, saturate(this.accumulator / STEP));
    }
    const foe = this.foe ?? this.strip?.rival, { head } = this.scene.lights;
    this.scene.flat = this.arena?.survive?.flat;
    if (live) this.exchange(live, stamp);
    else if (this.arena?.survive) this.scene.rival = this.arena.survive.show(saturate(this.accumulator / STEP));
    else this.scene.rival = !foe || !this.world!.company ? null : replay ? foe.film(this.playback.time, head) : foe.show(saturate(this.accumulator / STEP), head);
    this.rig.rival = this.strip ? this.scene.rival?.car : undefined;
    if (this.field) {
      this.others.length = 0; let first: RivalFrame | null = null, s = this.scene.car?.s ?? 0; for (const f of this.field.drivers) { const o = replay ? f.film(this.playback.time, head) : f.show(saturate(this.accumulator / STEP), head); if (!o) continue; this.others.push(o); o.lights.lead = false; if (o.car.s > s) { s = o.car.s; first = o; } }
      this.scene.lights.lead = !first && s > 15; if (first && s > 15) first.lights.lead = true; this.scene.rival = this.others.shift() ?? null; this.scene.others = this.others;
    } else { this.scene.lights.lead = false; this.scene.others = this.arena?.survive?.others; } // a button of the controller comes in the middle of a picture: the race may have ended a moment ago, and this picture is still finished
    const by = replay ? this.passer?.film(this.playback.time, this.scene.car) : this.phase === 'menu' ? null : this.passer?.show(this.vehicle.state); this.scene.passer = by?.car ?? null; if (this.scene.modelled) { if (this.wreck) for (const w of this.wreck.car.wheels) w.spin = (w.spin + dt * 3.1) % 6.2832; this.scene.parked = this.phase === 'menu' ? null : by ?? this.wreck; } this.heard.length = 0; if (by) this.heard.push(by); // it is heard like another car, and drawn by its place
    if (document.hidden) return;
    try { this.draw(dt, frozen || replay && !this.playback.playing, foreground); }
    catch (error) {
      console.error(error);
      this.fail('The graphics stopped drawing. Reload the game to continue.');
    }
  };
}

export function startGame(): void { new Rally(); }
