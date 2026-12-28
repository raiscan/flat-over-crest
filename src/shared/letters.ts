/**
 * Bytes as text that is safe everywhere: 91 letters, all of them printable, without quotes, backslash and <. Two letters carry 13 bits, so text weighs 23 % more than the bytes, not 33 % as in base64.
 * And packs: files that travel together, as one text. Its first line is JSON, {path: [from, to, size]}, counted in bytes after that line; then comes everything one after the other, plain text as it is (no size), everything else in letters.
 * Several models can come out of one entry: then a fourth number says which of its shapes this one is.
 */
const LETTERS = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).filter(c => !'"\\<'.includes(c)).join(''), ONE = new Uint16Array(256), TWO = new Uint16Array(256); for (let i = 0; i < 91; i++) { ONE[LETTERS.charCodeAt(i)] = i; TWO[LETTERS.charCodeAt(i)] = i * 91; }

export function toLetters(bytes: Uint8Array): Uint8Array {
  const out = new Uint8Array(Math.ceil(bytes.length * 8 / 13) * 2); let hold = 0, n = 0, o = 0;
  for (let i = 0; o < out.length;) { while (n < 13) { hold = hold << 8 | (i < bytes.length ? bytes[i++] : 0); n += 8; } n -= 13; const v = hold >> n; hold &= (1 << n) - 1; out[o++] = LETTERS.charCodeAt(v % 91); out[o++] = LETTERS.charCodeAt(v / 91 | 0); } return out;
}
export function fromLetters(text: Uint8Array, size: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(size); let hold = 0, n = 0, o = 0;
  for (let i = 0; o < size; i += 2) { hold = hold << 13 | ONE[text[i]] + TWO[text[i + 1]]; n += 13; while (n > 7 && o < size) { n -= 8; out[o++] = hold >> n; } hold &= (1 << n) - 1; } return out;
}

export interface Pack { bytes: Uint8Array<ArrayBuffer>; list: Record<string, [number, number, number?, number?]> }
/** `also`: models that come out of another one in here, and which of its shapes they are */
export function makePack(files: Record<string, string | Uint8Array>, also: Record<string, [string, number]> = {}): string {
  const list: Pack['list'] = {}, parts: Uint8Array[] = []; let at = 0;
  for (const [path, what] of Object.entries(files)) { const b = typeof what === 'string' ? new TextEncoder().encode(what) : toLetters(what); list[path] = typeof what === 'string' ? [at, at += b.length] : [at, at += b.length, what.length]; parts.push(b); }
  for (const [path, [of, k]] of Object.entries(also)) { const [from, to, size] = list[of]; list[of] = [from, to, size, 0]; list[path] = [from, to, size, k]; }
  return JSON.stringify(list) + '\n' + parts.map(b => new TextDecoder('utf-8', { ignoreBOM: true }).decode(b)).join('');
}
export function openPack(all: ArrayBuffer): Pack { const bytes = new Uint8Array(all), line = bytes.indexOf(10) + 1; return { bytes: bytes.subarray(line), list: JSON.parse(new TextDecoder().decode(bytes.subarray(0, line))) }; }
