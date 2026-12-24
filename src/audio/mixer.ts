import { CAR_SPEC, Hit, PLACES, Surface } from '../contracts';
import type { AudioFrame, CarId, PlaceId, SimEvent, UiSound, Vec3, Volumes } from '../contracts';
import { createEngine, fallbackBank, type Engine } from './engine';
import { Horn } from './horn';
import { AudioLibrary, roadBeds } from './library';
import type { Slice } from './library';
import type { VoicePiece } from './voice';

const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
const volumes: Volumes = { master: 0.85, engine: 0.84, effects: 0.8, voice: 1, music: 0.6 };
const channels = ['master', 'engine', 'effects', 'voice', 'music'] as const;
const meshRatio = [8.6, 0, 13.4, 10.4, 8.6, 7.2, 6.25, 5.55];
const surfaceBed = [
  0, 0, 1, 0, 1, 2, 3, 4, 4, 4, 5, 5, 0, 3, 2, 3,
] as const;
const impactSample = ['tree', 'rock', 'rock', 'barrier', 'post', 'bush', 'bale', 'tree', 'land'];
interface CarSound {
  cabinHz: number; cabinTail: number; tail: number; body: number; outsideHz: number;
  /** when the foot comes off: the valve of the turbocharger (level, pitch), or a long sigh ... */ valve?: [number, number]; sigh?: true;
  /** ... and bangs in the exhaust: level, pitch, seconds later */ pops?: [number, number, number][];
  /** unburnt fuel between the gears: level and pitch; `plain` = beside the exhaust, not through it */ bang?: [number, number]; plain?: true;
  /** a crack at every upshift: level, pitch */ crack?: [number, number];
  /** no turbocharger */ free?: true;
  /** pitch of the gear lever */ lever?: number;
}
const carSound: Record<CarId, CarSound> = {
  vesper: { cabinHz: 1130, cabinTail: 0.64, tail: 1, body: 1, outsideHz: 8700, valve: [0.41, 1], bang: [0.7, 1], plain: true },
  tarn: { cabinHz: 1350, cabinTail: 0.71, tail: 1.09, body: 0.94, outsideHz: 9200, valve: [0.29, 0.92], pops: [[0.47, 0.88, 0.035], [0.29, 1.02, 0.151], [0.17, 0.83, 0.265]], bang: [0.72, 0.9] },
  trophee: { cabinHz: 1550, cabinTail: 0.74, tail: 1.09, body: 1.02, outsideHz: 7500, sigh: true, lever: 0.82 },
  dorata: { cabinHz: 2570, cabinTail: 0.67, tail: 0.92, body: 0.91, outsideHz: 10300, free: true, pops: [[0.61, 1.32, 0.016], [0.36, 1.12, 0.107]], bang: [0.62, 1.3], crack: [0.53, 1.42] },
  lama: { cabinHz: 2350, cabinTail: 0.72, tail: 1, body: 1.02, outsideHz: 9900, free: true, pops: [[0.5, 1.5, 0.014], [0.33, 1.24, 0.1], [0.2, 1.42, 0.17]], bang: [0.56, 1.45], crack: [0.36, 1.6], lever: 1.08 },
  dado: { cabinHz: 1260, cabinTail: 0.67, tail: 1.03, body: 1, outsideHz: 9000, valve: [0.38, 1.14], pops: [[0.27, 1.02, 0.12]], bang: [0.64, 1], lever: 1.04 },
  bock: { cabinHz: 1520, cabinTail: 0.73, tail: 1.06, body: 1, outsideHz: 9200, valve: [0.46, 0.8], pops: [[0.52, 0.8, 0.03], [0.41, 0.94, 0.17], [0.3, 0.78, 0.3], [0.19, 0.9, 0.42]], bang: [0.8, 0.82], lever: 0.94 },
  fubuki: { cabinHz: 1060, cabinTail: 0.69, tail: 1.07, body: 0.96, outsideHz: 8200, valve: [0.44, 0.9], bang: [0.6, 0.85], lever: 0.97 },
  oni: { cabinHz: 1310, cabinTail: 0.7, tail: 1.03, body: 0.98, outsideHz: 9100, valve: [0.28, 1.06], pops: [[0.6, 1, 0.02], [0.5, 0.9, 0.11], [0.54, 1.08, 0.19], [0.42, 0.95, 0.31], [0.36, 1.04, 0.4], [0.26, 0.9, 0.53]], bang: [0.8, 1.02] },
  baram: { cabinHz: 1620, cabinTail: 0.66, tail: 0.98, body: 1.06, outsideHz: 9600, valve: [0.34, 1.28], pops: [[0.42, 1.2, 0.02], [0.3, 1.34, 0.09], [0.22, 1.18, 0.15]], bang: [0.62, 1.24], crack: [0.3, 1.3], lever: 1.1 },
};


