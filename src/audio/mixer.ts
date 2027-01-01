import { CAR_SPEC, Hit, PLACES, Surface, limitOf } from '../contracts';
import type { AudioFrame, CarId, CoDriverId, HitKind, HornKind, MusicTrack, RingHit, OwnEngine, PlaceId, SimEvent, Thud, UiSound, VehicleState, Volumes } from '../contracts';
import { factsOf } from '../shared/places';
import { createEngine, voiceOf, type Engine } from './engine';
import type { EngineId } from './engine-model';
import { Village } from './cheese';
import { Horn } from './horn';
import { sound } from './foley';
import { AudioLibrary, roadBeds } from './library';
import type { Slice } from './library';
import { champsMusic } from './champs-music';
import { dustMusic } from './dust-music';
import { garageMusic } from './garage-music';
import { menuMusic } from './menu-music';
import { privateerMusic } from './privateer-music';
import { resultsMusic } from './results-music';
import { shedMusic } from './shed-music';
import { twoMusic } from './two-music';
import { clamp, engineInput, filter, gain, level, panAt, readEngine, steer, tyreNoise, type Loop } from './nodes';
import { OtherCar } from './other';
import { Radio } from './radio';
import { DRAGSTER_SOUNDS } from './dragsters';
import { SHED_SOUNDS } from './shed';
import { special } from '../shared/shed';
import { bodyFor } from '../gfx/monsters/rack.ts';
import type { Steps } from '../shared/monster-sound.ts';
import { bodyNoise } from './monster.ts';
import { ShedSound } from './tricks';
import type { VoicePiece } from './voice';

