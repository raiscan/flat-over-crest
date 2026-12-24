import { CARS, CAR_SPEC } from '../contracts';
import type { CarId } from '../contracts';
import { engineVoices, makeEngineModel } from './engine-model';

interface EngineInput {
  rpm: number;
  throttle: number;
  boost: number;
  gearHz: number;
  limiter: number;
  doppler: number;
}

export interface Engine {
  setCar(car: CarId, time: number): void;
  ready(): Promise<void>;
  update(input: EngineInput, time: number): void;
}

export function fallbackRpms(car: CarId): number[] {
  const limit = CAR_SPEC[car].limit;
  return [920, 1510, 2250, 3080, limit * 0.53, limit * 0.69, limit * 0.85, limit * 1.035];
}

export const fallbackStride = 1.08;
// 27 MP3 frames at the bank's 32 kHz sample rate.
export const fallbackDuration = 0.972;
export const fallbackLead = 0.048;
export const fallbackBank = (car: CarId) => `engine-${car}`;

const parameters = ['rpm', 'throttle', 'boost', 'gearHz', 'limiter', 'doppler'] as const;
const paramSteps = [1, 0.003, 0.003, 0.5, 0.5, 0.001];

function workletModule(): string {
  return `
const makeEngineModel = (${makeEngineModel.toString()});
const profiles = ${JSON.stringify(CARS.map(car => engineVoices[car]))};
class EngineProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return ${JSON.stringify([...parameters, 'car'].map(name => ({
      name, defaultValue: name === 'rpm' ? 1020 : name === 'doppler' ? 1 : 0,
      automationRate: 'k-rate',
    })))};
  }
  constructor() {
    super();
    this.models = profiles.map(profile => makeEngineModel(sampleRate, profile));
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
    this.models[selected].render(outside, inside, p.rpm[0], p.throttle[0],
      p.boost[0], p.gearHz[0], p.limiter[0] > 0.5, p.doppler[0]);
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
  rpms: number[];
  voices: FallbackVoice[];
  output: GainNode;
  splitter: ChannelSplitterNode;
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
    const voices = Array.from({ length: rpms.length * 2 }, (_, slot) => {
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
    output.gain.setTargetAtTime(1, time, 0.018);
    return { car, rpms, voices, output, splitter };
  }

  return {
    setCar(car, time) {
      if (requested === car) return;
      requested = car;
      const id = ++request;
      if (rack) {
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
      const { rpms, voices } = rack;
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
      for (let i = 0; i < voices.length; i++) {
        const voice = voices[i];
        const loaded = i >= rpms.length;
        const slot = loaded ? i - rpms.length : i;
        const weight = slot === lo ? low : slot === hi ? high : 0;
        const next = weight * (loaded ? pedal : 1 - pedal) * cut;
        const rate = pitch / voice.rpm;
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
      let current = CARS[0] as CarId;
      return {
        setCar(car, time) {
          if (current === car) return;
          current = car;
          carParam.setValueAtTime(CARS.indexOf(car), time);
        },
        ready: () => ready,
        update(input, time) {
          for (let i = 0; i < params.length; i++) {
            const value = input[parameters[i]];
            if (Math.abs(value - previous[i]) < paramSteps[i]) continue;
            params[i].setValueAtTime(value, time);
            previous[i] = value;
          }
        },
      };
    } catch {
      // Hosts that disallow Blob worklets use the same pressure model in the loop bank.
    }
  }
  return sampledEngine(ctx, exterior, mechanical, loadFallback);
}
