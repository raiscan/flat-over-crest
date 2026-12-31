import { ALL_CARS, isTruck } from '../contracts';
import type { CarId, OwnEngine } from '../contracts';
import { BRAP, makeBank, type Bank } from './bank';
import { engineVoices, makeEngineModel, type EngineId } from './engine-model';
import { makeMotorModel } from './motor-model';

/** The two vans and the taxi have a different motor in the career. The estate and the trucks always burn diesel; the Daft may have only one of its two engines. */
export const voiceOf = (id: CarId, own?: OwnEngine | null): EngineId => own?.single ? 'single' : own?.diesel && id !== 'passe' && !isTruck(id) ? 'diesel' : id;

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

/** in the order in which the worklet has them */
const ENGINES: readonly EngineId[] = [...ALL_CARS, 'diesel', 'single'];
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
  id: EngineId;
  bank: Bank;
  voices: FallbackVoice[];
  output: GainNode;
  splitter: ChannelSplitterNode;
  tuning?: { note: number; rotor: OscillatorNode; volume: GainNode; pipe: BiquadFilterNode; lift?: AudioBuffer };
}

function sampledEngine(ctx: BaseAudioContext, exterior: AudioNode, mechanical: AudioNode): Engine {
  let rack: FallbackRack | undefined;
  let requested: EngineId | undefined;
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

  // Keep one splitter per car so quiet layers do not each need a splitter.
  function install(id: EngineId, bank: Bank, time: number): FallbackRack {
    const output = ctx.createGain();
    output.gain.value = 0;
    const splitter = ctx.createChannelSplitter(2);
    output.connect(splitter);
    splitter.connect(exterior, 0);
    splitter.connect(mechanical, 1);
    const voices = bank.loops.map((loop, slot) => {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = loop;
      source.loop = true;
      gain.gain.value = 0;
      source.connect(gain).connect(output);
      source.start(time);
      return { rpm: bank.rpms[slot % bank.rpms.length], source, output: gain, weight: 0, rate: 1 };
    });
    output.gain.setTargetAtTime(engineVoices[id].electric ? 0.98 : 1.09, time, 0.018); // two loops that overlap add up to a little less than the engine itself
    return { id, bank, voices, output, splitter };
  }

  /** The loops are of the engine as it left the works. Add the few sounds that depend on what has
   * been fitted, and one short lift of its own. */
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
        const rate = 16000, model = makeEngineModel(rate,engineVoices[r.id],true), rpm = r.bank.rpms.at(-1)! * .8;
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

  // The foot comes off, or a higher gear goes in: the turbine and the bangs.
  let armed = false;
  let shifted = 0;
  let extra: { source: AudioBufferSourceNode; output: GainNode } | undefined;
  function letGo(time: number, ease: number) {
    extra?.output.gain.setTargetAtTime(0, time, ease);
    extra?.source.stop(time + ease * 6);
    extra = undefined;
  }
  function extras({ id, bank, output, tuning }: FallbackRack, { throttle, boost, shift, limiter }: EngineInput, time: number) {
    const lifted = armed && throttle < 0.3 && !shift && !limiter;
    const changed = shift > 0 && shift !== shifted;
    if (throttle > 0.6) armed = true;
    else if (lifted) armed = false;
    if (throttle > 0.45 && !shift && extra) letGo(time, 0.03);
    shifted = shift;
    const voice = engineVoices[id];
    const brap = changed && voice.brap ? BRAP : 0;
    if (!lifted && !(changed && (voice.crack || brap || boost > 0.55)) || voice.turbos && boost < 0.3) return;
    letGo(time, 0.01);
    const source = ctx.createBufferSource();
    const level = ctx.createGain();
    const lift = lifted ? tuning?.lift : undefined;
    source.buffer = lift ?? bank.lift!;
    level.gain.value = voice.turbos ? Math.min(1, 0.25 + boost) : 1;
    source.connect(level).connect(output);
    source.onended = () => level.disconnect();
    source.start(time, lift ? 0 : brap);
    extra = { source, output: level };
    if (changed) letGo(time + (brap ? 0.17 : 0.09), 0.03);
    if (changed ? voice.crack && !voice.turbos : lift ? (tuning!.note & 32) || voice.pops : voice.pops || voice.antilag) engine.onBang?.(0.6);
  }

  const engine: Engine = {
    setCar(id, time) {
      if (requested === id) return;
      requested = id;
      const turn = ++request;
      armed = false;
      if (rack) {
        letGo(Math.max(time, ctx.currentTime), 0.016);
        retire(rack, Math.max(time, ctx.currentTime));
        rack = undefined;
      }
      if (!engineVoices[id].cylinders) { pending = Promise.resolve(); return; }
      pending = makeBank(ctx, id, () => turn === request).then(bank => {
        if (bank) rack = install(id, bank, Math.max(time, ctx.currentTime));
      });
      void pending.catch(() => { if (turn === request) requested = undefined; });
    },

    ready: () => pending,

    update(input, time) {
      if (!rack) return;
      const { voices, bank: { rpms } } = rack, { electric, turbos } = engineVoices[rack.id];
      if (!electric) { accessory(rack,input,time); extras(rack,input,time); }
      let hi = 1;
      while (hi < rpms.length - 1 && input.rpm > rpms[hi]) hi++;
      const lo = hi - 1;
      const blend = Math.max(0, Math.min(1, (input.rpm - rpms[lo]) / (rpms[hi] - rpms[lo])));
      const low = Math.sqrt(1 - blend);
      const high = Math.sqrt(blend);
      const pedal = turbos === 4 ? 0.58 * input.throttle + 0.42 * input.boost : input.throttle;
      const cut = input.limiter && (time * 28) % 1 < 0.37 ? 0.27 : 1;
      const ease = turbos ? 0.023 : 0.011;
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

export async function createEngine(ctx: BaseAudioContext, exterior: AudioNode, mechanical: AudioNode): Promise<Engine> {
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
      // The loops will do.
    }
  }
  return sampledEngine(ctx, exterior, mechanical);
}
