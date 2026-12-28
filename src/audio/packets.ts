/** One co-driver's whole recording: MPEG-2 Layer III at 16 kHz, mono, frames of 36 ms and one size.
 * None may borrow bytes from an earlier one, so that any stretch can be taken out. */
export interface Track { bytes: Uint8Array; size: number }
/** what the decoder gets, and where in it the wanted samples lie: from, how many, in turn. Nothing for a recording that is played as it is */
export interface Bank { bytes: ArrayBuffer; spans?: number[] }

export const FRAME = 576;
/** so many samples late comes everything that has been through this encoder and a decoder: just under two frames */
export const DELAY = 1105;

export function packets(bytes: Uint8Array): Track {
  // 8 to 64 kbit/s are 1 to 8 in the header, 36 bytes a frame for each step
  const size = (bytes[2] >> 4) * 36;
  if (!size || size > 288 || bytes.length % size) throw Error('short radio recording');
  for (let i = 0; i < bytes.length; i += size) {
    if (bytes[i] !== 0xff || bytes[i + 1] !== 0xf3 || bytes[i + 2] !== bytes[2] || (bytes[2] & 15) !== 8 || (bytes[i + 3] & 0xc0) !== 0xc0 || bytes[i + 4]) throw Error('unexpected radio frame');
  }
  return { bytes, size };
}

/** The frames of a road, one run after the other: first and last of each in `cuts`, and two more that let the decoder finish. */
export function select({ bytes, size }: Track, cuts?: number[]): Bank {
  if (!cuts?.length || cuts.length % 2) throw Error('missing radio cuts');
  const chosen: Uint8Array[] = [], spans: number[] = [];
  let frames = 0;
  for (let i = 0; i < cuts.length; i += 2) {
    const from = cuts[i], to = cuts[i + 1], end = to + 2;
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from >= to || end * size > bytes.length) throw Error('missing radio frames');
    spans.push(frames * FRAME + DELAY, (to - from) * FRAME);
    chosen.push(bytes.subarray(from * size, end * size));
    frames += end - from;
  }
  const out = new Uint8Array(frames * size);
  let at = 0;
  for (const part of chosen) { out.set(part, at); at += part.length; }
  return { bytes: out.buffer, spans };
}