interface Loop {
  rate: AudioParam;
  level: AudioParam;
}

function gain(ctx: BaseAudioContext, destination: AudioNode, level = 0): GainNode {
  const node = ctx.createGain();
  node.gain.value = level;
  node.connect(destination);
  return node;
}

function filter(
  ctx: BaseAudioContext, destination: AudioNode, type: BiquadFilterType, hz: number, db = 0,
): BiquadFilterNode {
  const node = ctx.createBiquadFilter();
  node.type = type;
  node.frequency.value = hz;
  node.Q.value = 0.55;
  node.gain.value = db;
  node.connect(destination);
  return node;
}

function level(param: AudioParam, value: number, time: number, ease = 0.045): void {
  param.setTargetAtTime(value, time, ease);
}

export class RallyAudio {
  private readonly buses: Record<keyof Volumes, GainNode>;
  private readonly world: GainNode;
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
  private readonly crowdPan: StereoPannerNode;
  private readonly horn: Horn;
  private readonly voiceGroups = new Set<GainNode>();
  private readonly common = new Map<string, Loop>();
  private readonly targets = new WeakMap<AudioParam, number>();
  private readonly placeBeds = new Map<PlaceId, Loop>();
  private readonly wheelBed = new Float32Array(roadBeds.length);
  private readonly engineInput = { rpm: 1020, throttle: 0, boost: 0, gearHz: 0, limiter: 0, doppler: 1 };
  private readonly engineReady: Promise<void>;
  private engine?: Engine;
  private carId: CarId = 'vesper';
  private revLimit = CAR_SPEC.vesper.limit;
  private acoustics = carSound.vesper;
  private release?: Slice;
  private deckReady = false;
  private voiceUntil = 0;
  private musicTrack: 'menu' | 'results' | 'none' = 'none';
  private score?: { source: AudioBufferSourceNode; gain: GainNode };
  private musicRequest = 0;
  private paused = false;
  private hidden = false;
  private previousThrottle = 0;
  private previousBoost = 0;
  private previousBrakeLever = 0;
  private previousMode: AudioFrame['camera']['mode'] = 'menu';
  private nextFlutter = 0;
  private nextExhaustCue = 0;
  private nextScrape = 0;
  private cueFlags = 0;
  private camera?: AudioFrame['camera'];
  private carDistance = 0;
  private carPanValue = 0;
  private voiceLevel = volumes.voice;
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
    this.buses = {
      master,
      engine: gain(ctx, this.world, volumes.engine),
      effects: gain(ctx, this.world, volumes.effects),
      voice: gain(ctx, master, volumes.voice),
      music: gain(ctx, this.duck, volumes.music),
    };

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
    this.engineReady = createEngine(ctx, this.exhaustFilter, this.gearFilter,
      car => library.decode(ctx, fallbackBank(car))).then(engine => {
      this.engine = engine;
      engine.setCar(this.carId, this.now());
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
      const relief = this.library.get('trophee-release')!;
      this.release = ['trophee-release', 0, relief.duration];
      this.deckReady = true;
      const stone = this.library.effects.stone;
      if (stone) {
        const grit = this.library.get(stone[0])!;
        this.stoneBed = this.startLoop(grit, this.tyreFilter, stone[1], stone[1] + stone[2]);
      }
    }
    if (!this.placeBeds.has(place)) {
      this.placeBeds.set(place, this.startLoop(this.library.get(place)!, this.buses.effects));
    }
    await this.engineReady;
    this.engine!.setCar(this.carId, this.now());
    await this.engine!.ready();
  }

