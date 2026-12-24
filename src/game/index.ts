import {
  CAR_SPEC, Surface, liveryOf, type AudioFrame, type CarId, type CameraMode, type Controls, type GroundHit, type SceneFrame,
  type Settings, type SimEvent, type StageData, type StageSpec, type Vehicle, type WorldView,
} from '../contracts.ts';
import { createAudio } from '../audio/index.ts';
import { createWorld } from '../gfx/index.ts';
import { AIRS } from '../gfx/places.ts';
import { clamp, lerp, saturate } from '../shared/mathx.ts';
import { createBot, createVehicle } from '../sim/index.ts';
import { drive } from '../sim/tuning.ts';
import { randomStage, STAGES } from '../stage/index.ts';
import { toggleFull, watchFull } from '../ui/fullscreen.ts';
import { createUI } from '../ui/index.ts';
import type {
  HudFrame, PhotoParams, ReplayCommand, ReplayFrame, ResultsData, SplitEvent, StartOptions, UIScreen,
} from '../ui/types.ts';
import { CameraRig, DRIVE_CAMERAS, newCamera, type ViewMode } from './camera.ts';
import { GameInput, neutral } from './input.ts';
import { keep, putAway } from './keep.ts';
import { copyCar, interpolateCar, RunTape, vehicleState } from './pose.ts';
import { Ghost, packGhost, Records } from './records.ts';
import { Rescue } from './rescue.ts';
import { Showroom } from './showroom.ts';
import { awardMedal, Calls, COUNTDOWN, INTRO, lineTime, STEP } from './rules.ts';
import { type LoadedStage, Stages } from './stages.ts';

/** pages that show the chosen car in the garage; behind the others lies the landscape */
const HOME = new Set<UIScreen>(['who', 'menu', 'garage', 'options', 'howto']);
type Phase = 'menu' | 'intro' | 'countdown' | 'running' | 'finished' | 'replay';
const rolling: Controls = { ...neutral, brake: 0.3 };
const GO = ['go'];
const REPLAY_VIEWS: ReadonlyArray<{ mode: ViewMode; name: string }> = [
  { mode: 'replay', name: 'Trackside' }, { mode: 'chase', name: 'Chase' },
  { mode: 'cockpit', name: 'Onboard' }, { mode: 'helicopter', name: 'Helicopter' },
];
const recordKey = (spec: StageSpec) => spec.id.startsWith('random-') ? spec.id + '.' + spec.length + '.' + spec.difficulty + '.' + spec.look : spec.id;
const frameYield = () => new Promise<void>(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));

interface GameState {
  readonly screen: UIScreen;
  readonly phase: Phase;
  readonly ready: boolean;
  readonly stage: StageSpec | null;
  /** everything the stage is made of */ readonly data: StageData | null;
  /** metres from the start line to the finish */ readonly length: number;
  readonly car: Vehicle['state'] | null;
  readonly scene: SceneFrame;
  readonly replay: ReplayFrame;
  readonly error: string | null;
}
interface GameTest {
  readonly state: GameState;
  drive(controls: Controls | 'bot' | null): void;
  start(stageId: string): Promise<void>;
  teleport(s: number): void;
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
  now(): number;
  readonly world: WorldView | null;
}
declare global { interface Window { game?: GameTest } }

