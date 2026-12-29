/** A band on the green and the sound of the next wheel behind you. No samples on disk.
 * Each turning cheese has its own continuously variable pulse and its own place in the stereo picture. */
import type { AudioFrame, Vec3 } from '../contracts';
import { CHEESES, RACK, type CheeseFrame } from '../shared/cheese';
import { clamp, filter, gain, panAt, steer } from './nodes';

function tread(ctx: BaseAudioContext) {
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * .25), ctx.sampleRate), a = b.getChannelData(0);
  let seed = 327, grain = 0;
  for (let i = 0; i < a.length; i++) {
    const t = i / ctx.sampleRate;
    seed = Math.imul(seed, 1664525) + 1013904223 | 0;
    grain += .38 * (seed / 2147483648 - grain);
    const thud = Math.sin(6.2832 * (61 * t + .84 * (1 - Math.exp(-96 * t))));
    a[i] = Math.min(1, t * 410) * (thud * .64 * Math.exp(-34 * t) + grain * (.22 * Math.exp(-8 * t) + .74 * Math.exp(-80 * t)));
  }
  return b;
}

const line = [349, 0, 294, 392, 466, 0, 440, 392, 311, 0, 233, 0, 262, 0, 0, 0];
const bass = [116, 116, 0, 147, 155, 0, 175, 0, 116, 0, 147, 0, 131, 0, 0, 0];

export class Village {
  private sources: AudioScheduledSourceNode[] = [];
  private wheels: { pan: AudioParam; power: AudioParam; speed: AudioParam }[];
  private pos: Vec3 = [0, 0, 0];
  private effects: GainNode;
  private brass: GainNode;
  private players: { pitch: AudioParam; volume: AudioParam }[];
  private roar: GainNode;
  private voices: AudioParam[] = [];
  private rumble: GainNode;
  private flies: GainNode;
  private fly: AudioParam;
  private since: number;

  constructor(ctx: BaseAudioContext, effects: AudioNode, music: AudioNode, time: number) {
    this.since = time;
    this.effects = gain(ctx, effects, 1);
    this.brass = gain(ctx, music);
    const drum = tread(ctx);
    this.wheels = Array.from({ length: RACK }, () => {
      const node = ctx.createBufferSource(), pan = ctx.createStereoPanner();
      pan.connect(this.effects);
      node.buffer = drum; node.loop = true;
      const amp = gain(ctx, pan);
      node.connect(amp); node.start(time); this.sources.push(node);
      return { pan: pan.pan, power: amp.gain, speed: node.playbackRate };
    });
    const note = (to: AudioNode, hz: number, type: OscillatorType, volume: number) => {
      const n = ctx.createOscillator(), a = gain(ctx, to, volume);
      n.type = type; n.frequency.value = hz; n.connect(a); n.start(time); this.sources.push(n);
      return { pitch: n.frequency, volume: a.gain };
    };
    const gazebo = filter(ctx, this.brass, 'lowpass', 1220);
    this.players = [note(gazebo, 349, 'sawtooth', 0), note(gazebo, 352, 'sawtooth', 0), note(gazebo, 116, 'triangle', 0)];
    this.rumble = gain(ctx, this.effects); this.flies = gain(ctx, this.effects); this.roar = gain(ctx, this.effects);
    note(this.rumble, 40, 'sine', .57); note(this.rumble, 45.6, 'triangle', .33);
    this.fly = note(this.flies, 201, 'sawtooth', .51).pitch; note(this.flies, 204, 'sawtooth', .37);
    // A row of open mouths. The second formant joins the first as the note rises.
    const throats = filter(ctx, this.roar, 'bandpass', 515);
    for (const f of [137, 151, 155, 203, 215, 243, 259, 273]) {
      const voice = ctx.createOscillator(), out = gain(ctx, throats, .22);
      voice.type = 'sawtooth'; voice.frequency.value = f; voice.connect(out);
      voice.start(time); this.sources.push(voice); this.voices.push(voice.detune);
    }
  }

  update(race: CheeseFrame, camera: AudioFrame['camera'], time: number, mute: boolean) {
    steer(this.effects.gain, mute ? 0 : 1, time, .035);
    const t = (time - this.since) % 18.7;
    steer(this.brass.gain, mute ? 0 : .081 / (1 + Math.abs(camera.pos[2]) * .016), time, .05);
    if (mute) return;
    for (let i = 0; i < this.players.length; i++) {
      const player = this.players[i], u = Math.max(0, t - .038 * i) * 4.45, beat = u | 0, f = (i === 2 ? bass : line)[beat];
      const strength = !i ? .59 : i === 1 ? .32 : .79;
      if (f) steer(player.pitch, f * (i === 1 ? beat === 7 ? 1.06 : 1.009 : 1) + Math.sin(31 * t + 2 * i) * 1.15, time, .016, .21);
      steer(player.volume, f && u - beat < .76 ? strength : 0, time, .027);
    }
    const [x, y, z] = camera.pos;
    const tick = race.tick;
    let big = 0, roar = 0;
    for (let i = 0; i < RACK; i++) {
      const w = race.wheels[i], loop = this.wheels[i];
      if (w.number < 0 || w.caught >= 0 || w.split >= 0) { steer(loop.power, 0, time, .025); continue; }
      const d = Math.hypot(w.x - x, w.y - y, w.z - z), k = CHEESES[w.kind];
      if (w.kind === 'giant') big = Math.max(big, .4 / (1 + d * .036));
      if (w.age < 0) { steer(loop.power, 0, time); continue; }
      const speed = Math.sqrt(w.vx * w.vx + w.vy * w.vy + w.vz * w.vz);
      const pos = this.pos; pos[0] = w.x; pos[1] = w.y; pos[2] = w.z;
      const pulse = tick - w.bounce < 15 && w.bounce ? .16 : 0;
      const power = (.22 + pulse) * Math.min(1.6, k.radius * 2) / (1 + .0035 * d * d);
      steer(loop.pan, panAt(pos, camera, Math.max(.5, d)), time, .026);
      steer(loop.speed, clamp(speed / (25.133 * k.radius), .49, 2.67), time, .037);
      steer(loop.power, power, time, .023);
      roar = Math.max(roar, .27 * clamp(1 - w.age / 77));
    }
    if (race.when >= 0) roar = Math.max(roar, .53 * clamp(1 - (tick - race.when) / 137));
    steer(this.rumble.gain, big, time, .12);
    for (let i = 0; i < this.voices.length; i++) {
      const pitch = 1260 * roar - 96 + Math.sin((6.1 + .3 * i) * t + 21 * i) * 42;
      steer(this.voices[i], pitch, time, .088 + .025 * i, 3);
    }
    steer(this.roar.gain, roar, time, .09);
    steer(this.flies.gain, race.smell >= 0 ? .046 * clamp(1 - (tick - race.smell) / 850) : 0, time, .076);
    steer(this.fly, 202 + 7 * Math.sin(t * 11) + 4 * Math.sin(t * 19), time);
  }

  stop(time: number) {
    steer(this.effects.gain, 0, time); steer(this.brass.gain, 0, time);
    for (const n of this.sources) n.stop(time + .28);
  }
}
