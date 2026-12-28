/** The build makes just one kind of WebM: one mono Opus track, 60 ms packets,
 * alone or in a Xiph lace with one byte per size. Only the worker opens it. Keep views onto the original bytes. */
export function packets(bytes: Uint8Array): Uint8Array[] {
  let p = 0;
  const number = (tag = false) => {
    const b = bytes[p++], more = Math.clz32(b) - 24;
    if (!b || more > 7 || p + more > bytes.length) throw Error('broken WebM number');
    let n = tag ? b : b ^ (128 >> more);
    for (let i = 0; i < more; i++) n = n * 256 + bytes[p++];
    return n;
  };
  const out: Uint8Array[] = [];
  while (p < bytes.length) {
    const tag = number(true), size = number();
    if (tag === 0x18538067 || tag === 0x1f43b675 || tag === 0xa0) continue; // Segment, Cluster, BlockGroup
    const end = p + size;
    if (end > bytes.length) throw Error('short WebM');
    if (tag === 0xa3 || tag === 0xa1) {
      if (number() !== 1 || p + 3 >= end) throw Error('unexpected radio block');
      const lace = bytes[p + 2] & 6; p += 3;
      if (lace) {
        // Xiph: count minus one, then one short size for each packet except the last.
        const count = bytes[p++], sizes = p; p += count;
        if (lace !== 2 || !count || p >= end) throw Error('unexpected radio lace');
        for (let i = 0; i < count; i++) {
          const n = bytes[sizes + i];
          if (!n || n === 255 || p + n >= end) throw Error('broken radio lace');
          out.push(bytes.subarray(p, p + n)); p += n;
        }
      }
      out.push(bytes.subarray(p, end));
    }
    p = end;
  }
  if (!out.length) throw Error('empty radio');
  return out;
}

const crc = Uint32Array.from({ length: 256 }, (_, i) => {
  let c = i << 24;
  for (let j = 0; j < 8; j++) c = c << 1 ^ (c < 0 ? 0x04c11db7 : 0);
  return c;
});

/** Hand the browser a short, self-contained Ogg Opus stream. Each page
 * records the packet lengths in runs of 255 and a checksum of the whole page. */
function page(body: Uint8Array[], index: number, flags: number, samples: number) {
  const pieces = body.reduce((n, b) => n + 1 + Math.floor(b.length / 255), 0);
  const bytes = new Uint8Array(27 + pieces + body.reduce((n, b) => n + b.length, 0)), view = new DataView(bytes.buffer);
  bytes.set([79, 103, 103, 83, 0, flags]); // OggS, version, flags
  view.setUint32(6, samples, true); view.setUint32(14, 1, true); view.setUint32(18, index, true);
  bytes[26] = pieces;
  let at = 27, data = 27 + pieces;
  for (const b of body) {
    for (let n = b.length; n >= 255; n -= 255) bytes[at++] = 255;
    bytes[at++] = b.length % 255; bytes.set(b, data); data += b.length;
  }
  let c = 0;
  for (const b of bytes) c = c << 8 ^ crc[c >>> 24 ^ b];
  view.setUint32(22, c, true);
  return bytes;
}

export interface Bank { bytes: ArrayBuffer; spans?: number[] }

/** One bank, in the order of its cutting list. 48 kHz is the Opus clock.
 * Let the decoder hear two extra packets at each join. The page copies the
 * wanted samples over that lead-in after decoding, including across a word. */
export function select(all: Uint8Array[], cuts: number[]): Bank {
  const frame = 1728, packet = 2880, delay = 312; // 36 ms, 60 ms, 6.5 ms
  const chosen: Uint8Array[] = [], spans: number[] = [];
  if (!cuts?.length || cuts.length % 2) throw Error('missing radio cuts');
  for (let i = 0; i < cuts.length; i += 2) {
    const a = cuts[i] * frame + delay, b = cuts[i + 1] * frame + delay;
    if (!(a >= delay && a < b && b <= all.length * packet)) throw Error('missing radio packets');
    const first = Math.max(0, Math.floor(a / packet) - 2);
    spans.push(chosen.length * packet + a - first * packet, b - a);
    for (let j = first; j * packet < b; j++) chosen.push(all[j]);
  }
  // OpusHead: version 1, mono, no pre-skip (accounted for in spans), 8000 Hz.
  const head = new Uint8Array([79,112,117,115,72,101,97,100, 1,1,0,0,64,31,0,0,0,0,0]);
  const tags = new Uint8Array([79,112,117,115,84,97,103,115, 0,0,0,0,0,0,0,0]);
  const pages = [page([head], 0, 2, 0), page([tags], 1, 0, 0)];
  for (let i = 0; i < chosen.length; i += 16) {
    const end = Math.min(i + 16, chosen.length);
    pages.push(page(chosen.slice(i, end), pages.length, end === chosen.length ? 4 : 0, end * packet));
  }
  const bytes = new Uint8Array(pages.reduce((n, b) => n + b.length, 0));
  let at = 0;
  for (const part of pages) { bytes.set(part, at); at += part.length; }
  return { bytes: bytes.buffer, spans };
}
