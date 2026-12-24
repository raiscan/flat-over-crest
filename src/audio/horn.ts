import type { CarId, HornKind, PlaceId } from '../contracts';
import { everywhere } from '../shared/places';

/**
 * The horns. A real horn is a small, very loud, buzzing thing: a steel plate or an air trumpet whose overtones are loudest where its
 * flare rings, two to three kilohertz up. That is what is built here, one oscillator with the right overtones per trumpet, no recording.
 */
interface HornSpec {
  /** played once when the button goes down, one trumpet after the other: seconds, Hz, length */
  tune: [at: number, hz: number, length: number][];
  /** what sounds for as long as the button is held */
  chord: number[];
  /** Hz where the flare rings, and how strongly */
  flare: number; ring: number;
  /** how fast the overtones fall: 1 = like a saw, higher = rounder */
  soft: number;
  /** seconds until it speaks; how far below its note it starts */
  attack: number; scoop: number;
  /** the shortest it can be, seconds */
  least: number;
  level: number;
  /** animals and other jokes: how the note moves while it lasts (0..1 of its length, times its Hz), and the mouth it comes out of, which opens and shuts */
  bend?: [at: number, factor: number][]; mouth?: { hz: [at: number, hz: number][]; q: number };
  /** while the button is held the tune comes again after so many seconds */
  again?: number;
}

export const HORNS: Record<CarId, HornSpec> = {
  /** two bright little discs behind the grille: a friendly beep */
  vesper: { tune: [], chord: [421, 508], flare: 2600, ring: 3.4, soft: 1.15, attack: 0.006, scoop: 0.985, least: 0.13, level: 0.115 },
  /** the deep pair of snail horns from something larger */
  tarn: { tune: [], chord: [311, 392.5], flare: 1750, ring: 3, soft: 1.12, attack: 0.012, scoop: 0.97, least: 0.16, level: 0.118 },
  /** four long trumpets tuned to a full chord, like a liner leaving port */
  trophee: { tune: [], chord: [155.8, 233.4, 311.4, 392.6, 466], flare: 1150, ring: 2.4, soft: 1.25, attack: 0.03, scoop: 0.965, least: 0.35, level: 0.078 },
  /** a compressor and a row of small trumpets: they climb up and then all sound together */
  dorata: { tune: [[0, 523.6, 0.1], [0.115, 659.6, 0.1], [0.23, 784.4, 0.1], [0.345, 659.6, 0.1]], chord: [523.6, 659.6, 784.4, 1047],
    flare: 2300, ring: 2.8, soft: 1.2, attack: 0.011, scoop: 0.94, least: 0.42, level: 0.076 },
  /** two short air trumpets, high and cheeky: me-meep */
  lama: { tune: [[0, 622.3, 0.075], [0.1, 830.6, 0.12]], chord: [622.3, 830.6], flare: 2900, ring: 3, soft: 1.18, attack: 0.007, scoop: 0.96, least: 0.24, level: 0.112 },
  /** the plain town horn of a family car, a cheerful third */
  dado: { tune: [], chord: [466.2, 587.3], flare: 2450, ring: 3.1, soft: 1.1, attack: 0.007, scoop: 0.98, least: 0.14, level: 0.114 },
  /** it bleats: one trumpet that stutters like a billy goat */
  bock: { tune: [[0, 349.2, 0.07], [0.085, 338, 0.06], [0.16, 345, 0.06], [0.235, 330, 0.06], [0.31, 336, 0.06], [0.385, 318, 0.07]], chord: [329.6, 349.2], flare: 1500, ring: 4.2, soft: 1.02, attack: 0.009, scoop: 0.93, least: 0.5, level: 0.112 },
  /** two soft notes far apart, a fourth: polite and clear */
  fubuki: { tune: [], chord: [415.3, 554.4], flare: 2200, ring: 2.6, soft: 1.28, attack: 0.014, scoop: 0.985, least: 0.16, level: 0.117 },
  /** a growling cluster low down, not friendly at all */
  oni: { tune: [], chord: [196, 277.2, 293.7], flare: 1350, ring: 3.6, soft: 1.05, attack: 0.016, scoop: 0.95, least: 0.22, level: 0.095 },
  /** a small electric one: three clean notes at once, like a lift arriving */
  baram: { tune: [], chord: [493.9, 622.3, 740], flare: 2700, ring: 2, soft: 1.45, attack: 0.004, scoop: 1, least: 0.12, level: 0.094 },
};

