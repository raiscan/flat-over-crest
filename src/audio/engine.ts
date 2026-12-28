import { ALL_CARS, CAR_SPEC } from '../contracts';
import type { CarId, OwnEngine } from '../contracts';
import { engineVoices, makeEngineModel, type EngineId } from './engine-model';
import { makeMotorModel } from './motor-model';

/** The two vans and the taxi have a different motor in the career. The estate always burns diesel. */
export const voiceOf = (id: CarId, own?: OwnEngine | null): EngineId => own?.diesel && id !== 'passe' ? 'diesel' : id;

interface EngineInput {
  rpm: number;
  throttle: number;
  boost: number;
  gearHz: number;
  limiter: number;
  doppler: number;
  /** 1 while a higher gear goes in, -1 for a lower one */
  shift: number;
  note?: number;
}

export interface Engine {
  setCar(car: EngineId, time: number): void;
  /** called when fuel goes off in the exhaust with the foot off, with how hard */
  onBang?: (strength: number) => void;
  ready(): Promise<void>;
  update(input: EngineInput, time: number): void;
}

/** The cars for the circuits have no recordings of their own: each takes those of its nearest relative, a fifth of a megabyte saved every time. Only browsers that cannot compute an engine ever hear them */
const RECORDED: Partial<Record<CarId, CarId>> = { piggyback: 'twostep', pietrisco: 'dorata', highc: 'citizen', bousculade: 'dado', sbuffo: 'bogey', givre: 'bogey', rattlebag: 'lama', cattlegrid: 'pip', shortcrust: 'oni', tentpeg: 'errand', luggage: 'bock', boxroom: 'vesper', treeline: 'fubuki', blur: 'vesper', passe: 'errand', curvy: 'citizen', chaperone: 'bogey', biscuit: 'pip', flatpack: 'vesper', cricket: 'citizen', turnip: 'oni', ladybird: 'fubuki', cabbage: 'errand', moonster: 'bull', daft: 'bull', halfstep: 'twostep', brolly: 'pip', knucklebone: 'pip', hedgefund: 'citizen', soprabito: 'gale', foldaway: 'vesper', dressrehearsal: 'twostep', snowbun: 'bogey', quickmarch: 'twostep', feedbag: 'pip', runnerbean: 'pip', royal: 'pip', potato: 'pip', fishtank: 'bull', puddle: 'citizen', margherita: 'citizen', billycan: 'pip', conker: 'citizen', mousetrap: 'citizen', sidekick: 'pip' };
export const recorded = (car: CarId): CarId => RECORDED[car] ?? CAR_SPEC[car].like ?? car;

export function fallbackRpms(id: CarId): number[] {
  const car = recorded(id);
  const limit = CAR_SPEC[car].limit, { cam } = engineVoices[car];
  if (CAR_SPEC[car].electric) return motorTurns.map(turns => turns * 60 / fallbackDuration);
  // where the camshaft changes, one recording just below and one just above: the step stays a step
  if (cam) return [920, 1600, 2700, 4200, cam[1] + 40, cam[0] + 60, limit * 0.85, limit * 1.035];
  return [920, 1510, 2250, 3080, limit * 0.53, limit * 0.69, limit * 0.85, limit * 1.035];
}

export const fallbackStride = 1.08;
// 27 MP3 frames at the bank's 32 kHz sample rate.
export const fallbackDuration = 0.972;
export const fallbackLead = 0.048;
/** After the loops, idle and loaded, comes one more slot: what is heard when the foot comes off, without the engine. */
export const fallbackLift = 16;
/** and so many seconds into that slot, for a gearbox that says brap, the change to a higher gear */
export const fallbackBrap = 0.6;
/** Electric: the loops hold whole turns, or a pure note would trip at the seam; the first eight are for power -1, the next for 1, and the last slot is the hum. */
const motorTurns = [4, 10, 19, 31, 47, 68, 96, 130];
export const fallbackBank = (car: CarId) => `engine-${recorded(car)}`;

/** in the order in which the worklet has them */
const ENGINES: readonly EngineId[] = [...ALL_CARS, 'diesel'];
const parameters = ['rpm', 'throttle', 'boost', 'gearHz', 'limiter', 'doppler', 'shift', 'note'] as const;
const paramSteps = [1, 0.003, 0.003, 0.5, 0.5, 0.001, 0.5, 0.5];

