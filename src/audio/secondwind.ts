import { EMPTY, flaps } from '../shared/secondwind';
import { RATE } from './foley';
import { gain, steer } from './nodes';

/** The pressure keeps two rubber lips apart for part of each beat. They slap shut much faster
 * than they open. Air left in the bag and the shorter neck each ring at the closing edge. */
export function blow(out: Float32Array, start: number, age: number, seed: number) {
  let flow = 0, body = 0, neck = 0, bass = 0, treble = 0, wander = 0, stick = 0;
  for (let i = 0; i < out.length; i++) {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    const noise = seed / 2147483648, t = i / RATE, air = Math.max(0, start - t / EMPTY);
    wander += .005 * (noise - wander);
    if (!(i % 391)) stick = Math.max(0, .62 * noise - air * 1.8);
    const wave = Math.sin(6.283185 * (flaps(t + age, air) + wander * (.5 - .24 * air)));
    const opening = Math.max(0, wave - .53 + .72 * air - stick);
    const jet = opening * Math.sqrt(.05 + air) * (1 + noise * (.09 - .06 * air));
    const before = flow;
    flow += (jet - flow) * (jet > flow ? .075 : .41);
    const edge = flow - before;
    bass += edge - .024 * bass - (.086 - .051 * air) * body;
    body += (.086 - .051 * air) * bass;
    treble += edge - .058 * treble - .176 * neck; neck += .176 * treble;
    const x = 1.42 * body + .59 * neck + .72 * edge;
    out[i] = x / (1 + Math.abs(x)) * Math.min(1, t * 120, air * 34, (out.length - 1 - i) / 96);
  }
}

/** Start from the pressure on the tape, even halfway through a replay. Release closes the valve straight away. */
export class Valve {
  private voice?: GainNode;
  private player?: AudioBufferSourceNode;
  private age = 0;
  private take = 0;
  constructor(private ctx: BaseAudioContext) {}
  stop(time: number) {
    if (this.voice) { steer(this.voice.gain, 0, time, .007); this.player!.stop(time + .04); }
    this.voice = this.player = undefined; this.age = 0;
  }
  run(to: AudioNode, time: number, air: number, age: number, speed = 1, sought = false) {
    if (sought) this.stop(time);
    // The tape eases the age down to zero over several pictures as the valve closes.
    if (!age || age < this.age) this.stop(time);
    else if (age > this.age && !this.player && air > .001) {
      const buffer = this.ctx.createBuffer(1, Math.ceil(air * EMPTY * RATE), RATE);
      blow(buffer.getChannelData(0), air, age, ++this.take * 0x97bb31);
      const source = this.player = this.ctx.createBufferSource();
      source.playbackRate.value = speed; source.buffer = buffer; source.connect(this.voice = gain(this.ctx, to, 1)); source.start(time);
    }
    if (this.player && this.player.playbackRate.value !== speed) this.player.playbackRate.value = speed;
    this.age = age;
  }
}