/** from the shop: they fit every car */
const TOYS: Record<Exclude<HornKind, 'own'> | 'fanfare', HornSpec> = {
  /** quack, quack, quack */
  duck: { tune: [[0, 268, 0.15], [0.21, 262, 0.14], [0.41, 250, 0.19]], chord: [], flare: 1500, ring: 5, soft: 0.5, attack: 0.007, scoop: 1, least: 0.05, level: 0.21,
    bend: [[0, 1.05], [0.18, 1.22], [1, 0.78]], mouth: { hz: [[0, 750], [0.3, 1650], [1, 900]], q: 2.4 }, again: 0.86 },
  /** moo */
  cow: { tune: [[0, 122, 1.55]], chord: [], flare: 520, ring: 3, soft: 0.85, attack: 0.09, scoop: 1, least: 0.05, level: 0.22,
    bend: [[0, 0.82], [0.22, 1.1], [0.6, 1.16], [1, 0.74]], mouth: { hz: [[0, 260], [0.28, 720], [0.7, 640], [1, 300]], q: 1.7 }, again: 2.2 },
  /** five long trumpets on the roof of a locomotive */
  train: { tune: [], chord: [311.1, 370, 415.3, 493.9, 622.3], flare: 1250, ring: 2.9, soft: 1.06, attack: 0.045, scoop: 0.93, least: 0.95, level: 0.082 },
  /** the season's song, for seven little trumpets */
  bells: { tune: [[0, 659.3, 0.17], [0.2, 659.3, 0.17], [0.4, 659.3, 0.34], [0.8, 659.3, 0.17], [1, 659.3, 0.17], [1.2, 659.3, 0.34], [1.6, 659.3, 0.17], [1.8, 784, 0.17], [2, 523.3, 0.26], [2.3, 587.3, 0.08], [2.4, 659.3, 0.5]],
    chord: [], flare: 2500, ring: 2.6, soft: 1.2, attack: 0.009, scoop: 0.96, least: 0.05, level: 0.13, again: 3.3 },
  /** somebody has put a cushion under the co-driver */
  whoopee: { tune: [[0, 82, 0.78], [0.86, 118, 0.12]], chord: [], flare: 420, ring: 2.2, soft: 0.62, attack: 0.012, scoop: 1, least: 0.05, level: 0.23,
    bend: [[0, 1.5], [0.07, 0.98], [0.15, 1.16], [0.24, 0.92], [0.31, 1.1], [0.42, 0.86], [0.5, 1.02], [0.61, 0.78], [0.7, 0.95], [0.8, 0.66], [0.9, 0.82], [1, 0.5]], mouth: { hz: [[0, 900], [0.2, 480], [0.6, 700], [1, 330]], q: 0.9 }, again: 1.5 },
  /** a prize is unwrapped */
  fanfare: { tune: [[0, 523.3, 0.11], [0.13, 523.3, 0.09], [0.24, 523.3, 0.09], [0.35, 784, 0.3], [0.68, 659.3, 0.13]], chord: [523.3, 659.3, 784, 1046.5], flare: 2100, ring: 2.4, soft: 1.22, attack: 0.012, scoop: 0.97, least: 0.95, level: 0.085 },
};
type HornId = CarId | keyof typeof TOYS;
const specOf = (id: HornId): HornSpec => (id in TOYS ? TOYS[id as keyof typeof TOYS] : HORNS[id as CarId]);