const volumes: Volumes = { master: 0.85, engine: 0.84, effects: 0.8, voice: 1, music: 0.6 };
const channels = ['master', 'engine', 'effects', 'voice', 'music'] as const;
const SCORES = {
  menu: menuMusic, garage: garageMusic, shed: shedMusic, privateer: privateerMusic,
  champs: champsMusic, dust: dustMusic, two: twoMusic, results: resultsMusic,
} as const;
export const impactSample: Record<HitKind | RingHit, string> = {
  [Hit.Tree]: 'tree', [Hit.Rock]: 'rock', [Hit.Wall]: 'rock', [Hit.Barrier]: 'barrier', [Hit.Post]: 'post', [Hit.Bush]: 'bush', [Hit.Bale]: 'straw',
  [Hit.Building]: 'tree', [Hit.SnowBank]: 'land', [Hit.Fence]: 'fence', [Hit.Pole]: 'pole', [Hit.Block]: 'board', [Hit.Kerb]: 'land',
  [Hit.Domino]: 'dropwood', [Hit.Loo]: 'board', [Hit.China]: 'dropboard', [Hit.Tin]: 'barrier', [Hit.House]: 'board', [Hit.Garden]: 'dropwood',
};
export interface CarSound {
  cabinHz: number; cabinTail: number; tail: number; body: number; outsideHz: number;
  /** fans under it: the note of the blades at full strength in Hz, that of a second one against the first (0: there is none), and how loud */ fans?: readonly [hz: number, second: number, level: number];
  /** no turbocharger */ free?: true;
  /** no engine in the way: so much more is heard of tyres, stones and wind */ ground?: number;
  /** pitch of the gear lever */ lever?: number;
}
const carSound: Record<CarId, CarSound> = {
  ...SHED_SOUNDS,
  ...DRAGSTER_SOUNDS,
  vesper: { cabinHz: 1130, cabinTail: 0.64, tail: 1, body: 1, outsideHz: 6800 },
  tarn: { cabinHz: 1350, cabinTail: 0.71, tail: 1.09, body: 0.94, outsideHz: 5400 },
  rattlebag: { cabinHz: 2730, cabinTail: .88, tail: 1.02, body: 1.11, outsideHz: 8690, free: true, lever: 1.26 },
  trophee: { cabinHz: 1550, cabinTail: 0.79, tail: 1.09, body: 1.02, outsideHz: 6800, lever: 0.82 },
  givre: { cabinHz: 2110, cabinTail: .82, tail: .97, body: 1.05, outsideHz: 8740, free: true, lever: 1.12 },
  bousculade: { cabinHz: 2080, cabinTail: 0.896, tail: 1.07, body: 1.05, outsideHz: 8060, free: true, lever: 1.08 },
  dorata: { cabinHz: 2570, cabinTail: 0.67, tail: 0.92, body: 0.91, outsideHz: 9400, free: true },
  pietrisco: { cabinHz: 2370, cabinTail: 0.73, tail: 1.062, body: 0.994, outsideHz: 8930, free: true, lever: 0.78 },
  soprabito: { cabinHz: 1490, cabinTail: 0.77, tail: 1.123, body: 1.083, outsideHz: 7250, free: true, lever: 1.26 },
  lama: { cabinHz: 2350, cabinTail: 0.72, tail: 1, body: 1.02, outsideHz: 7000, free: true, lever: 1.08 },
  sbuffo: { cabinHz: 2390, cabinTail: 0.85, tail: 1.015, body: 1.03, outsideHz: 8280, free: true, lever: 1.053 },
  dado: { cabinHz: 1260, cabinTail: 0.67, tail: 1.03, body: 1, outsideHz: 9000, lever: 1.04 },
  bock: { cabinHz: 1520, cabinTail: 0.73, tail: 1.06, body: 1, outsideHz: 6500, lever: 0.94 },
  luggage: { cabinHz: 1640, cabinTail: .88, tail: 1.068, body: 1.096, outsideHz: 7360, lever: 1.05 },
  fubuki: { cabinHz: 1060, cabinTail: 0.69, tail: 1.07, body: 0.96, outsideHz: 8200, lever: 0.97 },
  treeline: { cabinHz: 1480, cabinTail: .86, tail: 1.2, body: 1.19, outsideHz: 8570, lever: 1.13 },
  oni: { cabinHz: 1310, cabinTail: 0.7, tail: 1.03, body: 0.98, outsideHz: 5400 },
  foldaway: { cabinHz: 1420, cabinTail: .803, tail: 1.204, body: 1.07, outsideHz: 7380, lever: 1.22 },
  tentpeg: { cabinHz: 1580, cabinTail: .84, tail: 1.25, body: 1.219, outsideHz: 8880, free: true, lever: 1.19 },
  baram: { cabinHz: 1620, cabinTail: 0.71, tail: 0.98, body: 1.06, outsideHz: 5000, lever: 1.1 },
  dressrehearsal: { cabinHz: 1800, cabinTail: .62, tail: .955, body: 1.04, outsideHz: 7450, free: true, ground: 1.31 },
  feedbag: { cabinHz: 1560, cabinTail: .755, tail: 1.089, body: .979, outsideHz: 7730, free: true, lever: 1.34 },
  pip: { cabinHz: 1950, cabinTail: 0.62, tail: 0.98, body: 1.12, outsideHz: 8300, free: true, lever: 1.22 },
  bull: { cabinHz: 6000, cabinTail: 0.86, tail: 1.1, body: 0.98, outsideHz: 9400, free: true, lever: 0.74 },
  daft: { cabinHz: 1240, cabinTail: 0.83, tail: 1.22, body: 1.14, outsideHz: 6100, free: true, lever: 0.58 },
  leek: { cabinHz: 1420, cabinTail: 0.78, tail: 1.08, body: 1.09, outsideHz: 7000, free: true, lever: 0.74 },
  grandad: { cabinHz: 1310, cabinTail: 0.81, tail: 1.14, body: 1.11, outsideHz: 5700, free: true, lever: 0.6 },
  millepiedi: { cabinHz: 1360, cabinTail: 0.8, tail: 1.18, body: 1.12, outsideHz: 6500, free: true, lever: 0.62 },
  kitchensink: { cabinHz: 1180, cabinTail: 0.86, tail: 1.2, body: 1.16, outsideHz: 5200, free: true, lever: 0.56 },
  cattlegrid: { cabinHz: 1630, cabinTail: .735, tail: 1.018, body: .881, outsideHz: 8940, lever: 1.11 },
  bogey: { cabinHz: 1480, cabinTail: 0.66, tail: 1.02, body: 1.04, outsideHz: 5400, free: true, lever: 1.12 },
  citizen: { cabinHz: 2050, cabinTail: 0.68, tail: 0.96, body: 1.05, outsideHz: 10000, free: true, lever: 1.14 },
  highc: { cabinHz: 2420, cabinTail: 0.793, tail: 1.05, body: 1.01, outsideHz: 9660, free: true, lever: 1.09 },
  curvy: { cabinHz: 1620, cabinTail: 0.81, tail: 0.98, body: 1.13, outsideHz: 7190, free: true, lever: 1.07 },
  errand: { cabinHz: 2300, cabinTail: 0.82, tail: 1.05, body: 1.06, outsideHz: 8600, free: true, lever: 0.86 },
  dripper: { cabinHz: 2100, cabinTail: 0.84, tail: 1.08, body: 1.08, outsideHz: 8300, free: true, lever: 0.86 },
  teatime: { cabinHz: 1700, cabinTail: 0.74, tail: 1.02, body: 1, outsideHz: 6000, free: true, lever: 1.05 },
  twostep: { cabinHz: 1900, cabinTail: 0.6, tail: 0.9, body: 1, outsideHz: 7000, free: true, ground: 1.35 },
  halfstep: { cabinHz: 7000, cabinTail: .92, tail: .98, body: .96, outsideHz: 8900, free: true, ground: 1.2 },
  quickmarch: { cabinHz: 1560, cabinTail: .56, tail: .9, body: 1.06, outsideHz: 7220, free: true, ground: 1.29 },
  midge: { cabinHz: 2600, cabinTail: 0.7, tail: 0.95, body: 1, outsideHz: 9000, free: true, ground: 1.2, fans: [690, 1.043, 0.05] },
  gale: { cabinHz: 2900, cabinTail: 0.76, tail: 0.95, body: 1, outsideHz: 10000, free: true, lever: 1.1, fans: [520, 0, 0.032] },
  peregrine: { cabinHz: 3200, cabinTail: 0.8, tail: 0.95, body: 1, outsideHz: 11000, lever: 1.2, fans: [830, 0, 0.026] },
  biscuit: { cabinHz: 2250, cabinTail: 0.6, tail: 0.96, body: 1.12, outsideHz: 8600, free: true, lever: 1.26 },
  shortcrust: { cabinHz: 1780, cabinTail: .773, tail: 1.037, body: 1.051, outsideHz: 8480, lever: 1.05 },
  brolly: { cabinHz: 7900, cabinTail: .95, tail: .92, body: 1.06, outsideHz: 9200, free: true, ground: 1.14, lever: 1.18 },
  blur: { cabinHz: 1790, cabinTail: 0.77, tail: 1.1, body: 1.08, outsideHz: 7540, lever: 1.1 },
  passe: { cabinHz: 1300, cabinTail: 0.78, tail: 1.05, body: 1.16, outsideHz: 6030, lever: 1.08 },
  chaperone: { cabinHz: 1980, cabinTail: 0.64, tail: 1.03, body: 1.08, outsideHz: 8050, free: true, lever: 1.18 },
  flatpack: { cabinHz: 1180, cabinTail: 0.72, tail: 1.06, body: 0.98, outsideHz: 6600, lever: 0.92 },
  snowbun: { cabinHz: 1630, cabinTail: 0.951, tail: 1.104, body: 1.09, outsideHz: 7120, free: true, lever: 1.18 },
  boxroom: { cabinHz: 1330, cabinTail: .875, tail: 1.17, body: 1.139, outsideHz: 8310, lever: 1.23 },
  cricket: { cabinHz: 7000, cabinTail: 0.8, tail: 0.92, body: 1, outsideHz: 10500, free: true, ground: 1.15, lever: 1.35 },
  knucklebone: { cabinHz: 8400, cabinTail: 0.91, tail: 1, body: 0.98, outsideHz: 9800, free: true, ground: 1.22, lever: 1.24 },
  hedgefund: { cabinHz: 9300, cabinTail: 1.12, tail: .97, body: .98, outsideHz: 9800, free: true, ground: 1.15, lever: 1.18 },
  turnip: { cabinHz: 2000, cabinTail: 0.68, tail: 0.96, body: 1.1, outsideHz: 8200, lever: 1.2 },
  ladybird: { cabinHz: 1700, cabinTail: 0.7, tail: 1, body: 1.04, outsideHz: 7800, free: true, lever: 1.02 },
  cabbage: { cabinHz: 1900, cabinTail: 0.8, tail: 1.05, body: 1.04, outsideHz: 7400, lever: 0.84 },
  moonster: { cabinHz: 4800, cabinTail: 0.86, tail: 1.12, body: 1, outsideHz: 9000, free: true, lever: 0.66 },
};


