/** The menus and the display while driving: a page the engine paints into a picture, only when something on it changes. Here that picture becomes a texture that is laid over the game's. */
import { byAddress, type Call } from './calls.ts';
import type { Driver } from './gl.ts';

export interface Box { x: number; y: number; width: number; height: number }
/** what the program sends: a key to a picture on the card, or the dots themselves */
export interface Painted { id: number; /** made and read by lender() and taker() of windows.ts or linux.ts */ handle?: string; dots?: Uint8Array; width: number; height: number; box: Box }

/** how this system takes over a picture that lies on the card */
export interface Taker { /** the driver's functions for it, for whoever looks for mistakes */ calls: Record<string, Call>; /** makes the bound texture out of it and says how to put it away again; null: that did not work */ open(p: Painted): (() => void) | null }

const TEXTURE_2D = 0xDE1;
export class Menus {
  texture = 0; private w = 0; private h = 0; private waiting: Painted[] = []; private proved = false; private lent: { id: number; theirs: number; away: () => void; done: unknown }[] = []; private readonly one = new Uint32Array(new ArrayBuffer(8)); private readonly len = new Int32Array(new ArrayBuffer(8)); private readonly num = new Int32Array(new ArrayBuffer(8));
  readonly share: { copy: Call } | null = null;
  constructor(private readonly g: Driver, address: (n: string) => bigint | number, /** a texture unit that is ours, and the way back */ private readonly unit: number, private readonly back: () => void, private readonly taker: Taker | null, private readonly returned: (id: number) => void, /** the driver has the functions but does not take the pictures */ private readonly refused: () => void) {
    const copy = address('glCopyImageSubData'); if (taker && copy) this.share = { copy: byAddress(copy, 'v:uuiiiiuuiiiiiii') };
  }
  /** can pictures on the card be taken over as they are? */ get shares(): boolean { return !!this.share; }
  paint(p: Painted): void { this.waiting.push(p); }
  get fresh(): boolean { return this.waiting.length > 0; }

  private room(w: number, h: number): void {
    const { g, one } = this; if (this.w === w && this.h === h) return; if (this.texture) { one[0] = this.texture; g.DeleteTextures(1, one); } this.w = w; this.h = h;
    g.GenTextures(1, one); this.texture = one[0]!; g.BindTexture(TEXTURE_2D, this.texture); g.TexStorage2D(TEXTURE_2D, 1, 0x8058, w, h); for (const [k, v] of [[0x2800, 0x2601], [0x2801, 0x2601], [0x2802, 0x812F], [0x2803, 0x812F], [0x8E42, 0x1905], [0x8E44, 0x1903]]) g.TexParameteri(TEXTURE_2D, k, v); // blue comes first there
    g.PixelStorei(0xCF5, 1); g.TexSubImage2D(TEXTURE_2D, 0, 0, 0, w, h, 0x1908, 0x1401, new Uint8Array(w * h * 4));
  }
  /** brings the texture up to date */
  take(): void {
    const { g, one, share } = this; if (!this.waiting.length) { this.tidy(); return; } g.ActiveTexture(this.unit);
    for (const p of this.waiting.splice(0)) {
      if (!p.width || !p.height) { if (p.id) this.returned(p.id); continue; } /* the very first one can be empty */ this.room(p.width, p.height); const x = Math.max(0, p.box.x), y = Math.max(0, p.box.y), width = Math.min(p.width, p.box.x + p.box.width) - x, height = Math.min(p.height, p.box.y + p.box.height) - y; if (width <= 0 || height <= 0) { if (p.id) this.returned(p.id); continue; }
      if (p.handle && share) {
        if (!this.proved) while (g.GetError()) { /* what was before does not count */ }
        g.GenTextures(1, one); const theirs = one[0]!; g.BindTexture(TEXTURE_2D, theirs); const away = this.taker!.open(p); if (!away) { one[0] = theirs; g.DeleteTextures(1, one); this.returned(p.id); if (!this.proved) { this.proved = true; this.refused(); } continue; }
        share.copy(theirs, TEXTURE_2D, 0, x, y, 0, this.texture, TEXTURE_2D, 0, x, y, 0, width, height, 1); this.lent.push({ id: p.id, theirs, away, done: g.FenceSync(0x9117, 0) });
        if (!this.proved) { this.proved = true; if (g.GetError()) this.refused(); }
      } else if (p.dots && p.dots.length >= width * height * 4) { g.BindTexture(TEXTURE_2D, this.texture); g.PixelStorei(0xCF5, 1); g.TexSubImage2D(TEXTURE_2D, 0, x, y, width, height, 0x1908, 0x1401, p.dots); }
    }
    this.back(); this.tidy();
  }
  /** Pictures go back as soon as the card has copied them, for there are only a few. Not a moment sooner: the driver falls over when they are put away while it still reads them */
  tidy(): void {
    const { g, one } = this; while (this.lent.length) {
      g.GetSynciv(this.lent[0]!.done, 0x9114, 1, this.len, this.num); if (this.num[0] !== 0x9119) return; const l = this.lent.shift()!;
      g.DeleteSync(l.done); one[0] = l.theirs; g.DeleteTextures(1, one); l.away(); this.returned(l.id);
    }
  }
}