/** what the hills send back: seconds, strength, and how dull it has become on the way */
const ECHO = everywhere<[delay: number, strength: number, tone: number]>({
  glen: [0.46, 0.13, 1300], jarvi: [0.31, 0.12, 950], fjell: [0.66, 0.22, 1700], col: [0.53, 0.27, 2100], terra: [0.74, 0.08, 1200],
}, f => f.echo);

/** strength of each overtone of a note; [0] is unused */
export function overtones(spec: HornSpec, hz: number): Float32Array {
  const count = Math.max(4, Math.min(48, Math.floor(11500 / hz)));
  const out = new Float32Array(count + 1);
  let sum = 0;
  for (let n = 1; n <= count; n++) {
    const octaves = Math.log2(n * hz / spec.flare);
    const top = n * hz > 7000 ? (7000 / (n * hz)) ** 2 : 1;
    out[n] = n ** -spec.soft * (1 + spec.ring * Math.exp(-octaves * octaves * 2.6) * n ** 0.55) * top;
    sum += out[n] * out[n];
  }
  const scale = 1 / Math.sqrt(sum);
  for (let n = 1; n <= count; n++) out[n] *= scale;
  return out;
}

interface Voice { gain: GainNode; sources: OscillatorNode[]; /** when each round of the tune is over: the button may be let go at any of these */ free: number[] }

export class Horn {
  private readonly waves = new Map<string, PeriodicWave>();
  private readonly tone: BiquadFilterNode;
  private readonly near: GainNode;
  private readonly echo: { delay: DelayNode; tone: BiquadFilterNode; gain: GainNode }[] = [];
  private voice?: Voice; /** the one let go last: it may still be sounding */ private last?: Voice;
  /** a song is still being played, though the button is up */ private busy = 0;
  private place?: PlaceId;
  private inside?: boolean;

