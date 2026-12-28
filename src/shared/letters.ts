/**
 * Bytes as text that is safe everywhere: 91 letters, all of them printable, without quotes, backslash and <. Two letters carry 13 bits, so text weighs 23 % more than the bytes, not 33 % as in base64.
 * And packs: files that travel together, as one text. Its first line is JSON, {path: [from, to, size]}, counted in bytes after that line; then comes everything one after the other, plain text as it is (no size), everything else in letters.
 * Several models can come out of one entry: then a fourth number says which of its shapes this one is.
 * The plain text of a pack is lighter squeezed: then all of it is one entry without a name, and what has no size is counted from its beginning.
 */
const LETTERS = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).filter(c => !'"\\<'.includes(c)).join(''), ONE = new Uint16Array(256), TWO = new Uint16Array(256); for (let i = 0; i < 91; i++) { ONE[LETTERS.charCodeAt(i)] = i; TWO[LETTERS.charCodeAt(i)] = i * 91; }

export function toLetters(bytes: Uint8Array): Uint8Array {
  const out = new Uint8Array(Math.ceil(bytes.length * 8 / 13) * 2); let hold = 0, n = 0, o = 0;
  for (let i = 0; o < out.length;) { while (n < 13) { hold = hold << 8 | (i < bytes.length ? bytes[i++] : 0); n += 8; } n -= 13; const v = hold >> n; hold &= (1 << n) - 1; out[o++] = LETTERS.charCodeAt(v % 91); out[o++] = LETTERS.charCodeAt(v / 91 | 0); } return out;
}
export function fromLetters(text: Uint8Array, size: number): Uint8Array<ArrayBuffer> {
  if (text.length < Math.ceil(size * 8 / 13) * 2) throw new Error('some letters are missing'); const out = new Uint8Array(size); let hold = 0, n = 0, o = 0;
  for (let i = 0; o < size; i += 2) { hold = hold << 13 | ONE[text[i]] + TWO[text[i + 1]]; n += 13; while (n > 7 && o < size) { n -= 8; out[o++] = hold >> n; } hold &= (1 << n) - 1; } return out;
}

export interface Pack { bytes: Uint8Array<ArrayBuffer>; list: Record<string, [number, number, number?, number?]> }
/** the plain text of a pack, one after the other */
export const plainOf = (files: Record<string, string | Uint8Array>): Uint8Array => new TextEncoder().encode(Object.values(files).filter(f => typeof f === 'string').join(''));
/** `also`: models that come out of another one in here, and which of its shapes they are; `squeezed`: what `plainOf` gives, packed. It is only taken if it is lighter */
export function makePack(files: Record<string, string | Uint8Array>, also: Record<string, [string, number]> = {}, squeezed?: Uint8Array): string {
  const list: Pack['list'] = {}, parts: Uint8Array[] = [], put = (b: Uint8Array): [number, number] => { parts.push(b); return [at, at += b.length]; }; let at = 0, inside = 0;
  const small = !!squeezed && Math.ceil(squeezed.length * 8 / 13) * 2 < plainOf(files).length; if (small) list[''] = [...put(toLetters(squeezed)), squeezed.length];
  for (const [path, what] of Object.entries(files)) {
    if (typeof what !== 'string') { list[path] = [...put(toLetters(what)), what.length]; continue; }
    const b = new TextEncoder().encode(what); list[path] = small ? [inside, inside += b.length] : put(b);
  }
  for (const [path, [of, k]] of Object.entries(also)) { const [from, to, size] = list[of]; list[of] = [from, to, size, 0]; list[path] = [from, to, size, k]; }
  return JSON.stringify(list) + '\n' + parts.map(b => new TextDecoder('utf-8', { ignoreBOM: true }).decode(b)).join('');
}
export function openPack(all: ArrayBuffer): Pack { const bytes = new Uint8Array(all), line = bytes.indexOf(10) + 1; return { bytes: bytes.subarray(line), list: JSON.parse(new TextDecoder().decode(bytes.subarray(0, line))) }; }
