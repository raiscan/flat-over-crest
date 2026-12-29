/**
 * The other player's car as we hear it: engine, tyres, horn and knocks, each from where the car is. It gets quieter and duller with
 * distance, higher as it comes and lower as it goes, and duller still when we sit in our own car with the windows shut.
 */
import { CAR_SPEC, Hit, limitOf } from '../contracts';
import type { AudioFrame, CarId, RivalFrame, SimEvent, Vec3 } from '../contracts';
import { createEngine, voiceOf, type Engine } from './engine';
import { Horn } from './horn';
import { special } from '../shared/shed';
import { bodyFor } from '../gfx/monsters/rack.ts';
import { ShedSound } from './tricks';
import { roadBeds, type AudioLibrary } from './library';
import type { CarSound } from './mixer';
import { clamp, engineInput, filter, gain, panAt, readEngine, steer, tyreNoise, type Loop } from './nodes';

/** at this distance and beyond nothing is heard of it, m */
const FAR = 420;

const distanceTo = (event: SimEvent, p: Vec3) => 'pos' in event ? Math.hypot(event.pos[0] - p[0], event.pos[1] - p[1], event.pos[2] - p[2]) : Infinity;

export class OtherCar {
  private readonly pan: StereoPannerNode;
  private readonly side: StereoPannerNode;
  private readonly tail: GainNode;
  private readonly body: GainNode;
  private readonly road: GainNode;
  private readonly knocks: GainNode;
  private readonly outside: BiquadFilterNode;
  private readonly dull: BiquadFilterNode;
  private readonly horn: Horn;
  private shed?: ShedSound;
  private readonly beds: Loop[];
  private readonly bed = new Float32Array(roadBeds.length);
  private readonly input = engineInput();
  private engine?: Engine;
  private car?: ReturnType<typeof voiceOf>;
  private nextScrape = 0;
  private heard = 0;
  private fire = 0;

  /** `engines` is the way out for the engine, `effects` for all else; `loop` and `cue` play from the library */
  constructor(
    private readonly ctx: BaseAudioContext, private readonly library: AudioLibrary, engines: AudioNode, effects: AudioNode,
    private readonly sounds: Record<CarId, CarSound>,
    loop: (buffer: AudioBuffer, target: AudioNode) => Loop,
    private readonly cue: (name: string, target: AudioNode, amount: number, rate: number) => void,
    /** A fish that's fallen on the road no longer follows the car's pan. */ private readonly hills?: Horn,
  ) {
    this.pan = ctx.createStereoPanner();
    this.outside = filter(ctx, this.pan, 'lowpass', 9000);
    this.pan.connect(engines);
    this.tail = gain(ctx, this.outside);
    this.body = gain(ctx, this.outside);
    // The engine and the rest have a volume of their own in the options, so they go out by different doors.
    this.side = ctx.createStereoPanner();
    this.dull = filter(ctx, this.side, 'lowpass', 9000);
    this.side.connect(effects);
    this.road = gain(ctx, this.dull);
    this.knocks = gain(ctx, this.dull);
    this.horn = new Horn(ctx, this.knocks);
    this.beds = roadBeds.map(name => loop(library.get(name)!, this.road));
    void createEngine(ctx, this.tail, this.body).then(engine => {
      this.engine = engine; engine.onBang = strength => { this.fire = Math.max(this.fire, strength); };
      if (this.car) engine.setCar(this.car, ctx.currentTime);
    }).catch(error => console.warn('The other engine stays silent', error));
  }

  /** how hard it has banged in its exhaust since the last call */
  bang(): number { const { fire } = this; this.fire = 0; return this.shed?.shell?.engine === 'hum' ? 0 : fire; }

  hush(time: number): void {
    this.shed?.hush(time); this.horn.release(time);
    for (const out of [this.tail, this.body, this.road, this.knocks]) steer(out.gain, 0, time);
    // once it has died away the engine need not run at all
    if (this.input.rpm && time - this.heard > 0.6) { this.input.rpm = 0; this.engine?.update(this.input, time); }
  }

