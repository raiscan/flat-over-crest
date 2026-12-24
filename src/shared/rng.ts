/** Small seeded random numbers (sfc32). The same seed always gives the same stage on every machine. */
export class Rng {
  private a: number; private b: number; private c: number; private d: number;
  constructor(seed: number, stream = 0) {
    this.a = hash32(seed | 0, 0x9e3779b9 ^ stream); this.b = hash32(seed | 0, 0x243f6a88 + stream);
    this.c = hash32(stream | 0, seed ^ 0xb7e15162); this.d = 1;
    for (let i = 0; i < 12; i++) this.next();
  }
  /** 0 <= x < 1 */
  next(): number {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return (t >>> 0) / 4294967296;
  }
  range(lo: number, hi: number) { return lo + (hi - lo) * this.next(); }
  int(lo: number, hi: number) { return lo + Math.floor(this.next() * (hi - lo + 1)); }
  chance(p: number) { return this.next() < p; }
  pick<T>(list: readonly T[]): T { return list[Math.floor(this.next() * list.length)]; }
  /** pick by weight */
  weighted<T>(list: readonly T[], weight: (t: T) => number): T {
    let sum = 0; for (const t of list) sum += weight(t);
    let r = this.next() * sum;
    for (const t of list) { r -= weight(t); if (r <= 0) return t; }
    return list[list.length - 1];
  }
  gauss() { return Math.sqrt(-2 * Math.log(1 - this.next())) * Math.cos(6.283185307179586 * this.next()); }
  fork(stream: number) { return new Rng((this.next() * 4294967296) | 0, stream); }
}

export function hash32(x: number, y: number): number {
  let h = Math.imul(x ^ (y >>> 16) ^ 0x5bd1e995, 0x85ebca6b) ^ Math.imul(y ^ (x >>> 13), 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) | 0;
}
/** 0 <= x < 1 from two integers and a seed */
export function hash01(x: number, y: number, seed = 0): number {
  return (hash32(hash32(x | 0, seed | 0), y | 0) >>> 0) / 4294967296;
}
/** a seed from any text, for "random stage" codes */
export function seedFromText(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return hash32(h, text.length) >>> 0;
}