export class RallyAudio {
  private readonly buses: Record<keyof Volumes, GainNode>;
  private readonly world: GainNode;
  /** the way out for an engine in the garage, while the world is silent */
  private readonly stand: GainNode;
  private standing: CarId | null = null;
  private jogging?: Loop & { source: AudioBufferSourceNode };
  private stoodAt = 0;
  /** the last bang in the exhaust that nobody has asked about yet */
  private fire = 0;
  private readonly duck: GainNode;
  private readonly gate: GainNode;
  private readonly body: GainNode;
  private readonly tail: GainNode;
  private readonly exhaustFilter: BiquadFilterNode;
  private readonly gearFilter: BiquadFilterNode;
  private readonly tyreFilter: BiquadFilterNode;
  private readonly rainFilter: BiquadFilterNode;
  private readonly interfaceBus: GainNode;
  private readonly carPan: StereoPannerNode;
  private fair?: Village;
  private readonly crowdPan: StereoPannerNode;
  private readonly horn: Horn;
  private shed?: ShedSound;
  private passenger: CoDriverId = 'rory';
  private readonly voiceGroups = new Set<GainNode>(); private radio?: Radio;
  private readonly common = new Map<string, Loop>();
  private readonly placeBeds = new Map<PlaceId, Loop>();
  /** the second sound of a place: bells, steam, surf */
  private readonly second = new Map<PlaceId, Loop>();
  private readonly wheelBed = new Float32Array(roadBeds.length);
  private readonly engineInput = engineInput();
  private readonly engineReady: Promise<void>;
  private engine?: Engine;
  private readonly rivals: OtherCar[] = [];
  private carId: CarId = 'vesper'; private hornKind: HornKind = 'own';
  private real = false; private own: OwnEngine | null = null;
  private acoustics = carSound.vesper;
  private deckReady = false;
  private voiceUntil = 0;
  private greeting = 0;
  private page = 0;
  /** words beside the road: somebody says who they are, or a page is read out. The next ones cut them short, and so does every message */
  private aside?: { group: GainNode; page: boolean; since: number };
  private musicTrack: MusicTrack = 'none';
  private score?: { gain: GainNode; stop(time: number): void };
  private paused = false;
  private hidden = false;
  private previousBrakeLever = 0;
  private previousMode: AudioFrame['camera']['mode'] = 'menu';
  private nextScrape = 0;
  private cueFlags = 0;
  private camera?: AudioFrame['camera'];
  private carDistance = 0;
  private carPanValue = 0;
  private voiceLevel = volumes.voice;
  private bells?: Loop;
  private stoneBed?: Loop;
  private randomState = 0x6a2e497;
  private nextHonk = 0;
  private readonly flushCues = () => this.drainCues();

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly library: AudioLibrary,
    private readonly now = () => ctx.currentTime,
  ) {
    const ceiling = ctx.createWaveShaper();
    const curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) {
      const x = i / (curve.length - 1) * 2 - 1;
      const abs = Math.abs(x);
      curve[i] = Math.sign(x) * (abs < 0.8 ? abs : 0.8 + 0.16 * Math.tanh((abs - 0.8) / 0.16));
    }
    ceiling.curve = curve;
    ceiling.connect(ctx.destination);
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -5;
    limiter.knee.value = 2;
    limiter.ratio.value = 16;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.14;
    limiter.connect(ceiling);
    this.gate = gain(ctx, limiter, 1);
    const master = gain(ctx, this.gate, volumes.master);
    this.duck = gain(ctx, master, 1);
    this.world = gain(ctx, this.duck);
    this.stand = gain(ctx, this.duck);
    this.buses = {
      master,
      engine: gain(ctx, this.world, volumes.engine),
      effects: gain(ctx, this.world, volumes.effects),
      voice: gain(ctx, master, volumes.voice),
      music: gain(ctx, this.duck, volumes.music),
    };

    this.buses.engine.connect(this.stand);
    this.interfaceBus = gain(ctx, master, volumes.effects);
    this.carPan = ctx.createStereoPanner();
    this.carPan.connect(this.buses.engine);
    this.tail = gain(ctx, this.carPan);
    this.body = gain(ctx, this.carPan);
    const exhaustHigh = filter(ctx, this.tail, 'highpass', 35);
    this.exhaustFilter = filter(ctx, exhaustHigh, 'lowpass', 8200);
    const casingHigh = filter(ctx, this.body, 'highpass', 105);
    this.gearFilter = filter(ctx, casingHigh, 'lowpass', 6200);
    this.tyreFilter = filter(ctx, this.buses.effects, 'lowpass', 8000);
    this.rainFilter = filter(ctx, this.buses.effects, 'lowpass', 5600);
    this.crowdPan = ctx.createStereoPanner();
    this.crowdPan.connect(this.buses.effects);
    this.horn = new Horn(ctx, this.buses.effects);
    this.engineReady = createEngine(ctx, this.exhaustFilter, this.gearFilter).then(engine => {
      this.engine = engine;
      engine.onBang = strength => { this.fire = Math.max(this.fire, strength); };
      engine.setCar(this.voice, this.now());
    });
    // A later prepare() reports the failure while the remaining mixer can still start.
    void this.engineReady.catch(() => {});
  }

  async prepare(place: PlaceId, stage?: string): Promise<void> {
    await this.library.prepare(this.ctx, place, stage);
    if (!this.common.size) {
      for (const name of roadBeds) this.common.set(name, this.startLoop(this.library.get(name)!, this.tyreFilter));
      this.common.set('rain', this.startLoop(this.library.get('rain')!, this.rainFilter));
      this.common.set('wind', this.startLoop(this.library.get('terra')!,
        filter(this.ctx, this.buses.effects, 'lowpass', 570)));
      this.common.set('crowd', this.startLoop(this.library.get('crowd')!, this.crowdPan));
      this.deckReady = true;
      const stone = this.library.effects.stone;
      if (stone) {
        const grit = this.library.get(stone[0])!;
        this.stoneBed = this.startLoop(grit, this.tyreFilter, stone[1], stone[1] + stone[2]);
      }
    }
    if (place === 'nose') this.bells ??= this.startLoop(sound(this.ctx, 'cowbells', 0), this.crowdPan);
    if (!this.placeBeds.has(place)) {
      this.placeBeds.set(place, this.startLoop(this.library.get(place)!, this.buses.effects));
    }
    const heard = factsOf(place)?.heard;
    if (heard && !this.second.has(place)) {
      this.second.set(place, this.startLoop(this.library.get(heard.clip)!, heard.tone ? filter(this.ctx, this.buses.effects, 'lowpass', heard.tone) : this.buses.effects));
    }
    await this.engineReady;
    this.engine!.setCar(this.voice, this.now());
    await this.engine!.ready();
  }

  /** The same board can change its passenger in the garage or during a pause. */
  get mate() { return this.passenger; }
  set mate(id: CoDriverId) {
    if (id === this.passenger) return;
    this.passenger = id;
    if (this.carId === 'piggyback') this.changeShed(this.carId);
  }

  private changeShed(car: CarId, shell = bodyFor(car)) {
    this.nextHonk = 0;
    this.shed?.retire(this.now());
    const machine = car === 'moonster' ? 'stilts' : car;
    this.shed = special(machine) ? new ShedSound(machine, this.ctx, this.horn, this.library, this.horn, this.mate, shell) : undefined;
  }

  /** the engine that is heard */
  private get hum() { return this.shed?.shell?.engine === 'hum'; }
  private get electric() { return this.hum || CAR_SPEC[this.carId].electric; }
  private get voice(): EngineId { return this.hum ? 'piggyback' : voiceOf(this.carId, this.own); }
  setCar(car: CarId, real = false, own: OwnEngine | null = null, body?: string): void {
    const was = this.voice, shell = bodyFor(car, body); this.real = real; this.own = own;
    if (car === this.carId && shell === this.shed?.shell) { if (this.voice !== was) this.engine?.setCar(this.voice, this.now()); return; }
    if (this.shed || special(car) || car === 'moonster') this.changeShed(car, shell);
    this.carId = car;
    this.acoustics = carSound[car];
    this.cueFlags = 0;
    this.engine?.setCar(this.voice, this.now());
  }

  private readonly automate = steer;

  startLoop(buffer: AudioBuffer, target: AudioNode, begin = 0, end = buffer.duration) {
    const source = this.ctx.createBufferSource();
    const output = gain(this.ctx, target);
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = begin;
    source.loopEnd = end;
    source.connect(output);
    source.start(this.now(), begin);
    return { source, rate: source.playbackRate, level: output.gain };
  }

  setHidden(hidden: boolean): void {
    if (this.hidden === hidden) return;
    this.hidden = hidden;
    level(this.gate.gain, hidden ? 0 : 1, this.now(), 0.045);
    if (hidden) { this.cancelVoice(this.now()); this.shed?.hush(this.now()); }
  }

  update(_dt: number, frame: AudioFrame): void {
    const time = this.now();
    const car = frame.car;
    const camera = frame.camera;
    const mode = camera.mode;
    const cockpit = mode === 'cockpit';
    const menu = mode === 'menu';
    this.camera = camera;
    if (frame.paused !== this.paused) {
      this.paused = frame.paused;
      if (frame.paused) this.cancelVoice(time);
    }
    this.automate(this.world.gain, menu || frame.paused ? 0 : 1, time, 0.066);
    if (frame.cheese && !menu) {
      this.fair ??= new Village(this.ctx, this.buses.effects, this.buses.music, time);
      this.fair.update(frame.cheese, camera, time, frame.paused || this.hidden);
    } else if (this.fair) { this.fair.stop(time); this.fair = undefined; }
    if (menu || frame.paused) {
      this.shed?.hush(time); this.horn.release(time); if (!this.standing) this.servo(0, 0, time);
      for (const r of this.rivals) r.hush(time);
      this.previousMode = mode;
      return;
    }
    if (this.standing) this.rev(null);
    this.horn.hear(frame.place, cockpit && (!this.shed || this.acoustics.cabinHz < 6000), time);
    const dx = car.pos[0] - camera.pos[0];
    const dy = car.pos[1] - camera.pos[1];
    const dz = car.pos[2] - camera.pos[2];
    const distance = Math.hypot(dx, dy, dz);
    this.carDistance = distance;
    this.carPanValue = cockpit ? 0 : panAt(car.pos, camera, distance);
    const trackside = mode === 'replay' || mode === 'far';
    const relativeSpeed = ((car.vel[0] - camera.vel[0]) * dx + (car.vel[1] - camera.vel[1]) * dy +
      (car.vel[2] - camera.vel[2]) * dz) / Math.max(1, distance);
    const doppler = trackside ? clamp(343 / (343 + relativeSpeed), 0.76, 1.29) : 1;
    const near = trackside ? 1 / (1 + (distance / 10) ** 1.33) : 1;
    if (this.shed && !this.hidden) this.shed.update(car, frame, time, doppler, near, this.carPanValue * (trackside ? .93 : .31), frame.horn, this.hornKind);
    else if (frame.horn && !this.hidden) this.horn.press(this.hornKind === 'own' ? this.carId : this.hornKind, time);
    else this.horn.release(time);
    const speed = Math.abs(car.speed);
    this.engineInput.note = this.own?.note ?? 0;
    readEngine(car, this.own?.limit ?? limitOf(this.carId, this.real), this.own ? false : !!this.acoustics.free, doppler, this.engineInput, this.electric); if (frame.easing) this.engineInput.throttle = Math.max(this.engineInput.throttle, frame.easing);
    this.engine?.update(this.engineInput, time);
    const acoustics = this.acoustics;
    this.automate(this.tail.gain, near * acoustics.tail * (cockpit ? acoustics.cabinTail : mode === 'bonnet' ? 0.75 : 0.9), time);
    this.automate(this.body.gain, near * acoustics.body * (cockpit ? 0.72 : mode === 'bonnet' ? 0.45 : 0.31), time);
    this.automate(this.exhaustFilter.frequency,
      cockpit ? acoustics.cabinHz : Math.max(600, acoustics.outsideHz / (1 + distance * 0.036)), time, 0.045, 24);
    this.automate(this.gearFilter.frequency,
      cockpit ? 4900 : Math.max(600, 6400 / (1 + distance * 0.067)), time, 0.045, 24);
    this.automate(this.carPan.pan, this.carPanValue * (trackside ? 0.93 : 0.31), time);
    this.servo(frame.servo ?? 0, near * (cockpit ? 0.7 : 1), time);
    this.blow(car.fan ?? 1, near * (cockpit ? 1 : 0.8), doppler, time);
    const speedWeight = Math.sqrt(clamp(speed / 40)) * clamp(speed / 3);
    const loose = tyreNoise(car, this.wheelBed, this.carId === 'fishtank' || this.carId === 'soletrader');
    const { ground = 1 } = acoustics, { brawn = 0 } = CAR_SPEC[this.carId]; // a wall of five metres by two and a half: up there the wind goes on rising where others have long had all of it
    const groundNear = (trackside ? near : 1) * ground;
    this.automate(this.tyreFilter.frequency, cockpit ? 1850 : Math.max(950, 8000 / (1 + distance * 0.045)),
      time, 0.045, 24);
    for (let i = 0; i < roadBeds.length; i++) {
      const bed = this.common.get(roadBeds[i]);
      if (!bed) continue;
      this.automate(bed.rate, clamp(0.68 + speed / 72 + this.wheelBed[i] * 0.15, 0.64, 1.65) * doppler, time);
      const gain = i === 6 ? 0.68 : i === 0 ? 0.51 : 0.39;
      this.automate(bed.level, this.wheelBed[i] * groundNear * gain, time);
    }
    if (this.stoneBed) {
      this.automate(this.stoneBed.rate, 0.7 + Math.min(1.55, speed / 30), time);
      this.automate(this.stoneBed.level, speedWeight * loose * groundNear * (cockpit ? 0.24 : 0.18), time);
    }
    const rain = this.common.get('rain');
    if (rain) {
      this.automate(rain.level, frame.rain * (cockpit ? 0.26 : 0.17), time, 0.15);
      this.automate(this.rainFilter.frequency, cockpit ? 4100 : 8500, time, 0.15);
    }
    const wind = this.common.get('wind');
    if (wind) {
      this.automate(wind.level, (frame.wind * (1 - 0.36 * frame.forest) * 0.19 +
        (speedWeight + brawn * 0.8 * clamp((speed - 30) / 50)) * (cockpit ? 0.1 : 0.33) * ground) * (trackside ? 0.7 : 1), time, 0.13);
      this.automate(wind.rate, 0.79 + speedWeight * 0.36, time, 0.13);
    }
    if (this.bells) {
      const meadow = clamp(1.4 - Math.abs(car.s - 3250) * .011);
      const face = car.s > 3900 && car.s < 4940 ? clamp(1.2 - frame.crowdDistance / 41) : 0;
      this.automate(this.bells.level, frame.place === 'nose' ? Math.max(.65 * meadow, face) * (cockpit ? .19 : .38) : 0, time, .13);
    }
    const crowd = this.common.get('crowd');
    if (crowd) {
      const close = 1 / (1 + (Math.max(0, frame.crowdDistance) / 12) ** 2.15);
      this.automate(crowd.level, close * clamp(frame.crowd) * 0.94, time, 0.08);
      this.automate(this.crowdPan.pan, clamp(car.d * 0.22 - this.carPanValue * 0.52, -0.82, 0.82), time, 0.12);
    }
    for (let i = 0; i < PLACES.length; i++) {
      const place = PLACES[i];
      const bed = this.placeBeds.get(place);
      if (bed) this.automate(bed.level, place === frame.place && !frame.cheese ? (cockpit ? 0.1 : 0.24) : 0, time, 0.16);
      const second = this.second.get(place);
      if (!second) continue;
      const loud = place === frame.place ? clamp(frame.heard ?? 0) : 0, [faint, full] = factsOf(place)!.heard!.rate ?? [1, 1];
      this.automate(second.level, loud * (cockpit ? 0.4 : 0.6), time, 0.1);
      this.automate(second.rate, faint + (full - faint) * loud, time, 0.1);
    }
    const first = frame.rival ? 1 : 0, field = first + (frame.others?.length ?? 0);
    for (let i = 0; i < Math.max(field, this.rivals.length); i++) {
      if (i < field && this.deckReady) this.others(i).update(i < first ? frame.rival! : frame.others![i - first]!, frame, time, this.real);
      else this.rivals[i]?.hush(time);
    }
    if (this.previousMode === 'menu' && speed < 2 && car.rpm < (this.shed ? 1800 : 1500) && this.carId !== 'soletrader' && !this.electric) this.cueFlags |= 1;
    if (car.handbrake > 0.48 && this.previousBrakeLever < 0.35) this.cueFlags |= 2;
    this.previousMode = mode;
    this.previousBrakeLever = car.handbrake;
    if (this.cueFlags) queueMicrotask(this.flushCues);
  }

  private whirr?: { motor: OscillatorNode; teeth: OscillatorNode; out: GainNode };
  /** the fans of the car, while it has any */
  private blower?: { of: CarSound['fans']; out: GainNode; notes: OscillatorNode[] };
  /** a motor no bigger than a thumb: it is there for as long as something moves */
  private servo(way: number, loud: number, time: number, to = this.buses.effects): void {
    const { ctx, whirr } = this;
    if (way && !whirr) {
      const motor = ctx.createOscillator(), teeth = ctx.createOscillator(), rattle = ctx.createGain(), out = gain(ctx, to);
      motor.type = 'sawtooth'; motor.frequency.setValueAtTime(190, time); motor.frequency.setTargetAtTime(way > 0 ? 455 : 405, time, 0.07);
      teeth.frequency.value = 23; rattle.gain.value = 45; teeth.connect(rattle).connect(motor.detune);
      motor.connect(filter(ctx, out, 'lowpass', 2400)); level(out.gain, 0.06 * loud, time, 0.02);
      motor.start(time); teeth.start(time); this.whirr = { motor, teeth, out };
    } else if (!way && whirr) {
      const { motor, teeth, out } = whirr; this.whirr = undefined;
      motor.frequency.setTargetAtTime(170, time, 0.05); level(out.gain, 0, time, 0.03); motor.onended = () => out.disconnect(); motor.stop(time + 0.3); teeth.stop(time + 0.3);
    }
  }

  /** Fans that suck the car onto the road: the blades sing, higher the faster they turn. `strength`: what they are set to, 0..1 */
  private blow(strength: number, loud: number, doppler: number, time: number): void {
    const { ctx } = this, { fans } = this.acoustics; let { blower } = this;
    if (blower && blower.of !== fans) { const { out, notes } = blower; level(out.gain, 0, time, 0.05); notes[0]!.onended = () => out.disconnect(); for (const n of notes) n.stop(time + 0.4); blower = this.blower = undefined; }
    if (!fans) return;
    if (!blower) {
      const out = gain(ctx, this.buses.effects), soft = filter(ctx, out, 'lowpass', 3400), notes = (fans[1] ? [1, fans[1], 0.25] : [1, 0.25]).map(k => { const n = ctx.createOscillator(); n.type = k < 0.5 ? 'triangle' : 'sawtooth'; n.frequency.value = 40; n.connect(soft); n.start(time); return n; });
      blower = this.blower = { of: fans, out, notes };
    }
    blower.notes.forEach((n, i) => this.automate(n.frequency, fans[0] * (i === blower.notes.length - 1 ? 0.25 : i ? fans[1] : 1) * (0.08 + 0.92 * strength) * doppler, time, 0.3, 1));
    this.automate(blower.out.gain, fans[2] * strength ** 1.5 * loud, time, 0.25, 0.0005);
  }

  /** the other player's car makes its sounds only once there is one */
  private others(i: number): OtherCar {
    return this.rivals[i] ??= new OtherCar(this.ctx, this.library, this.buses.engine, this.buses.effects, carSound,
      (buffer, target) => this.startLoop(buffer, target),
      (name, target, amount, rate) => this.play(this.library.effects[name], target, this.now(), amount, rate), this.horn);
  }

  drainCues(): void {
    if (this.cueFlags & 1 && !this.shed?.pull(this.now())) this.effect('starter', 0.36, 1, this.carPanValue);
    if (this.cueFlags & 2) this.effect('ratchet', 0.51, 1, 0);
    this.cueFlags = 0;
  }

  private play(
    slice: Slice | undefined, target: AudioNode, time: number,
    amount = 1, rate = 1, pan = 0,
  ): AudioBufferSourceNode | undefined {
    if (!slice) return;
    const buffer = this.library.get(slice[0]);
    if (!buffer) return;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    let output = target;
    if (amount !== 1 || pan !== 0) {
      const g = gain(this.ctx, target, amount);
      output = g;
      if (pan) {
        const stereo = this.ctx.createStereoPanner();
        stereo.pan.value = clamp(pan, -1, 1);
        stereo.connect(g);
        output = stereo;
      }
      source.onended = () => { source.disconnect(); output.disconnect(); g.disconnect(); };
    }
    source.connect(output);
    source.start(time, slice[1], slice[2]);
    return source;
  }

  private effect(name: string, amount: number, rate: number, pan: number): void {
    this.play(this.library.effects[name], this.buses.effects, this.now(), amount, rate, pan);
  }

  private quietUntil = 0; /** how loud the last tenths of a second were with it, as energy */ private clatter = 0; private clatterAt = 0;
  /** something light has been knocked over or has come down; far behind the car one hears nothing of it, and a whole pile is no louder than one good hit: the engine stays on top */
  thud(t: Thud): void {
    const camera = this.camera; if (this.paused || this.hidden || !camera) return;
    const dist = Math.hypot(t.pos[0] - camera.pos[0], t.pos[1] - camera.pos[1], t.pos[2] - camera.pos[2]), down = t.what.startsWith('drop'), time = this.now(); if (down && time < this.quietUntil) return;
    this.clatter *= Math.exp((this.clatterAt - time) / 0.15); this.clatterAt = time;
    const loud = clamp(t.speed / (down ? 9 : 17), 0.08, 1) * (down ? 0.6 : 0.9) * (camera.mode === 'cockpit' ? 0.55 : 1) / (1 + (dist / 9) ** 1.5), amount = Math.min(loud, Math.sqrt(Math.max(0, (camera.mode === 'cockpit' ? 0.25 : 0.7) - this.clatter))); if (amount < 0.012) return; this.clatter += amount * amount; if (down) this.quietUntil = time + 0.035;
    this.randomState = Math.imul(this.randomState, 1664525) + 1013904223 | 0; this.effect(t.what, amount, 0.86 + (this.randomState >>> 0) / 4294967296 * 0.3, panAt(t.pos, camera, dist));
  }

  event(event: SimEvent): void {
    if (this.paused || this.hidden) return;
    this.shed?.event(event, this.now());
    if (event.type === 'trick' || event.type === 'cheer') return;
    if (event.type === 'pancake') {
      const source = this.ctx.createBufferSource();
      source.buffer = bodyNoise(this.ctx, event.pop ? SPRING : SQUEEZE);
      source.connect(this.buses.effects); source.onended = () => source.disconnect();
      source.start(this.now()); return;
    }
    this.randomState = Math.imul(this.randomState, 1664525) + 1013904223 | 0;
    const pitch = 0.9 + (this.randomState >>> 0) / 4294967296 * 0.21;
    const camera = this.camera;
    let pan = this.carPanValue;
    let dist = this.carDistance;
    if ('pos' in event && camera) {
      dist = Math.hypot(event.pos[0] - camera.pos[0], event.pos[1] - camera.pos[1], event.pos[2] - camera.pos[2]);
      pan = panAt(event.pos, camera, dist);
    }
    const near = camera?.mode === 'replay' || camera?.mode === 'far' ? 1 / (1 + (dist / 11) ** 1.35) : 1;
    switch (event.type) {
      case 'smash': {
        // The first tile is low, even if the truck started at the other end or in the middle.
        const tile = event.kind === Hit.Domino || event.kind === Hit.Loo;
        const rate = tile ? .83 + Math.min(.87, (event.rank ?? 0) * (event.kind === Hit.Loo ? .072 : .023)) : pitch;
        const loud = tile ? .56 : event.kind === Hit.Tin ? .58 : .32;
        this.effect(impactSample[event.kind], loud / (1 + (dist / 21) ** 1.8), rate, pan);
        break;
      }
      case 'impact': {
        const key = event.kind === -1 ? 'land' : impactSample[event.kind];
        const strength = clamp(event.speed / 13, 0.09, 1.12);
        this.effect(key, near * strength, pitch, pan);
        if (event.kind === Hit.Barrier && event.speed > 7) this.effect('scrape', near * strength * 0.32, pitch, pan);
        break;
      }
      case 'land': this.effect('land', near * clamp(event.speed / 9, 0.12, 1), pitch, pan); break;
      case 'splash': this.effect('splash', near * clamp(event.size, 0.14, 1.05), pitch, pan); break;
      case 'shift': {
        if (this.electric) break; // there is only one gear
        const up = event.to > event.from;
        this.effect('shift', near * 0.44, pitch * (this.acoustics.lever ?? 1) * (up ? 1 : 0.92), pan);
        break;
      }
      case 'scrape': {
        const time = this.now();
        if (time < this.nextScrape) break;
        this.nextScrape = time + 0.21;
        const key = event.surface === Surface.Grass || event.surface === Surface.Forest ? 'bush' : 'scrape';
        this.effect(key, near * clamp(event.speed / 20, 0.07, 0.61), pitch, pan);
        break;
      }
    }
  }

  private cancelVoice(time: number): void {
    for (const group of this.voiceGroups) {
      group.gain.cancelScheduledValues(time);
      level(group.gain, 0, time, 0.013);
    }
    this.voiceGroups.clear(); this.aside = undefined;
    this.voiceUntil = time;
    this.duck.gain.cancelScheduledValues(time);
    level(this.duck.gain, 1, time, 0.12);
  }

  private hush(): void {
    const time = this.now(), group = this.aside?.group; if (!group) return;
    this.aside = undefined; this.voiceGroups.delete(group);
    group.gain.cancelScheduledValues(time); level(group.gain, 0, time, 0.013);
    this.duck.gain.cancelScheduledValues(time); level(this.duck.gain, 1, Math.max(time, this.voiceUntil), 0.12);
  }

  /** a piece of the co-driver's recordings; with `seconds` it is looped for so long */
  private playVoice(piece: VoicePiece, target: AudioNode, time: number, seconds?: number): AudioBufferSourceNode | undefined {
    const sound = this.library.voice.get(piece);
    if (!sound) return;
    const source = this.ctx.createBufferSource();
    source.buffer = sound.buffer;
    source.connect(target);
    if (seconds === undefined) source.start(time, sound.from, piece.seconds);
    else {
      source.loop = true;
      source.loopStart = sound.from;
      source.loopEnd = sound.from + piece.seconds;
      source.start(time, sound.from);
      source.stop(time + seconds);
    }
    return source;
  }

  /** `beat`: every piece begins so many seconds after the one before */
  speak(clips: string[], urgent = false, beat = 0): void {
    const time = this.now();
    if (urgent) { this.greeting++; this.cancelVoice(time); }
    if (!clips.length || this.hidden || this.paused || this.voiceLevel === 0) return;
    const pieces = this.library.voice.plan(clips);
    if (!pieces.length) return;
    this.hush();
    const radio = CAR_SPEC[this.carId].radio ? this.radio ??= new Radio(this.ctx, this.buses.voice) : undefined, group = gain(this.ctx, radio?.band ?? this.buses.voice, 1);
    const start = Math.max(time + (urgent ? 0.045 : 0.018), this.voiceUntil);
    // the switch clicks once before and once after a whole message, never between its pieces
    const [on, off] = this.library.voice.plan(['switchon', 'switchoff']);
    if (on) this.playVoice(on, group, start);
    let next = start + Math.max(0.02, (on?.seconds ?? 0) - 0.012);
    for (let i = 0; i < pieces.length; i++) {
      if (i) next += beat ? Math.max(0.02, beat - pieces[i - 1].seconds) : /^\d/.test(pieces[i].key) ? 0.04 : 0.02;
      this.playVoice(pieces[i], group, next);
      next += pieces[i].seconds;
    }
    const [line] = this.library.voice.plan(['line']);
    if (radio) radio.noise(group, start, next + 0.02); else if (line) this.playVoice(line, group, start + 0.01, next + 0.02 - start);
    this.voiceUntil = next + Math.max(0.06, off?.seconds ?? 0);
    this.voiceGroup(group, off && this.playVoice(off, group, next + 0.01), time, this.voiceUntil, 0.63);
  }

  /** what has just been put in line for `group` is said until `end`; everything else steps back meanwhile */
  private voiceGroup(group: GainNode, last: AudioBufferSourceNode | undefined, time: number, end: number, others: number): void {
    this.voiceGroups.add(group);
    const done = () => {
      group.disconnect();
      this.voiceGroups.delete(group); if (this.aside?.group === group) this.aside = undefined;
    };
    if (last) last.onended = done;
    else setTimeout(done, (end - time + 0.5) * 1000);
    this.duck.gain.cancelScheduledValues(time);
    level(this.duck.gain, others, time, 0.024);
    level(this.duck.gain, 1, end, 0.071);
  }

  /** a co-driver says who they are, close by, outside any landscape: for the options */
  hello(who: CoDriverId): void {
    const turn = ++this.greeting;
    this.cancelVoice(this.now());
    void this.library.voice.hello(this.ctx, who).then(buffer => {
      if (turn !== this.greeting || this.hidden || !this.voiceLevel) return;
      const time = this.now(), group = gain(this.ctx, this.buses.voice, 1), source = this.ctx.createBufferSource();
      this.cancelVoice(time);
      source.buffer = buffer; source.connect(group); source.start(time);
      this.voiceGroup(group, source, time, time + buffer.duration, 0.45); this.aside = { group, page: false, since: time };
    }).catch((error: unknown) => console.warn(`${who} says nothing`, error));
  }

  /** What stands on a page, for whoever is still learning to read: of these texts the recorded ones, one after the other, once the co-driver has finished. No texts: silence. */
  read(texts: readonly string[]): void {
    const turn = ++this.page; if (this.aside?.page) this.hush();
    if (texts.length) void this.library.words.say(this.ctx, texts).then(found => {
      if (turn !== this.page || !found.length || this.hidden || !this.voiceLevel) return;
      const time = this.now(); if (this.aside && time - this.aside.since < 0.6) return; // a co-driver who has just been picked says the name themselves
      this.hush(); const group = gain(this.ctx, this.buses.voice, 1); let next = Math.max(time + 0.02, this.voiceUntil), last: AudioBufferSourceNode | undefined;
      for (const { buffer, from, seconds } of found) { last = this.ctx.createBufferSource(); last.buffer = buffer; last.connect(group); last.start(next, from, seconds); next += seconds + 0.16; }
      this.voiceGroup(group, last, time, next, 0.5); this.aside = { group, page: true, since: time };
    }).catch((error: unknown) => console.warn('This page is not read out', error));
  }

  setHorn(kind: HornKind): void { this.hornKind = kind; }

  ui(sound: UiSound): void {
    if (sound === 'coin') return this.coin();
    if (sound === 'prize') { const time = this.now(); this.horn.hush(time); this.horn.press('fanfare', time, this.interfaceBus); this.horn.release(time + 0.8); return; }
    this.play(this.library.effects[sound], this.interfaceBus, this.now(), 0.46);
  }

  /** a coin falls on the pile: two rings, the second one higher and longer */
  private coin(): void {
    const time = this.now();
    if (this.hidden) return;
    for (const [at, hz, last] of [[0, 1720, 0.05], [0.055, 2290, 0.34]]) for (const [k, strength] of [[1, 0.05], [2.41, 0.022], [3.93, 0.011]]) {
      const ring = this.ctx.createOscillator(), out = this.ctx.createGain();
      ring.frequency.value = hz * k; out.gain.setValueAtTime(strength, time + at); out.gain.exponentialRampToValueAtTime(0.0001, time + at + last / Math.sqrt(k) * 1.6);
      ring.connect(out).connect(this.interfaceBus); ring.start(time + at); ring.stop(time + at + 0.6); ring.onended = () => out.disconnect();
    }
  }

  /** The garage: the engine of the car on show, running on the spot. `loud`: 0 to 1. null: it is off, or nobody looks any more. */
  rev(id: CarId | null, car?: VehicleState, loud = 1, servo = 0, own?: OwnEngine): void {
    const time = this.now(), { engine, engineInput: input } = this;
    if (id === 'soletrader' && car && loud) {
      const loop = this.jogging ??= this.startLoop(sound(this.ctx, 'patter', 0), this.interfaceBus);
      this.automate(loop.level, loud * .48, time); this.automate(loop.rate, .39 + loud * 1.43, time);
    } else if (this.jogging) {
      this.automate(this.jogging.level, 0, time, .009);
      this.jogging.source.stop(time + .07);
      this.jogging = undefined;
    }
    if (!id || !car) {
      if (!this.standing) return;
      this.automate(this.stand.gain, 0, time, 0.05); this.servo(0, 0, time);
      if (this.score) level(this.score.gain.gain, 0.9, time, 0.5);
      if (time - this.stoodAt < 0.35) return; // it is called until it has died away
      this.standing = null; this.fire = input.rpm = 0; engine?.update(input, time); engine?.setCar(this.voice, time);
      return;
    }
    engine?.setCar(id === this.carId && this.hum ? 'piggyback' : voiceOf(id, own), time);
    input.note = own?.note ?? 0;
    if (id !== this.standing) {
      if (!this.standing && this.score) level(this.score.gain.gain, 0.4, time, 0.12);
      this.standing = id;
    }
    this.stoodAt = time;
    const { tail, body, outsideHz, free } = carSound[id];
    readEngine(car, own?.limit ?? limitOf(id, this.real), own ? false : !!free, 1, input, id === this.carId ? this.electric : CAR_SPEC[id].electric);
    engine?.update(input, time);
    this.automate(this.tail.gain, tail * 0.72, time); this.automate(this.body.gain, body * 0.5, time);
    this.automate(this.exhaustFilter.frequency, outsideHz * 0.8, time, 0.045, 24); this.automate(this.gearFilter.frequency, 5200, time, 0.045, 24);
    this.automate(this.carPan.pan, 0.14, time); // it stands to the right of the menu
    this.automate(this.stand.gain, loud * 1.1, time, loud ? 0.02 : 0.05); this.servo(servo, 0.6, time, this.interfaceBus);
  }

  /** how hard it has banged in the exhaust since the last call, 0 to about 1: ours, or the other player's */
  bang(other = false): number {
    if (other) return this.rivals[0]?.bang() ?? 0;
    const { fire } = this; this.fire = 0; return this.hum ? 0 : fire;
  }

  /** the starter turns */
  crank(): void { if (!this.hidden && !this.hum && !this.shed?.pull(this.now(), this.interfaceBus)) this.play(this.library.effects.starter, this.interfaceBus, this.now(), 0.5, 1, 0.14); }

  /** the horn once, close by, outside any landscape: for the garage */
  honk(kind = this.hornKind): void {
    const time = this.now();
    if (this.hidden || time < this.nextHonk) return;
    this.nextHonk = time + (this.shed && kind === 'own' ? .52 : .12); this.horn.hush(time);
    if (this.shed && kind === 'own') { this.shed.show(time, this.interfaceBus); return; }
    this.horn.press(kind === 'own' ? this.carId : kind, time, this.interfaceBus);
    this.horn.release(time + 0.3);
  }

  get musicBus(): AudioNode { return this.buses.music; }

  music(track: MusicTrack): void {
    if (track !== 'none' && track !== 'results' && this.fair) { this.fair.stop(this.now()); this.fair = undefined; }
    if (track === this.musicTrack) return;
    this.musicTrack = track;
    this.score?.stop(this.now());
    this.score = undefined;
    if (track === 'none') return;
    this.score = SCORES[track](this.ctx, this.buses.music, this.now());
  }

  setVolumes(next: Volumes): void {
    const time = this.now();
    for (const channel of channels) {
      level(this.buses[channel].gain, clamp(next[channel]), time, 0.028);
    }
    level(this.interfaceBus.gain, clamp(next.effects), time, 0.028);
    this.voiceLevel = clamp(next.voice);
    if (!this.voiceLevel) this.cancelVoice(time);
  }
}

/** A squeaky toy giving up its air. Then the spring under the roof unwinds. */
const SQUEEZE: Steps = [[0, .19, 180, 64, .39, 'thump'], [.018, .12, 380, 768, .27, 'whine'],
  [.12, .34, 760, 129, .36, 'horn'], [.37, .15, 247, 90, .18, 'sine']];
const SPRING: Steps = [[0, .16, 112, 480, .48, 'whine'], [.13, .088, 482, 294, .31, 'sine'],
  [.214, .09, 296, 424, .26, 'sine'], [.3, .08, 423, 365, .18, 'sine'], [.38, .25, 371, 388, .1, 'ring']];
