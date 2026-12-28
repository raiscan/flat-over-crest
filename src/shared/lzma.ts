/**
 * Unpacks LZMA2, what 7-Zip and xz write: about a tenth less than deflate for models, and no browser can do it by itself. Only used in a helper, see unpack.ts.
 * Every bit is guessed first: a number per situation says how likely it is a 0 (of 2048), and learns from what comes. `at` + `range` + `code` read the bits, `p` holds the numbers.
 */
const MATCH = 0, REP = 192, REP0 = 204, REP1 = 216, REP2 = 228, LONG = 240, SLOT = 432, FAR = 688, NEAR = 803, LEN = 819, AGAIN = 1333, LETTER = 1847;

/** how many bytes come out, and where the packed ones end (after the closing 0) */
export function sizesOf(b: Uint8Array): { size: number; end: number } {
  let size = 0, i = 0; while (b[i]) { const c = b[i], n = (b[i + 1] << 8 | b[i + 2]) + 1; if (c < 3) { size += n; i += 3 + n; } else if (c < 128) throw new Error('not LZMA2'); else { size += ((c & 31) << 16) + n; i += (c < 192 ? 5 : 6) + (b[i + 3] << 8 | b[i + 4]) + 1; } } if (b[i] !== 0) throw new Error('not LZMA2'); return { size, end: i + 1 };
}
export function unlzma(b: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(sizesOf(b).size), p = new Uint16Array(LETTER + (768 << 4)), r = new Uint32Array(2); let at = 0, o = 0, state = 0, d0 = 0, d1 = 0, d2 = 0, d3 = 0, lc = 0, low = 0, places = 0;
  const bit = (i: number): number => {
    const v = p[i], edge = (r[0] >>> 11) * v; let y = 0; if (r[1] < edge) { r[0] = edge; p[i] = v + (2048 - v >> 5); } else { r[0] -= edge; r[1] -= edge; p[i] = v - (v >> 5); y = 1; }
    if (r[0] < 0x1000000) { r[0] <<= 8; r[1] = r[1] << 8 | b[at++]; } return y;
  };
  const tree = (i: number, bits: number): number => { let m = 1; for (let k = bits; k--;) m = m << 1 | bit(i + m); return m - (1 << bits); }, back = (i: number, bits: number): number => { let m = 1, x = 0; for (let k = 0; k < bits; k++) { const y = bit(i + m); m = m << 1 | y; x |= y << k; } return x; };
  const length = (i: number, here: number): number => bit(i) ? bit(i + 1) ? 18 + tree(i + 258, 8) : 10 + tree(i + 130 + here * 8, 3) : 2 + tree(i + 2 + here * 8, 3);
  while (b[at]) {
    const c = b[at], n = (b[at + 1] << 8 | b[at + 2]) + 1; at += 3; if (c < 3) { out.set(b.subarray(at, at + n), o); at += n; o += n; continue; }
    const end = o + ((c & 31) << 16) + n; at += 2; if (c >= 192) { const q = b[at++]; lc = q % 9; low = (1 << (q / 9 | 0) % 5) - 1; places = (1 << (q / 45 | 0)) - 1; } if (c >= 160) { p.fill(1024); state = d0 = d1 = d2 = d3 = 0; }
    r[0] = 0xffffffff; r[1] = b[at + 1] << 24 | b[at + 2] << 16 | b[at + 3] << 8 | b[at + 4]; at += 5;
    while (o < end) {
      const here = o & places;
      if (!bit(MATCH + state * 16 + here)) {
        const s = LETTER + 768 * (((o & low) << lc) + ((o ? out[o - 1] : 0) >> 8 - lc)); let m = 1;
        if (state > 6) { let like = out[o - d0 - 1], same = 256; do { like <<= 1; const w = like & same, y = bit(s + same + w + m); m = m << 1 | y; same &= y ? w : ~w; } while (m < 256); } else do m = m << 1 | bit(s + m); while (m < 256);
        out[o++] = m; state = state < 4 ? 0 : state < 10 ? state - 3 : state - 6; continue;
      }
      let n = 0;
      if (bit(REP + state)) {
        if (!bit(REP0 + state)) { if (!bit(LONG + state * 16 + here)) { state = state < 7 ? 9 : 11; out[o] = out[o - d0 - 1]; o++; continue; } }
        else { let d = d1; if (bit(REP1 + state)) { if (bit(REP2 + state)) { d = d3; d3 = d2; } else d = d2; d2 = d1; } d1 = d0; d0 = d; } n = length(AGAIN, here); state = state < 7 ? 8 : 11;
      } else {
        d3 = d2; d2 = d1; d1 = d0; n = length(LEN, here); state = state < 7 ? 7 : 10; const slot = tree(SLOT + Math.min(n - 2, 3) * 64, 6);
        if (slot < 4) d0 = slot; else { const k = (slot >> 1) - 1; d0 = (2 | slot & 1) << k; if (slot < 14) d0 += back(FAR + d0 - slot, k); else { let x = 0; for (let j = k - 4; j--;) { r[0] >>>= 1; const y = r[1] >= r[0] ? 1 : 0; if (y) r[1] -= r[0]; x = x << 1 | y; if (r[0] < 0x1000000) { r[0] <<= 8; r[1] = r[1] << 8 | b[at++]; } } d0 += (x << 4) + back(NEAR, 4); } }
      }
      if (d0 >= o || o + n > end) throw new Error('damaged LZMA2'); for (const from = o - d0 - 1, stop = o + n; o < stop; o++) out[o] = out[from + (o - (stop - n))];
    }
  } return out;
}