class Rally {
  private readonly records = new Records();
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
    horn: false, events: this.events, lens: null, exposure: 0, filter: 'none', doors: false,
  };
  private readonly lens = { focus: 5, fstop: 4 };
  private readonly showroom = new Showroom();
  private readonly audioFrame: AudioFrame = {
    car: this.pictured, camera: { pos: this.scene.camera.pos, up: this.scene.camera.up, forward: [0, 0, -1], vel: [0, 0, 0], mode: 'menu' },
    place: 'glen', rain: 0, wind: 0, forest: 0.75, crowdDistance: Infinity, crowd: 0, horn: false, paused: false,
  };
  private readonly audioPos = [0, 0, 0];
  private readonly hud: HudFrame = {
    s: 0, speed: 0, gear: 1, rpm: drive.idle, rpmRedline: drive.shiftUp, rpmMax: 8000, shiftLight: false,
    time: 0, countdown: 5, penalty: 0, wrongWay: false, resetPrompt: false, photoHint: false, ghostGap: NaN, ghostS: NaN,
  };
  private readonly splitEvent: SplitEvent = { index: 0, finish: false, time: 0, delta: NaN, against: 'none' };
  private readonly playback: ReplayFrame = { time: 0, duration: 0, playing: false, speed: 1, cameraName: REPLAY_VIEWS[0].name };
  private readonly say = (clips: string[], urgent: boolean) => this.audio.speak(clips, urgent);

  private settings = this.records.settings();
  private activeCar: CarId = this.settings.car;
  private mode = DRIVE_CAMERAS.includes(this.settings.camera) ? this.settings.camera : 'chase';
  private world: WorldView | null = null;
  private current: LoadedStage | null = null;
  private vehicle: Vehicle | null = null;
  private rig: CameraRig | null = null;
  private calls: Calls | null = null;
  private bot: ReturnType<typeof createBot> | null = null;
  private ghost: Ghost | null = null;
  private memoryGhost: { id: string; data: string } | null = null;
  private crowds: LoadedStage['stage']['props'] = [];
  private error: string | null = null;
  private screen: UIScreen = 'title';
  private phase: Phase = 'menu';
  /** inside somebody else's page we have no focus until the first click, but should already be alive */
  private focus = true;
  private previousStamp = 0;
  private accumulator = 0;
  private skipped = 0;
  private clock = 0;
  private ticks = 0;
  private resetAt = 0;
  /** times put back on the road in this run */
  private rescues = 0;
  private timeWrong = 0;
  private intro = 0;
  private countdown = COUNTDOWN;
  private splitTimes: number[] = [];
  private record: ReturnType<Records['get']> = null;
  private results: ResultsData | null = null;
  private topSpeed = 0;
  private cheer = 0;
  private airDistance = 0;
  private longestJump = 0;
  private rumbleAt = 0;
  private rumbleHit = 0;
  private rumbleLight = 0;
  private replayCut = false;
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
  /** a stage is being built */
  private building = false;
  /** pictures still to be drawn before the photograph in front of the film goes */
  private unveil = 0;
  private roll = 0;
  private hudVisible = true;
  private doors = false;
  private audioStarted = false;
  private photo: PhotoParams = { focal: 50, aperture: 4, exposure: 0, filter: 'none', clean: false };

  constructor() {
    this.ui = createUI(document.querySelector<HTMLElement>('#ui')!, {
      stages: STAGES,
      getSettings: () => this.settings,
      setSettings: value => this.applySettings(value),
      randomStage,
      preview: spec => this.stages.preview(spec),
      record: id => this.records.get(this.requested?.spec.id === id ? recordKey(this.requested.spec) : id),
      resetProgress: () => { this.records.reset(); this.memoryGhost = this.record = this.ghost = null; },
      startStage: (spec, options) => { void this.start(spec, options); },
      retry: () => { if (this.requested) void this.start(this.requested.spec, this.requested.options); },
      quit: () => this.quit(),
      watchReplay: () => this.watchReplay(),
      replay: command => this.replayCommand(command),
      resetCar: () => this.resetCar(),
      nextCamera: () => this.nextCamera(),
      photo: params => { this.photo = params; },
      photoShoot: () => { void this.photoShoot(); },
      screenChanged: screen => this.screenChanged(screen),
      doors: open => { this.doors = open; },
      honk: () => this.audio.honk(),
      sound: sound => { try { this.audio.ui(sound); } catch (error) { console.warn('No sound', error); } }, // a silent button still has to work
      firstGesture: this.unlock,
    });
    this.input = new GameInput(this.ui, {
      camera: () => this.nextCamera(),
      reset: () => this.resetCar(),
      hud: () => { this.ui.setHudVisible(this.hudVisible = !this.hudVisible); if (!this.hudVisible) this.ui.toast('Display off. Press H to bring it back.'); },
      photo: () => { if (this.screen === 'drive' && this.phase === 'running') this.ui.photo(); },
      fullscreen: () => { void toggleFull(); },
      disconnected: () => { if (this.screen === 'drive') this.ui.go('pause'); },
      wake: () => {
        if (document.hidden) return;
        window.focus();
        if (window.parent !== window) this.focus = true; // inside another page the browser may keep the keys there; a controller works all the same
      },
      skipIntro: () => this.skipIntro(),
      photoOrbit: (yaw, pitch, zoom, height, tilt) => this.rig?.photo(yaw, pitch, zoom, height, tilt),
    });
    watchFull(() => { if (this.screen === 'drive' && this.phase !== 'finished') this.ui.go('pause'); }, () => this.ui.settingsChanged());
    this.applyVolumes();
    this.audio.setCar(this.activeCar);
    window.addEventListener('keydown', this.unlock, true);
    window.addEventListener('pointerdown', this.unlock, true);
    window.addEventListener('resize', this.resize);
    window.addEventListener('focus', () => { this.focus = true; this.previousStamp = 0; });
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
      if (lighter) this.records.saveSettings(this.settings = { ...this.settings, quality: 'low' });
      this.fail(`The graphics card gave up${lighter ? ' again, so picture quality is now set to Low' : ''}. Reload the game. If that does not help, close the browser completely and open it again.`);
    });
    const rally = this;
    window.game = {
      state: {
        get screen() { return rally.screen; }, get phase() { return rally.phase; },
        get ready() { return !!rally.current && !rally.worldBusy && rally.screen !== 'loading'; },
        get stage() { return rally.current?.stage.spec ?? null; }, get data() { return rally.current?.stage ?? null; }, get length() { return rally.current?.stage.road.length ?? 0; }, get car() { return rally.vehicle?.state ?? null; },
        get scene() { return rally.scene; }, get replay() { return rally.playback; }, get error() { return rally.error; },
      },
      drive(controls) { rally.gameControls = controls; },
      start(id) {
        const spec = typeof id !== 'string' ? id : STAGES.find(stage => stage.id === id)
          ?? (rally.requested?.spec.id === id ? rally.requested.spec : randomStage(id));
        return rally.start(spec, { ghost: true });
      },
      teleport(s) { if (rally.vehicle) rally.place(s, true); },
      skipCountdown() { if (rally.phase === 'intro' || rally.phase === 'countdown') rally.go(); },
      finish() { if (rally.phase === 'running') rally.finish(Math.max(STEP, rally.clock)); },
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
      now() { return rally.clock; },
      get world() { return rally.world; },
    };
    requestAnimationFrame(this.frame);
    void this.boot();
  }

  private async boot(): Promise<void> {
    await this.ui.ready;
    document.querySelector('#boot-title')?.remove();
    this.audio.music('menu');
    if (!this.request) void this.queue(STAGES[0], 0, false);
  }

  private unlock = (): void => {
    if (this.audioStarted) return;
    this.audioStarted = true;
    void this.audio.unlock().catch(() => { this.audioStarted = false; });
  };

  private resize = (): void => {
    this.world?.resize(Math.round(innerWidth * devicePixelRatio), Math.round(innerHeight * devicePixelRatio));
  };

  private fail(message: string): void {
    this.error = message;
    const panel = document.querySelector<HTMLDivElement>('#graphics-error')!;
    panel.hidden = false;
    panel.querySelector('p')!.textContent = message;
    // nothing else runs any more, so the keys and the controller are asked right here
    const again = () => location.reload(), button = panel.querySelector('button')!;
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
    const previous = this.settings;
    this.settings = value;
    if (value.camera !== previous.camera && DRIVE_CAMERAS.includes(value.camera)) {
      this.mode = value.camera;
      this.rig?.cut();
    }
    this.world?.apply(value);
    this.applyVolumes();
    this.vehicle?.setAssist(value.assist);
    this.vehicle?.setAutoGears(value.autoGears);
    if (value.car !== previous.car && this.world) void this.rollOut();
    if (value.car !== previous.car && this.current && this.vehicle && this.phase === 'menu' && !this.worldBusy) {
      const s = this.vehicle.state.s;
      this.installCar(createVehicle(this.current.stage, this.current.ground, value.car), s);
    }
    this.records.saveSettings(value);
  }

  /** a car just chosen may still have to come over the line: say so */
  private async rollOut(): Promise<void> {
    const turn = ++this.roll;
    this.ui.waiting('Rolling out the car');
    try { await this.world!.carReady(); } catch (error) { console.warn('This car could not be fetched', error); this.ui.toast('This car is stuck in traffic. Try again.'); }
    if (turn === this.roll) this.ui.waiting(null);
  }

  private applyVolumes(): void {
    const { volumes, coDriver } = this.settings;
    this.audio.setVolumes(coDriver ? volumes : { ...volumes, voice: 0 });
  }

  private screenChanged(screen: UIScreen): void {
    putAway();
    const old = this.screen;
    this.screen = screen;
    if (old !== screen && (screen === 'pause' || old === 'pause' || screen === 'photo')) this.input?.clear();
    if (screen === 'garage') { this.world?.drive(null); this.world?.fetchCars(); }
    else if (old === 'garage' && this.phase !== 'menu' && this.settings.car !== this.activeCar) { this.world?.drive(this.activeCar); this.ui.toast('Your new car is ready. Start again to drive it.'); }
    if (screen === 'drive' || screen === 'photo' || screen === 'replay' || old === 'photo') this.rig?.cut();
  }

  private async start(spec: StageSpec, options: StartOptions): Promise<void> {
    this.requested = { spec, options };
    const request = ++this.request;
    await this.ui.ready;
    if (request !== this.request || this.error) return;
    this.ui.go('loading', { spec });
    this.ui.scenery(null);
    this.ui.loadingProgress(0, 'Surveying the route');
    await this.queue(spec, request, true);
  }

  private queue(spec: StageSpec, request: number, race: boolean): Promise<void> {
    const before = this.building ? 0.4 : 0; // the stage being built now has to be finished first: that fills the first part of the bar
    if (!race) this.ui.scenery(spec.id, 0);
    const load = this.loading.then(async () => {
      if (request !== this.request || this.error) return;
      this.building = true;
      if (!this.world) {
        await frameYield();
        try {
          this.world = createWorld(this.canvas, this.settings.quality === 'low');
          this.world.apply(this.settings); this.resize();
        } catch (error) {
          const message = String(error);
          this.fail(message.includes('WebGL') ? this.records.graphicsShaky() ? 'The browser has switched its graphics off after a problem. Close the browser completely, open it again and come back.' : 'WebGL 2 is needed to draw the game. Check that hardware acceleration is enabled, then reload.' : 'The graphics could not start. Reload the game to try again.');
          console.error(error);
          return;
        }
      }
      this.stages.report = (done, label) => {
        if (request !== this.request) { if (this.screen === 'loading') this.ui.loadingProgress(done * 0.4, 'Clearing the road'); }
        else if (!race) { if (!this.current) this.ui.scenery(spec.id, done); }
        else if (this.screen === 'loading') this.ui.loadingProgress(before + (1 - before) * done, label);
      };
      // Let the loading screen paint before starting any heavy work.
      await frameYield();
      const [loaded] = await Promise.all([this.stages.load(spec), this.prepare()]);
      if (request !== this.request || this.error) return;
      const carId = this.settings.car;
      const car = createVehicle(loaded.stage, loaded.ground, carId);
      if (loaded !== this.current) {
        this.worldBusy = true;
        this.stages.report(0.74, 'Preparing the picture');
        try {
          await this.world.load(loaded.stage, loaded.ground, (done, label) => this.stages.report(0.74 + done * 0.22, label));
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
      this.stages.report(0.95, 'Rolling out the car'); this.world.drive(null);
      await this.world.carReady().catch(error => console.warn('The car before stays', error));
      if (request !== this.request || this.error) return;
      // Let the menu show the scenery while audio is prepared.
      this.installCar(carId === this.settings.car ? car : createVehicle(loaded.stage, loaded.ground, this.settings.car));
      this.phase = 'menu'; this.unveil = 12;
      this.stages.report(0.96, 'Checking the sound');
      try { await this.audio.prepare(loaded.stage.spec.place, loaded.stage.spec.id); } catch (error) { console.warn('Stage audio unavailable', error); }
      if (request !== this.request || this.error) return;
      this.stages.report(1, 'Ready');
      if (race) this.begin(loaded);
    }).catch(error => {
      if (request !== this.request) return;
      console.error(error);
      if (race) { this.ui.go('menu'); this.ui.toast('This stage could not load. Try again.'); }
      else setTimeout(() => { if (request === this.request && !this.current && !this.error) void this.queue(spec, request, false); }, 5000); // nobody asked for this one: it simply comes later
    }).finally(() => { this.building = false; });
    this.loading = load;
    return load;
  }

  /** The car and its garage come first: the menus can show them while the scenery is still on its way. */
  private prepare(): Promise<void> {
    return this.preparing ??= this.world!.prepare(() => {}).catch(error => { this.preparing = null; throw error; });
  }

  private installCar(car: Vehicle, s = 0): void {
    this.vehicle = car;
    this.activeCar = this.settings.car;
    this.audio.setCar(this.activeCar);
    this.rig?.setCar(this.activeCar);
    const limit = CAR_SPEC[this.activeCar].limit;
    this.hud.rpmRedline = limit - 600;
    this.hud.rpmMax = Math.ceil(limit / 1000) * 1000;
    car.setAssist(this.settings.assist);
    car.setAutoGears(this.settings.autoGears);
    this.bot = createBot(this.current!.stage, 0.78, this.activeCar);
    car.place(s);
    this.syncPose();
    this.world?.resetCar();
  }

  private begin(loaded: LoadedStage): void {
    const { stage, preview } = loaded, id = recordKey(stage.spec);
    this.phase = 'intro'; this.intro = this.clock = this.ticks = 0;
    this.countdown = COUNTDOWN;
    this.resetAt = this.rescues = this.timeWrong = 0;
    this.rescue.clear();
    this.topSpeed = this.airDistance = this.longestJump = this.rumbleHit = this.rumbleLight = this.rumbleAt = 0;
    this.splitTimes.length = 0;
    this.results = null;
    this.replayCut = false;
    this.tape.prepare(Math.min(stage.medals.bronze + 30, 720));
    this.record = this.records.get(id);
    const packed = this.memoryGhost?.id === id ? this.memoryGhost.data : this.records.ghost(id);
    this.ghost = this.requested?.options.ghost ? Ghost.open(packed, stage.road, stage.spec) : null;
    this.calls = new Calls(stage.notes);
    this.calls.reset();
    this.vehicle!.setHeld(true);
    this.syncPose();
    this.audio.music('none');
    this.ui.stageReady({ spec: stage.spec, preview, notes: stage.notes, record: this.record, ghost: !!this.ghost });
    this.ui.go('drive');
  }

  private quit(): void {
    this.request++;
    this.phase = 'menu';
    this.ghost = null;
    this.calls = null;
    this.tape.clear(true);
    this.results = null;
    this.gameControls = null;
    this.world?.drive(null);
    if (this.vehicle && this.current && this.settings.car !== this.activeCar) this.installCar(createVehicle(this.current.stage, this.current.ground, this.settings.car));
    if (this.vehicle) { this.vehicle.setHeld(false); this.place(0); }
    this.audio.music('menu');
    this.ui.go('menu');
    if (!this.current) void this.queue(STAGES[0], this.request, false);
  }

  private skipIntro(): boolean {
    if (this.phase !== 'intro') return false;
    this.phase = 'countdown';
    this.rig?.cut();
    return true;
  }

  private go(): void {
    this.phase = 'running';
    this.vehicle!.setHeld(false);
    this.clock = this.ticks = this.countdown = 0;
    this.tape.push(this.vehicle!.state, 0);
    this.rig?.cut();
    if (this.settings.coDriver) this.say(GO, false);
  }

  private syncPose(): void {
    this.accumulator = 0;
    this.rig?.cut();
    if (!this.vehicle) return;
    copyCar(this.previous, this.vehicle.state);
    copyCar(this.pictured, this.vehicle.state);
  }

  private place(s: number, teleport = false): void {
    const car = this.vehicle;
    if (!car || !this.current || !Number.isFinite(s)) return;
    const road = this.current.stage.road;
    car.place(clamp(s, road.s0 + 1, road.s0 + road.count - 2));
    this.timeWrong = 0;
    this.rescue.clear();
    if (this.phase === 'running') {
      this.replayCut = true;
      this.resetAt = car.state.s;
      if (teleport) while (this.splitTimes.length < this.current.stage.splits.length && this.current.stage.splits[this.splitTimes.length] < s) this.splitTimes.push(this.clock);
    }
    this.syncPose();
    this.world?.resetCar();
  }

  private resetCar(why = 'Back on the road'): void {
    if (this.phase !== 'running') return;
    this.place(this.resetAt);
    this.ui.toast(++this.rescues % 4 === 3 && this.settings.assist < 3 ? 'There is more driving help under Pause, Options' : why);
  }

  private setCamera(mode: CameraMode): void {
    this.applySettings({ ...this.settings, camera: mode });
    this.ui.settingsChanged();
  }

  private nextCamera(): void {
    this.setCamera(DRIVE_CAMERAS[(DRIVE_CAMERAS.indexOf(this.mode) + 1) % DRIVE_CAMERAS.length]);
  }

  private step(): void {
    const vehicle = this.vehicle!, car = vehicle.state, stage = this.current!.stage;
    const state = this.phase;
    const beforeS = car.s, beforeAir = car.airTime, fromEvents = this.events.length;
    copyCar(this.previous, car);
    let controls = neutral;
    if (state === 'menu') controls = this.bot!.control(car, STEP);
    if (state === 'running' || state === 'countdown' || state === 'intro') {
      controls = this.gameControls === 'bot' ? this.bot!.control(car, STEP) : this.gameControls ?? this.input.step(car.speed, STEP);
    }
    if (state === 'finished') controls = car.speed > 0.8 ? rolling : neutral;
    vehicle.step(STEP, controls, this.events);

    if (state === 'intro') {
      this.intro += STEP;
      if (this.intro >= INTRO || controls.throttle > 0.15 || controls.brake > 0.15) this.skipIntro();
    } else if (state === 'countdown') {
      this.countdown = Math.max(0, this.countdown - STEP);
      if (this.countdown <= 1e-8) this.go();
    } else if (state === 'running') {
      this.ticks++;
      const time = this.clock;
      this.clock = this.ticks * STEP;
      const speed = Math.hypot(car.vel[0], car.vel[2]);
      this.topSpeed = Math.max(speed, this.topSpeed);
      if (car.airTime > 0) this.airDistance += speed * STEP;
      else if (beforeAir > 0) { this.longestJump = Math.max(this.longestJump, this.airDistance); this.airDistance = 0; }
      if (this.settings.coDriver) {
        this.calls!.update(car.s, speed, this.clock, this.say);
        if (speed > 13 && car.d > -2 && car.d < 2) this.calls!.remark('praise', car.s, speed, this.clock, this.say);
      }
      for (let i = fromEvents; i < this.events.length; i++) {
        const event = this.events[i];
        this.tape.events.push({ time: this.clock, event });
        if (this.settings.coDriver && event.type === 'impact' && event.speed > 5) this.calls!.remark('crash', car.s, speed, this.clock, this.say);
      }
      while (this.splitTimes.length < stage.splits.length && car.s >= stage.splits[this.splitTimes.length]) {
        const index = this.splitTimes.length, crossing = lineTime(beforeS, car.s, stage.splits[index], time, STEP);
        this.splitTimes.push(crossing);
        this.split(index, crossing, false);
      }
      if (car.s >= stage.road.length && Math.abs(car.d) < 15) {
        const crossing = lineTime(beforeS, car.s, stage.road.length, time, STEP);
        interpolateCar(this.finishPose, this.previous, car, saturate((crossing - time) / STEP));
        this.finish(crossing, this.finishPose);
        return;
      }
      this.recovery(controls, beforeS);
      if (this.ticks % 2 === 0 || this.replayCut) {
        this.tape.push(car, this.clock, this.replayCut);
        this.replayCut = false;
      }
    } else if (state === 'menu' && (car.s >= stage.road.length - 15 || car.upsideDown || Math.abs(car.d) > 14)) {
      this.place(car.s >= stage.road.length - 15 ? 0 : Math.max(0, beforeS));
      this.bot = createBot(stage, 0.78, this.activeCar);
    } else if (state === 'finished' && car.speed < 0.5) {
      vehicle.setHeld(true);
    }
  }

  private recovery(controls: Controls, beforeS: number): void {
    const car = this.vehicle!.state, { stage: { road }, ground } = this.current!;
    const at = clamp(Math.round(car.s - road.s0), 0, road.count - 1);
    if (car.d >= -road.halfL[at] && car.d <= road.halfR[at] && !car.upsideDown && car.airTime === 0) this.resetAt = car.s;
    this.timeWrong = car.s < beforeS - 0.013 ? this.timeWrong + STEP : Math.max(0, this.timeWrong - STEP * 2);
    const help = this.rescue.step(car, controls, road, ground, STEP);
    if (help === 'water') this.resetCar('Fished out of the water');
    else if (help === 'road') this.resetCar();
  }

  private split(index: number, time: number, finish: boolean): void {
    const best = this.record?.splits[index];
    const split = this.splitEvent;
    split.index = index; split.time = time; split.finish = finish;
    split.against = best === undefined ? 'none' : 'best';
    split.delta = best === undefined ? NaN : time - best;
    this.ui.split(split);
    if (finish) this.audio.ui('finish');
  }

  private finish(time: number, pose = this.vehicle!.state): void {
    const { stage } = this.current!, spec = stage.spec, record = this.record;
    this.clock = time;
    this.phase = 'finished';
    while (this.splitTimes.length < stage.splits.length) this.splitTimes.push(time);
    this.splitTimes.push(time);
    this.split(stage.splits.length, time, true);
    if (this.tape.duration < time) this.tape.push(pose, time, this.replayCut);
    const medal = awardMedal(time, stage.medals), isRecord = !record || time < record.best;
    const fixed = STAGES.findIndex(s => s.id === spec.id);
    this.results = {
      spec, time, penalty: 0, medal, medals: stage.medals,
      splits: this.splitTimes.map((split, i) => ({ time: split, delta: record?.splits[i] === undefined ? NaN : split - record.splits[i] })),
      against: record ? 'best' : 'none', previousBest: record?.best ?? null, record: isRecord,
      topSpeed: this.topSpeed, longestJump: this.longestJump, next: fixed < 0 ? null : STAGES[fixed + 1] ?? null,
    };
    if (isRecord) {
      const ghost = packGhost(this.tape, stage.road, spec, this.activeCar);
      const id = recordKey(spec);
      this.memoryGhost = ghost ? { id, data: ghost } : null;
      this.records.save(id, { best: time, medal, splits: this.splitTimes.slice() }, ghost);
    }
    this.audio.music('results');
    this.ui.go('results', this.results);
  }

  private watchReplay(): void {
    if (!this.results || this.tape.count < 2) return;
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
      if (!this.results) return;
      this.playback.playing = false;
      this.phase = 'finished';
      this.syncPose();
      this.audio.music('results');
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
    const car = this.pictured, h = this.hud;
    const displayTime = this.phase === 'running' ? Math.max(0, this.clock - STEP + this.accumulator) : 0;
    h.speed = car.speed; h.gear = car.gear; h.rpm = car.rpm; h.shiftLight = car.rpm >= h.rpmRedline;
    h.s = car.s; h.time = displayTime;
    h.countdown = this.phase === 'intro' ? -10 : this.phase === 'countdown' ? this.countdown : -displayTime;
    h.wrongWay = this.timeWrong >= 2;
    h.resetPrompt = this.rescue.hint;
    h.photoHint = this.phase === 'running' && car.speed < 0.2 && this.clock > 8 && !h.resetPrompt;
    h.ghostGap = this.ghost && this.phase === 'running' ? displayTime - this.ghost.atDistance(car.s) : NaN;
    h.ghostS = this.ghost?.s ?? NaN;
    this.ui.hud(h);
  }

  private draw(dt: number, paused: boolean, foreground: boolean): void {
    const scene = this.scene, car = this.pictured, rig = this.rig!, stage = this.current!.stage, state = this.phase;
    const isPhoto = this.screen === 'photo', replay = state === 'replay';
    const view = isPhoto ? 'photo' : replay ? REPLAY_VIEWS[this.replayView].mode
      : state === 'menu' || this.screen === 'loading' ? 'menu' : state === 'intro' ? 'intro' : this.mode;
    for (let i = 0; i < this.events.length; i++) {
      const event = this.events[i];
      if (event.type === 'impact' || event.type === 'land') {
        rig.bump(event.speed / (event.type === 'impact' ? 15 : 11));
        if (state === 'running') {
          this.rumbleHit = Math.max(this.rumbleHit, clamp(event.speed / 27, 0, 0.58));
          this.rumbleLight = Math.max(this.rumbleLight, clamp(event.speed / 35, 0, 0.42));
        }
      }
    }
    const time = paused ? 0 : replay ? dt * this.playback.speed : dt;
    rig.update(car, view, this.screen === 'drive' && this.input.lookBack && !isPhoto, this.settings.cameraShake,
      isPhoto && foreground ? dt : replay && foreground ? dt : time, saturate(this.intro / INTRO), this.photo.focal);
    scene.dt = time;
    scene.car = car;
    const ghostTime = Math.max(0, this.clock - STEP + this.accumulator);
    scene.ghost = this.ghost && state === 'running' && ghostTime <= this.ghost.duration ? this.ghost.sample(ghostTime) : null;
    scene.lens = isPhoto || replay && this.replayView === 0 ? this.lens : null;
    this.lens.focus = rig.focusDistance(car); this.lens.fstop = isPhoto ? this.photo.aperture : 5.6;
    scene.exposure = isPhoto ? this.photo.exposure : 0;
    scene.filter = isPhoto ? this.photo.filter : 'none';
    scene.lights.head = AIRS[stage.spec.look].lamps >= 0.4;
    scene.lights.brake = car.brake > 0.1 || car.handbrake > 0.15;
    scene.lights.reverse = car.gear < 0;
    scene.horn = !paused && foreground && this.screen === 'drive' && (this.phase === 'countdown' || this.phase === 'running') && this.input.horn;
    this.updateAudio(time, paused);
    if (this.screen === 'drive') this.updateHud();
    this.world!.frame(scene);
    if (this.unveil && !--this.unveil) this.ui.scenery(null);
  }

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
    audio.horn = this.scene.horn;
    this.cheer = audio.horn ? 1 : Math.max(0, this.cheer - dt * 0.55); // they answer the horn, and calm down again
    audio.crowd = saturate(1 - audio.crowdDistance / 70) * lerp(0.42, 1, Math.max(this.cheer, saturate(Math.abs(car.speed) / 29))) * (1 + 0.5 * this.cheer);
    audio.forest = audio.place === 'glen' || audio.place === 'jarvi' ? 0.82 : audio.place === 'terra' ? 0.16 : 0.46;
    audio.paused = paused;
    this.audio.update(dt, audio);
    if (!paused) for (let i = 0; i < this.events.length; i++) this.audio.event(this.events[i]);
    if (this.phase !== 'running' || paused || !this.settings.rumble || this.clock < this.rumbleAt) return;
    let slip = 0, rough = 0;
    for (let i = 0; i < 4; i++) {
      const w = car.wheels[i];
      if (!w.contact) continue;
      slip = Math.max(slip, Math.abs(w.slipLong));
      rough += w.surface === Surface.Tarmac || w.surface === Surface.WetTarmac ? 0 : Math.abs(w.travel);
    }
    const light = Math.min(0.15, rough * 0.95) * saturate(Math.abs(car.speed) / 20) + Math.min(0.12, slip * 0.012);
    if (light > 0.022 || this.rumbleHit > 0.02) this.input.rumble(this.rumbleHit, Math.max(light, this.rumbleLight), 85);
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
    k.taken = look; k.front = this.showroom.front; this.ui.portrait(this.canvas, this.showroom.box(innerWidth / innerHeight));
  }

  private showHome(dt: number): boolean {
    let shown = false;
    if (this.world && !document.hidden && (this.screen === 'garage' || this.phase === 'menu' && HOME.has(this.screen))) {
      if (!this.home) this.showroom.enter();
      const round = this.screen === 'garage';
      try { shown = this.world.garage(this.showroom.update(dt, this.world.standing ?? this.settings.car, round, innerWidth / innerHeight, round && this.doors)); if (shown) this.portrait(); }
      catch (error) { console.error(error); this.fail('The graphics stopped drawing. Reload the game to continue.'); return true; }
    }
    if (shown !== this.home) { this.home = shown; this.ui.indoors(shown); if (!shown) this.rig?.cut(); }
    if (!shown) return false;
    if (this.unveil) { this.unveil = 0; this.ui.scenery(null); }
    this.audioFrame.paused = true; this.audio.update(dt, this.audioFrame);
    return true;
  }

  private frame = (stamp: number): void => {
    if (this.error) return;
    requestAnimationFrame(this.frame);
    const dt = this.previousStamp ? clamp((stamp - this.previousStamp) / 1000, 0, 0.1) : 0;
    this.previousStamp = stamp;
    const foreground = !document.hidden && this.focus;
    this.input.poll(stamp / 1000, dt, foreground);
    if (!foreground && !document.hidden && this.skipped++ % 4) { this.world?.idle(); return; } // somebody is using another window: fewer pictures are enough
    if (foreground) this.skipped = 0;
    if (this.showHome(dt)) return;
    if (!this.vehicle || this.worldBusy || !this.current || !this.rig) { this.world?.idle(); return; }
    this.events.length = 0;
    const replay = this.phase === 'replay';
    const activeScreen = this.phase === 'menu' ? this.screen !== 'loading'
      : this.screen === (replay ? 'replay' : this.phase === 'finished' ? 'results' : 'drive');
    const frozen = !foreground || !activeScreen;
    if (replay) this.replayFrame(frozen ? 0 : dt);
    else if (!frozen) {
      this.accumulator = Math.min(0.1, this.accumulator + dt);
      for (let steps = 0; this.accumulator + 1e-10 >= STEP && steps < 12; steps++) {
        this.accumulator -= STEP;
        this.step();
      }
      this.accumulator = Math.max(0, this.accumulator);
      interpolateCar(this.pictured, this.previous, this.vehicle.state, saturate(this.accumulator / STEP));
    }
    if (document.hidden) return;
    try { this.draw(dt, frozen || replay && !this.playback.playing, foreground); }
    catch (error) {
      console.error(error);
      this.fail('The graphics stopped drawing. Reload the game to continue.');
    }
  };
}

export function startGame(): void { new Rally(); }
