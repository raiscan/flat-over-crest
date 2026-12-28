const SIZE = 72;

/** A mono Layer III frame at 8 kHz and 8 kbit/s lasts twice as long as one
 * at 16 kHz and 16 kbit/s. Neither may borrow bytes from an earlier frame. */
export function packets(bytes: Uint8Array) {
  const stride = bytes[1] === 0xe3 ? 2 : 1;
  if (!bytes.length || bytes.length % SIZE) throw Error('short radio recording');
  for (let i = 0; i < bytes.length; i += SIZE) {
    if (bytes[i] !== 0xff || bytes[i + 1] !== (stride === 2 ? 0xe3 : 0xf3) ||
        bytes[i + 2] !== (stride === 2 ? 0x18 : 0x28) || (bytes[i + 3] & 0xc0) !== 0xc0 || bytes[i + 4]) throw Error('unexpected radio frame');
  }
  return { bytes, stride };
}

export interface Bank { bytes: ArrayBuffer; spans?: number[] }

/** Cuts count 36 ms frames. Spans count samples on the original 16 kHz clock.
 * Start on a whole frame and let the decoder run through the 1105 samples
 * of encoder and decoder delay at the new rate, just under two frames. */
export function select({ bytes, stride }: ReturnType<typeof packets>, cuts: number[]): Bank {
  if (!cuts?.length || cuts.length % 2) throw Error('missing radio cuts');
  const chosen: Uint8Array[] = [], spans: number[] = [];
  let frames = 0;
  for (let i = 0; i < cuts.length; i += 2) {
    const a = cuts[i], b = cuts[i + 1], first = Math.floor(a / stride), last = Math.ceil(b / stride) + 2;
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || a >= b || last * SIZE > bytes.length) throw Error('missing radio frames');
    spans.push(((frames - first) * stride + a) * 576 + 1105 * stride, (b - a) * 576);
    chosen.push(bytes.subarray(first * SIZE, last * SIZE));
    frames += last - first;
  }
  const out = new Uint8Array(frames * SIZE);
  let at = 0;
  for (const part of chosen) { out.set(part, at); at += part.length; }
  return { bytes: out.buffer, spans };
}