  constructor(private readonly ctx: BaseAudioContext, target: AudioNode) {
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.Q.value = 0.4;
    this.tone.frequency.value = 9000;
    this.near = ctx.createGain();
    this.tone.connect(this.near).connect(target);
    for (const side of [-0.7, 0.75]) {
      const delay = ctx.createDelay(1.6), tone = ctx.createBiquadFilter(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
      tone.type = 'lowpass';
      gain.gain.value = 0;
      pan.pan.value = side;
      delay.connect(tone).connect(gain).connect(pan).connect(target);
      this.echo.push({ delay, tone, gain });
    }
    // The second hillside hears the first one as well, so the sound rolls away instead of stopping.
    this.echo[0].tone.connect(this.echo[1].delay);
  }

  private wave(car: HornId, hz: number): PeriodicWave {
    const key = `${car}:${hz}`;
    let wave = this.waves.get(key);
    if (!wave) {
      const strength = overtones(specOf(car), hz), n = strength.length;
      const real = new Float32Array(n), imag = new Float32Array(n);
      // Phases that chase each other keep the wave from piling up into one tall spike.
      for (let i = 1; i < n; i++) {
        const phase = -Math.PI * i * (i - 1) / n;
        real[i] = strength[i] * Math.sin(phase); imag[i] = strength[i] * Math.cos(phase);
      }
      wave = this.ctx.createPeriodicWave(real, imag, { disableNormalization: true });
      this.waves.set(key, wave);
    }
    return wave;
  }

  private sound(car: HornId, hz: number, at: number, target: AudioNode, length = 1): OscillatorNode {
    const spec = specOf(car), source = this.ctx.createOscillator();
    source.setPeriodicWave(this.wave(car, hz));
    if (spec.bend) spec.bend.forEach(([t, k], i) => { if (i) source.frequency.linearRampToValueAtTime(hz * k, at + t * length); else source.frequency.setValueAtTime(hz * k, at); });
    else { source.frequency.setValueAtTime(hz * spec.scoop, at); source.frequency.setTargetAtTime(hz, at, 0.012 + spec.attack); }
    if (spec.mouth) {
      const mouth = this.ctx.createBiquadFilter(); mouth.type = 'bandpass'; mouth.Q.value = spec.mouth.q; mouth.connect(target); target = mouth;
      spec.mouth.hz.forEach(([t, f], i) => { if (i) mouth.frequency.linearRampToValueAtTime(f, at + t * length); else mouth.frequency.setValueAtTime(f, at); });
    }
    source.connect(target);
    source.start(at);
    return source;
  }

  /** `to`: straight to this output instead of out into the landscape (the garage) */
  press(id: HornId, time: number, to?: AudioNode): void {
    if (this.voice || time < this.busy) return;
    const spec = specOf(id), gain = this.ctx.createGain(), voice: Voice = { gain, sources: [], free: [] };
    gain.gain.value = spec.level;
    if (to) gain.connect(to);
    else { gain.connect(this.tone); gain.connect(this.echo[0].delay); }
    let begin = time;
    for (let round = 0; round < (spec.again ? 8 : 1); round++) {
      for (const [at, hz, length] of spec.tune) {
        const start = time + round * (spec.again ?? 0) + at, g = this.ctx.createGain(), source = this.sound(id, hz, start, g, length);
        g.gain.setValueAtTime(0, start);
        g.gain.setTargetAtTime(1.5, start, spec.attack);
        g.gain.setTargetAtTime(0, start + length * 0.86, 0.012);
        g.connect(gain); source.stop(start + length + 0.09); voice.sources.push(source);
        begin = start + length + 0.015;
      }
      voice.free.push(begin + spec.least);
    }
    if (spec.chord.length) {
      const held = this.ctx.createGain();
      held.gain.setValueAtTime(0, begin);
      held.gain.setTargetAtTime(1, begin, spec.attack);
      held.connect(gain);
      for (const hz of spec.chord) voice.sources.push(this.sound(id, hz, begin, held));
    }
    this.voice = voice;
  }

  /** whatever still sounds stops: somebody wants to hear the next one */
  hush(time: number): void {
    this.busy = 0; const { voice } = this; this.voice = undefined;
    for (const v of [voice, this.last]) if (v) { v.gain.gain.cancelScheduledValues(time); v.gain.gain.setTargetAtTime(0, time, 0.008); for (const s of v.sources) s.stop(time + 0.06); }
    this.last = undefined;
  }

  release(time: number): void {
    const { voice } = this;
    if (!voice) return;
    this.voice = undefined; this.last = voice;
    // a tune is played to its end, a chord stops as soon as it may
    const end = voice.free.length > 1 ? voice.free.find(t => t >= time - 0.02) ?? time : Math.max(time, voice.free[0]);
    voice.gain.gain.setTargetAtTime(0, end, 0.022);
    if (voice.free.length > 1) this.busy = end;
    voice.sources.at(-1)!.onended = () => voice.gain.disconnect();
    for (const source of voice.sources) source.stop(end + 0.25);
  }

  /** where it is heard: the cabin swallows the top, every place has its own hills */
  hear(place: PlaceId, inside: boolean, time: number): void {
    if (inside !== this.inside) {
      this.inside = inside;
      this.tone.frequency.setTargetAtTime(inside ? 1900 : 9000, time, 0.03);
      this.near.gain.setTargetAtTime(inside ? 0.72 : 1, time, 0.03);
    }
    if (place === this.place) return;
    this.place = place;
    const [delay, strength, tone] = ECHO[place];
    this.echo.forEach((e, i) => {
      e.delay.delayTime.setValueAtTime(delay * (i ? 0.62 : 1), time);
      e.tone.frequency.setTargetAtTime(tone * (i ? 0.75 : 1), time, 0.02);
      e.gain.gain.setTargetAtTime(strength * (i ? 0.8 : 1), time, 0.02);
    });
  }
}