  setCar(car: CarId): void {
    if (car === this.carId) return;
    this.carId = car;
    this.acoustics = carSound[car];
    this.revLimit = CAR_SPEC[car].limit;
    this.previousThrottle = 0;
    this.previousBoost = 0;
    this.nextFlutter = 0;
    this.nextExhaustCue = 0;
    this.cueFlags = 0;
    this.engine?.setCar(car, this.now());
  }

  private automate(param: AudioParam, value: number, time: number, ease = 0.045, step = 0.003): void {
    const previous = this.targets.get(param);
    if (previous === value || (previous !== undefined && value !== 0 && Math.abs(previous - value) < step)) return;
    this.targets.set(param, value);
    level(param, value, time, ease);
  }

  startLoop(buffer: AudioBuffer, target: AudioNode, begin = 0, end = buffer.duration): Loop {
    const source = this.ctx.createBufferSource();
    const output = gain(this.ctx, target);
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = begin;
    source.loopEnd = end;
    source.connect(output);
    source.start(this.now(), begin);
    return { rate: source.playbackRate, level: output.gain };
  }

  private panAt(pos: Vec3, camera: AudioFrame['camera'], distance: number): number {
    const { forward: f, up: u, pos: p } = camera;
    const rightX = f[1] * u[2] - f[2] * u[1];
    const rightY = f[2] * u[0] - f[0] * u[2];
    const rightZ = f[0] * u[1] - f[1] * u[0];
    return clamp(((pos[0] - p[0]) * rightX + (pos[1] - p[1]) * rightY +
      (pos[2] - p[2]) * rightZ) / Math.max(distance, 2), -1, 1);
  }