function workletModule(): string {
  return `
const makeEngineModel = (${makeEngineModel.toString()});
const makeMotorModel = (${makeMotorModel.toString()});
const profiles = ${JSON.stringify(ENGINES.map(car => engineVoices[car]))};
class EngineProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return ${JSON.stringify([...parameters, 'car'].map(name => ({
      name, defaultValue: name === 'rpm' ? 1020 : name === 'doppler' ? 1 : 0, minValue: name === 'shift' || name === 'throttle' ? -1 : 0,
      automationRate: 'k-rate',
    })))};
  }
  constructor() {
    super();
    this.models = profiles.map(voice => voice.electric ? makeMotorModel(sampleRate, voice.electric) : makeEngineModel(sampleRate, voice));
    this.selected = 0;
    this.tail = 0;
    this.body = 0;
    this.previousTail = 0;
    this.previousBody = 0;
    this.fade = 0;
    this.fadeFrames = Math.round(sampleRate * 0.008);
  }
  process(_inputs, out, p) {
    if (p.rpm[0] < 1) return true; // switched off: silence, and no work
    const outside = out[0][0];
    const inside = out[1][0];
    const selected = p.car[0] | 0;
    if (selected !== this.selected) {
      this.selected = selected;
      this.previousTail = this.tail;
      this.previousBody = this.body;
      this.fade = this.fadeFrames;
    }
    const model = this.models[selected];
    model.render(outside, inside, p.rpm[0], p.throttle[0],
      p.boost[0], p.gearHz[0], p.limiter[0] > 0.5, p.doppler[0], p.shift[0], p.note[0]);
    if (model.bangs.strength) { this.port.postMessage(model.bangs.strength); model.bangs.strength = 0; }
    for (let i = 0; this.fade && i < outside.length; i++) {
      const mix = this.fade-- / this.fadeFrames;
      outside[i] += (this.previousTail - outside[i]) * mix;
      inside[i] += (this.previousBody - inside[i]) * mix;
    }
    this.tail = outside[outside.length - 1];
    this.body = inside[inside.length - 1];
    return true;
  }
}
registerProcessor('rally-engine', EngineProcessor);
`;
}

interface FallbackVoice {
  rpm: number;
  source: AudioBufferSourceNode;
  output: GainNode;
  weight: number;
  rate: number;
}

interface FallbackRack {
  car: CarId;
  bank: AudioBuffer;
  rpms: number[];
  voices: FallbackVoice[];
  output: GainNode;
  splitter: ChannelSplitterNode;
  tuning?: { note: number; rotor: OscillatorNode; volume: GainNode; pipe: BiquadFilterNode; lift?: AudioBuffer };
}