  update(other: RivalFrame, frame: AudioFrame, time: number, real = false): void {
    this.heard = time;
    const { car, id } = other, { camera } = frame;
    const shell = bodyFor(id, other.livery.body), hum = shell?.engine === 'hum', voice = hum ? 'piggyback' : voiceOf(id, other.engine);
    if (voice !== this.car || shell !== this.shed?.shell || id === 'piggyback' && this.shed?.mate !== (other.mate ?? 'rory')) {
      this.shed?.retire(time);
      const machine = id === 'moonster' ? 'stilts' : id;
      this.shed = special(machine) ? new ShedSound(machine, this.ctx, this.horn, this.library, this.hills, other.mate, shell) : undefined;
    }
    if (voice !== this.car) { this.car = voice; this.engine?.setCar(voice, time); }
    const sound = this.sounds[id], cockpit = camera.mode === 'cockpit', trackside = camera.mode === 'replay' || camera.mode === 'far';
    const dx = car.pos[0] - camera.pos[0], dy = car.pos[1] - camera.pos[1], dz = car.pos[2] - camera.pos[2], distance = Math.hypot(dx, dy, dz);
    // A camera on a boom swings about behind our car; the ear rides with the car, or the note would waver in every bend.
    const ear = trackside ? camera.vel : frame.car.vel;
    const apart = ((car.vel[0] - ear[0]) * dx + (car.vel[1] - ear[1]) * dy + (car.vel[2] - ear[2]) * dz) / Math.max(1, distance);
    const doppler = other.jumped ? 1 : clamp(343 / (343 + apart), 0.76, 1.29);
    const near = clamp((FAR - distance) / 120) / (1 + (distance / 13) ** 1.33);
    const { huge } = other, roar = huge ? Math.min(1, near * 1.8) : near;
    this.input.note = other.engine?.note ?? 0;
    readEngine(car, other.engine?.limit ?? limitOf(id, real), other.engine ? false : !!sound.free, doppler, this.input, hum || CAR_SPEC[id].electric);
    this.engine?.update(this.input, time);
    steer(this.tail.gain, roar * sound.tail * (cockpit ? 0.45 : 0.68), time);
    steer(this.body.gain, roar * sound.body * (cockpit ? 0.1 : 0.24), time);
    steer(this.road.gain, roar * (cockpit ? 0.4 : 0.8), time);
    steer(this.knocks.gain, huge ? Math.min(0.9, near * huge) : near, time);
    const hz = Math.max(500, (cockpit ? 1900 : sound.outsideHz) / (1 + distance * 0.03));
    steer(this.outside.frequency, hz, time, 0.045, 24); steer(this.dull.frequency, hz, time, 0.045, 24);
    const pan = panAt(car.pos, camera, distance) * 0.9;
    steer(this.pan.pan, pan, time); steer(this.side.pan, pan, time);
    const speed = Math.abs(car.speed);
    tyreNoise(car, this.bed, id === 'fishtank' || id === 'soletrader');
    for (let i = 0; i < this.beds.length; i++) {
      steer(this.beds[i].rate, clamp(0.7 + speed / 72 + this.bed[i] * 0.15, 0.64, 1.65) * doppler, time);
      steer(this.beds[i].level, this.bed[i] * 0.45, time);
    }
    this.horn.hear(frame.place, cockpit, time);
    // The whole car already goes through `knocks`, including its distance, pan and the glass of our cabin.
    if (this.shed) this.shed.update(car, frame, time, doppler, 1, 0, other.horn, other.hornKind);
    else if (other.horn) this.horn.press(other.hornKind === 'own' ? id : other.hornKind, time); else this.horn.release(time);
    for (const event of other.events) this.event(event, distanceTo(event, frame.car.pos), time);
  }

  private event(event: SimEvent, ours: number, time: number): void {
    this.shed?.event(event, time);
    const play = (name: string, amount: number, rate = 1) => this.cue(name, this.knocks, amount, rate);
    switch (event.type) {
      case 'impact': {
        if (event.kind === Hit.Barrier && ours < 4.5) break; // it bumped into us: we have heard that already
        const name = event.kind === Hit.Barrier || event.kind === -1 ? 'barrier' : event.kind === Hit.Bush || event.kind === Hit.SnowBank ? 'bush' : event.kind === Hit.Bale ? 'straw' : event.kind === Hit.Fence ? 'fence' : event.kind === Hit.Pole ? 'pole' : event.kind === Hit.Block ? 'board' : 'tree';
        play(name, clamp(event.speed / 13, 0.09, 1)); break;
      }
      case 'land': play('land', clamp(event.speed / 9, 0.12, 0.9)); break;
      case 'splash': play('splash', clamp(event.size, 0.14, 1)); break;
      case 'scrape': if (time >= this.nextScrape) { this.nextScrape = time + 0.21; play('scrape', clamp(event.speed / 20, 0.07, 0.5)); } break;
    }
  }
}