  setHidden(hidden: boolean): void {
    if (this.hidden === hidden) return;
    this.hidden = hidden;
    level(this.gate.gain, hidden ? 0 : 1, this.now(), 0.045);
    if (hidden) this.cancelVoice(this.now());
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
    if (menu || frame.paused) {
      this.horn.release(time);
      this.previousMode = mode;
      return;
    }
    this.horn.hear(frame.place, cockpit, time);
    if (frame.horn && !this.hidden) this.horn.press(this.carId, time);
    else this.horn.release(time);

    const dx = car.pos[0] - camera.pos[0];
    const dy = car.pos[1] - camera.pos[1];
    const dz = car.pos[2] - camera.pos[2];
    const distance = Math.hypot(dx, dy, dz);
    this.carDistance = distance;
    this.carPanValue = cockpit ? 0 : this.panAt(car.pos, camera, distance);
    const trackside = mode === 'replay' || mode === 'far';
    const relativeSpeed = ((car.vel[0] - camera.vel[0]) * dx + (car.vel[1] - camera.vel[1]) * dy +
      (car.vel[2] - camera.vel[2]) * dz) / Math.max(1, distance);
    const doppler = trackside ? clamp(343 / (343 + relativeSpeed), 0.76, 1.29) : 1;
    const near = trackside ? 1 / (1 + (distance / 10) ** 1.33) : 1;
    const speed = Math.abs(car.speed);
    const open = clamp(car.throttle);
    this.engineInput.rpm = clamp(car.rpm, 650, this.revLimit * 1.055);
    this.engineInput.throttle = car.shifting ? open * 0.13 : open;
    this.engineInput.boost = this.acoustics.free ? 0 : clamp(car.boost);
    this.engineInput.gearHz = (car.shifting ? 0.31 : 1) * speed * (meshRatio[car.gear + 1] ?? 0);
    this.engineInput.limiter = car.limiter || car.rpm >= this.revLimit ? 1 : 0;
    this.engineInput.doppler = doppler;
    this.engine?.update(this.engineInput, time);
    const acoustics = this.acoustics;
    this.automate(this.tail.gain, near * acoustics.tail * (cockpit ? acoustics.cabinTail : mode === 'bonnet' ? 0.75 : 0.9), time);
    this.automate(this.body.gain, near * acoustics.body * (cockpit ? 0.72 : mode === 'bonnet' ? 0.45 : 0.31), time);
    this.automate(this.exhaustFilter.frequency,
      cockpit ? acoustics.cabinHz : Math.max(600, acoustics.outsideHz / (1 + distance * 0.036)), time, 0.045, 24);
    this.automate(this.gearFilter.frequency,
      cockpit ? 4900 : Math.max(600, 6400 / (1 + distance * 0.067)), time, 0.045, 24);
    this.automate(this.carPan.pan, this.carPanValue * (trackside ? 0.93 : 0.31), time);
    const wetSpeed = clamp(speed / 35, 0, 1.5);
    const speedWeight = Math.sqrt(clamp(speed / 40)) * clamp(speed / 3);
    let loose = 0;
    this.wheelBed.fill(0);
    for (let i = 0; i < car.wheels.length; i++) {
      const wheel = car.wheels[i];
      if (!wheel.contact || wheel.load <= 40) continue;
      const bed = surfaceBed[wheel.surface];
      const slip = clamp((Math.abs(wheel.slipLat) + Math.abs(wheel.slipLong) * 0.63) / 10);
      const weight = clamp(wheel.load / 3100, 0.15, 1.36) * 0.25;
      const rolling = speedWeight + slip * 0.65;
      this.wheelBed[bed] += weight * rolling;
      if (bed === 0 || bed === 1) loose += weight * (wheel.surface === Surface.LooseGravel ? 1 : 0.66) * (0.6 + slip);
      if (bed !== 3) this.wheelBed[3] += wetSpeed * weight * wheel.wet * 0.55;
      if (bed === 2 || bed === 3 || bed === 4) {
        const brakeChirp = car.brake * car.brake * clamp(speed / 24) * (bed === 4 ? 0.12 : 0.24);
        this.wheelBed[6] += weight * (slip * slip + brakeChirp) * speedWeight;
      }
    }
    const groundNear = trackside ? near : 1;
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
        speedWeight * (cockpit ? 0.1 : 0.33)) * (trackside ? 0.7 : 1), time, 0.13);
      this.automate(wind.rate, 0.79 + speedWeight * 0.36, time, 0.13);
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
      if (bed) this.automate(bed.level, place === frame.place ? (cockpit ? 0.1 : 0.24) : 0, time, 0.16);
    }
    if (this.previousMode === 'menu' && speed < 2 && car.rpm < 1500) this.cueFlags |= 1;
    const justLifted = open < 0.29 && this.previousThrottle > 0.61 && time >= this.nextFlutter;
    const charged = this.previousBoost > 0.43;
    if (justLifted && (charged || acoustics.free) && (acoustics.plain || !car.shifting)) {
      this.nextFlutter = time + 0.32;
      this.cueFlags |= 2;
    }
    if (car.handbrake > 0.48 && this.previousBrakeLever < 0.35) this.cueFlags |= 4;
    this.previousMode = mode;
    this.previousThrottle = open;
    this.previousBoost = car.boost;
    this.previousBrakeLever = car.handbrake;
    if (this.cueFlags) queueMicrotask(this.flushCues);
  }

  drainCues(): void {
    if (this.cueFlags & 1) this.effect('starter', 0.36, 1, this.carPanValue);

    if ((this.cueFlags & 2) && this.deckReady) {
      const time = this.now(), { valve, sigh, pops } = this.acoustics;
      if (valve) this.effect('flutter', valve[0], valve[1], this.carPanValue);
      if (sigh) this.play(this.release, this.gearFilter, time, 1.85);
      if (pops) {
        for (const [amount, rate, later] of pops) this.exhaustPop(amount, rate, time + later);
        this.nextExhaustCue = time + pops[pops.length - 1][2] + 0.05;
      }
    }
    if (this.cueFlags & 4) this.effect('ratchet', 0.51, 1, 0);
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

  private exhaustPop(amount: number, rate: number, when: number): void {
    this.play(this.library.effects.backfire, this.exhaustFilter, when, amount, rate);
  }

  event(event: SimEvent): void {
    if (this.paused || this.hidden) return;
    this.randomState = Math.imul(this.randomState, 1664525) + 1013904223 | 0;
    const pitch = 0.9 + (this.randomState >>> 0) / 4294967296 * 0.21;
    const camera = this.camera;
    let pan = this.carPanValue;
    let dist = this.carDistance;
    if ('pos' in event && camera) {
      dist = Math.hypot(event.pos[0] - camera.pos[0], event.pos[1] - camera.pos[1], event.pos[2] - camera.pos[2]);
      pan = this.panAt(event.pos, camera, dist);
    }
    const near = camera?.mode === 'replay' || camera?.mode === 'far' ? 1 / (1 + (dist / 11) ** 1.35) : 1;
    switch (event.type) {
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
        const up = event.to > event.from;
        const time = this.now();
        const { lever = 1, crack } = this.acoustics;
        this.effect('shift', near * 0.44, pitch * lever * (up ? 1 : 0.92), pan);
        if (up && crack) {
          this.exhaustPop(crack[0], pitch * crack[1], time);
          this.nextExhaustCue = time + 0.13;
        }
        break;
      }
      case 'backfire': {
        const time = this.now();
        if (time < this.nextExhaustCue) break;
        const { bang, plain } = this.acoustics;
        if (bang && plain) this.effect('backfire', near * bang[0], pitch * bang[1], pan);
        else if (bang) this.exhaustPop(bang[0], pitch * bang[1], time);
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
    this.voiceGroups.clear();
    this.voiceUntil = time;
    this.duck.gain.cancelScheduledValues(time);
    level(this.duck.gain, 1, time, 0.12);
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

  private voicePiece(key: string, target: AudioNode, time: number, seconds?: number): AudioBufferSourceNode | undefined {
    const [piece] = this.library.voice.plan([key]);
    return piece && this.playVoice(piece, target, time, seconds);
  }

  speak(clips: string[], urgent = false): void {
    if (!clips.length || this.hidden || this.paused || this.voiceLevel === 0) return;
    const time = this.now();
    if (urgent) this.cancelVoice(time);
    const pieces = this.library.voice.plan(clips);
    if (!pieces.length) return;
    const group = gain(this.ctx, this.buses.voice, 1);
    const start = Math.max(time + (urgent ? 0.045 : 0.018), this.voiceUntil);
    // the switch clicks once before and once after a whole message, never between its pieces
    this.voicePiece('switchon', group, start);
    let next = start + 0.02;
    for (let i = 0; i < pieces.length; i++) {
      if (i) next += /^\d/.test(pieces[i].key) ? 0.04 : 0.02;
      this.playVoice(pieces[i], group, next);
      next += pieces[i].seconds;
    }
    const off = this.voicePiece('switchoff', group, next + 0.01);
    this.voicePiece('line', group, start + 0.01, next + 0.02 - start);
    this.voiceGroups.add(group);
    const done = () => {
      group.disconnect();
      this.voiceGroups.delete(group);
    };
    if (off) off.onended = done;
    else setTimeout(done, (next - time + 0.5) * 1000);
    next += 0.06;
    this.voiceUntil = next;
    this.duck.gain.cancelScheduledValues(time);
    level(this.duck.gain, 0.63, time, 0.024);
    level(this.duck.gain, 1, next, 0.071);
  }

  ui(sound: UiSound): void {
    this.play(this.library.effects[sound], this.interfaceBus, this.now(), 0.46);
  }

  /** the horn once, close by, outside any landscape: for the garage */
  honk(): void {
    const time = this.now();
    if (this.hidden || time < this.nextHonk) return;
    this.nextHonk = time + 0.3;
    this.horn.press(this.carId, time, this.interfaceBus);
    this.horn.release(time + 0.3);
  }

  music(track: 'menu' | 'results' | 'none'): void {
    if (track === this.musicTrack) return;
    this.musicTrack = track;
    const id = ++this.musicRequest;
    const time = this.now();
    if (this.score) {
      level(this.score.gain.gain, 0, time, 0.15);
      this.score.source.stop(time + 0.85);
      this.score = undefined;
    }
    if (track === 'none') return;
    void this.library.decode(this.ctx, track).then(buffer => {
      if (id !== this.musicRequest) return;
      this.startScore(track, buffer);
    }).catch(() => { if (id === this.musicRequest) this.musicTrack = 'none'; });
  }

  private startScore(track: 'menu' | 'results', buffer: AudioBuffer): void {
    const now = this.now();
    const source = this.ctx.createBufferSource();
    const output = gain(this.ctx, this.buses.music);
    source.buffer = buffer;
    source.loop = track === 'menu';
    source.connect(output);
    const score = { source, gain: output };
    source.onended = () => {
      source.disconnect();
      output.disconnect();
      if (this.score === score) this.score = undefined;
    };
    source.start(now);
    level(output.gain, 0.9, now, 0.14);
    this.score = score;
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