function sampledEngine(
  ctx: BaseAudioContext, exterior: AudioNode, mechanical: AudioNode,
  loadBank: (car: CarId) => Promise<AudioBuffer>,
): Engine {
  let rack: FallbackRack | undefined;
  let requested: CarId | undefined;
  let pending = Promise.resolve();
  let request = 0;

  function retire(old: FallbackRack, time: number) {
    old.tuning?.rotor.stop(time + 0.09);
    old.output.gain.setTargetAtTime(0, time, 0.016);
    for (const voice of old.voices) voice.source.stop(time + 0.09);
    old.voices.at(-1)!.source.onended = () => {
      old.splitter.disconnect();
      old.output.disconnect();
    };
  }

  // Keep one splitter per car so quiet fallback layers do not each need a splitter.
  function install(car: CarId, bank: AudioBuffer, time: number): FallbackRack {
    const rpms = fallbackRpms(car);
    const output = ctx.createGain();
    output.gain.value = 0;
    const splitter = ctx.createChannelSplitter(2);
    output.connect(splitter);
    splitter.connect(exterior, 0);
    splitter.connect(mechanical, 1);
    const voices = Array.from({ length: rpms.length * 2 + (CAR_SPEC[car].electric ? 1 : 0) }, (_, slot) => {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      const offset = slot * fallbackStride + fallbackLead;
      source.buffer = bank;
      source.loop = true;
      source.loopStart = offset;
      source.loopEnd = offset + fallbackDuration;
      gain.gain.value = 0;
      source.connect(gain).connect(output);
      source.start(time, offset);
      return { rpm: rpms[slot % rpms.length], source, output: gain, weight: 0, rate: 1 };
    });
    output.gain.setTargetAtTime(CAR_SPEC[car].electric ? 0.98 : 1.09, time, 0.018); // two recordings that overlap add up to a little less than the engine itself
    return { car, bank, rpms, voices, output, splitter };
  }

  /** An insecure origin cannot load a worklet. Keep the recorded engine and add the few sounds
   * that depend on what has been fitted. Make one short lift with the same code as the worklet. */
  function accessory(r: FallbackRack, input: EngineInput, time: number) {
    const note = input.note ?? 0, kind = note & 15;
    if (!note && !r.tuning) return;
    if (!r.tuning) {
      const rotor = ctx.createOscillator(), volume = ctx.createGain(), pipe = ctx.createBiquadFilter();
      volume.gain.value = 0;
      rotor.connect(volume).connect(r.output); rotor.start(time);
      pipe.type = 'highshelf'; pipe.frequency.value = 640;
      r.splitter.disconnect(exterior); r.splitter.connect(pipe,0).connect(exterior);
      r.tuning = { note:0, rotor, volume, pipe };
    }
    const a = r.tuning;
    if (a.note !== note) {
      a.note = note; a.lift = undefined;
      a.pipe.gain.setTargetAtTime(note & 64 ? 6 : note & 128 ? 2 : 0, time, .02);
      if (kind) {
        const rate = 16000, model = makeEngineModel(rate,engineVoices[r.car],true), rpm = r.rpms.at(-1)! * .8;
        const buf = ctx.createBuffer(2,rate,rate), out = buf.getChannelData(0), inside = buf.getChannelData(1);
        model.render(out.subarray(0,4800),inside.subarray(0,4800),rpm,1,.95,0,false,1,0,note);
        model.render(out,inside,rpm,0,0,0,false,1,0,note);
        a.lift = buf;
      }
    }
    const belt = kind === 6 ? 7 : kind === 7 ? 10 : kind === 8 ? 27 : 0;
    const hz = belt ? input.rpm * belt / 60 : 470 + input.boost * (kind === 2 ? 1350 : 2300);
    a.rotor.frequency.setTargetAtTime(hz, time, belt ? .012 : .075);
    a.volume.gain.setTargetAtTime(kind ? input.boost * (belt ? .045 : .025) : 0, time, .03);
  }

  // The foot comes off, or a higher gear goes in: the turbine and the bangs, from the last slot of the bank.
  let armed = false;
  let shifted = 0;
  let extra: { source: AudioBufferSourceNode; output: GainNode } | undefined;
  function letGo(time: number, ease: number) {
    extra?.output.gain.setTargetAtTime(0, time, ease);
    extra?.source.stop(time + ease * 6);
    extra = undefined;
  }
  function extras({ car, bank, output, tuning }: FallbackRack, { throttle, boost, shift, limiter }: EngineInput, time: number) {
    const lifted = armed && throttle < 0.3 && !shift && !limiter;
    const changed = shift > 0 && shift !== shifted;
    if (throttle > 0.6) armed = true;
    else if (lifted) armed = false;
    if (throttle > 0.45 && !shift && extra) letGo(time, 0.03);
    shifted = shift;
    const voice = engineVoices[car];
    const brap = changed && voice.brap ? fallbackBrap : 0;
    if (!lifted && !(changed && (voice.crack || brap || boost > 0.55)) || voice.turbos && boost < 0.3) return;
    letGo(time, 0.01);
    const source = ctx.createBufferSource();
    const level = ctx.createGain();
    const lift = lifted ? tuning?.lift : undefined;
    source.buffer = lift ?? bank;
    level.gain.value = voice.turbos ? Math.min(1, 0.25 + boost) : 1;
    source.connect(level).connect(output);
    source.onended = () => level.disconnect();
    if (lift) source.start(time); else source.start(time, fallbackLift * fallbackStride + fallbackLead + brap, fallbackDuration - brap);
    extra = { source, output: level };
    if (changed) letGo(time + (brap ? 0.17 : 0.09), 0.03);
    if (changed ? voice.crack && !voice.turbos : lift ? (tuning!.note & 32) || voice.pops : voice.pops || voice.antilag) engine.onBang?.(0.6);
  }

  const engine: Engine = {
    setCar(id0, time) {
      const car = id0 === 'diesel' ? 'errand' : id0; // there is no recording of it
      if (requested === car) return;
      requested = car;
      const id = ++request;
      armed = false;
      if (rack) {
        letGo(Math.max(time, ctx.currentTime), 0.016);
        retire(rack, Math.max(time, ctx.currentTime));
        rack = undefined;
      }
      pending = loadBank(car).then(bank => {
        if (id === request) rack = install(car, bank, Math.max(time, ctx.currentTime));
      });
      void pending.catch(() => { if (id === request) requested = undefined; });
    },

    ready: () => pending,

    update(input, time) {
      if (!rack) return;
      const { rpms, voices } = rack, { electric } = CAR_SPEC[rack.car];
      if (!electric) { accessory(rack,input,time); extras(rack,input,time); }
      let hi = 1;
      while (hi < rpms.length - 1 && input.rpm > rpms[hi]) hi++;
      const lo = hi - 1;
      const blend = Math.max(0, Math.min(1, (input.rpm - rpms[lo]) / (rpms[hi] - rpms[lo])));
      const low = Math.sqrt(1 - blend);
      const high = Math.sqrt(blend);
      const pedal = engineVoices[rack.car].turbos === 4 ? 0.58 * input.throttle + 0.42 * input.boost : input.throttle;
      const cut = input.limiter && (time * 28) % 1 < 0.37 ? 0.27 : 1;
      const ease = engineVoices[rack.car].turbos ? 0.023 : 0.011;
      const pitch = input.rpm * input.doppler;
      // motors: rolling free they are heard a little, and as good as standing still not at all
      const power = input.throttle, awake = electric ? Math.min(1, input.rpm / rpms[0]) : 1;
      const pushing = electric ? awake * (0.25 + (power > 0 ? 0.75 : 0.25) * power) : pedal, coasting = electric ? awake * Math.max(0, -power) : 1 - pedal;
      for (let i = 0; i < voices.length; i++) {
        const voice = voices[i];
        const loaded = i >= rpms.length;
        const slot = loaded ? i - rpms.length : i;
        const hum = slot === rpms.length;
        const weight = slot === lo ? low : slot === hi ? high : 0;
        const next = hum ? Math.max(0, 1 - input.rpm / 1100) * (1 + 5 * Math.max(0, power)) : weight * (loaded ? pushing : coasting) * cut;
        const rate = hum ? 1 : pitch / voice.rpm;
        if (next > 0 && Math.abs(rate - voice.rate) >= 0.002) {
          voice.source.playbackRate.setTargetAtTime(rate, time, 0.017);
          voice.rate = rate;
        }
        if (next !== voice.weight && (next === 0 || Math.abs(next - voice.weight) >= 0.002)) {
          voice.output.gain.setTargetAtTime(next, time, ease);
          voice.weight = next;
        }
      }
    },
  };
  return engine;
}

