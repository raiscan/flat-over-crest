import { filter, gain, level } from './nodes';

/** seconds of crackle, before it comes round again */
const ROUND = 3.1;

/**
 * The voice of somebody who is not in the car but in the service tent: the same recordings through a narrow, slightly torn band, with a crackle under them and the
 * click of the button before and after. Nothing is recorded for it, and every message takes as long as it does in the car.
 */
export class Radio {
  /** what goes in here comes out of the loudspeaker */ readonly band: AudioNode;
  private crackle?: AudioBuffer;
  constructor(private readonly ctx: BaseAudioContext, to: AudioNode) {
    // from the loudspeaker backwards: how loud, no treble, torn, a small horn that sings through its nose, no bass. The recordings are those of an intercom already, so it takes a lot to hear a difference
    const edge = (next: AudioNode, type: BiquadFilterType, hz: number, db = 0) => { const node = filter(ctx, next, type, hz, db); node.Q.value = db ? 0.9 : 2.5; return node; };
    const torn = ctx.createWaveShaper(), curve = new Float32Array(1025); for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 512 - 1) * 5) * 0.42;
    torn.curve = curve; torn.connect(edge(edge(gain(ctx, to, 0.3), 'lowpass', 2300), 'lowpass', 2300));
    this.band = edge(edge(edge(torn, 'peaking', 1500, 8), 'highpass', 620), 'highpass', 620);
  }

  /** what is heard while the button is down; `group` is the message, so whoever cuts it short cuts this too */
  noise(group: AudioNode, start: number, end: number): void {
    const { ctx } = this, line = ctx.createBufferSource(), open = gain(ctx, group), press = open.gain;
    line.buffer = this.crackle ??= crackle(ctx); line.loop = true; line.connect(open);
    press.setValueAtTime(0, start); for (const at of [start, end]) { press.setValueAtTime(1.6, at); level(press, at === start ? 0.13 : 0, at + 0.012, at === start ? 0.016 : 0.022); }
    line.start(start, start % ROUND); line.stop(end + 0.2);
  }
}

/** a thin hiss, and small sparks in it at odd moments; the same every time */
function crackle(ctx: BaseAudioContext): AudioBuffer {
  const rate = ctx.sampleRate, out = ctx.createBuffer(1, Math.round(rate * ROUND), rate), data = out.getChannelData(0); let bits = 0x3c6ef35, spark = 0;
  const dice = () => { bits ^= bits << 13; bits ^= bits >>> 17; bits ^= bits << 5; return bits / 2147483648; };
  for (let i = 0; i < data.length; i++) { const x = dice(); if (Math.abs(dice()) < 16 / rate) spark = 0.6 + 2.4 * Math.abs(dice()) ** 3; data[i] = x * (0.16 + spark); spark *= 0.992; }
  return out;
}