/** Chrome refuses the same module twice, and the second engine, the other player's, is only a second node of it. */
const modules = new WeakMap<BaseAudioContext, Promise<void>>();
function loadWorklet(ctx: BaseAudioContext): Promise<void> {
  const known = modules.get(ctx);
  if (known) return known;
  const url = URL.createObjectURL(new Blob([workletModule()], { type: 'text/javascript' }));
  const loading = ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
  modules.set(ctx, loading);
  return loading;
}

export async function createEngine(
  ctx: BaseAudioContext, exterior: AudioNode, mechanical: AudioNode,
  loadFallback: (car: CarId) => Promise<AudioBuffer>,
): Promise<Engine> {
  if (ctx.audioWorklet && typeof AudioWorkletNode === 'function') {
    try {
      await loadWorklet(ctx);
      const engine = new AudioWorkletNode(ctx, 'rally-engine', {
        numberOfInputs: 0, numberOfOutputs: 2, outputChannelCount: [1, 1],
      });
      engine.connect(exterior, 0);
      engine.connect(mechanical, 1);
      const carParam = engine.parameters.get('car')!;
      const params = parameters.map(name => engine.parameters.get(name)!);
      const previous = new Float64Array(params.length).fill(Infinity);
      const ready = Promise.resolve();
      let current = ENGINES[0]!;
      const live: Engine = {
        setCar(car, time) {
          if (current === car) return;
          current = car;
          carParam.setValueAtTime(ENGINES.indexOf(car), time);
        },
        ready: () => ready,
        update(input, time) {
          for (let i = 0; i < params.length; i++) {
            const value = input[parameters[i]] ?? 0;
            if (Math.abs(value - previous[i]) < paramSteps[i]) continue;
            params[i].setValueAtTime(value, time);
            previous[i] = value;
          }
        },
      };
      engine.port.onmessage = (event: MessageEvent<number>) => live.onBang?.(event.data);
      return live;
    } catch {
      // Try the recordings where they are available.
    }
  }
  // A browser may block even a secure page's worklet. Leave just the engine quiet there,
  // without waiting for retries on a recording only the home server and offline folder have.
  if (globalThis.__PRINTS__ && !globalThis.document?.querySelector('meta[name="foc-recordings"]')) {
    return { setCar() {}, update() {}, async ready() {} };
  }
  return sampledEngine(ctx, exterior, mechanical, loadFallback);
}
