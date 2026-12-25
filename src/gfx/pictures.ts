import { fetchImage, sharing } from '../shared/files.ts';
import { dataTex } from './folded.ts';
import type { Device, Tex } from './gl.ts';

/** Pictures shared by name, so that ten trees using one bark load it once. Whoever no longer needs what `get` brought says `drop`; with the last one it goes. */
export class Pictures {
  private made = new Map<string, { job: Promise<Tex>; tex: Tex | null; users: number }>();
  constructor(private g: Device, public maxSize = 4096) {}
  get(path: string, kind: 'color' | 'data', wrap: 'repeat' | 'clamp' = 'repeat', aniso = 4): Promise<Tex> {
    const key = `${path}|${kind}|${wrap}`, known = this.made.get(key); if (known) { known.users++; return known.tex ? known.job : sharing(known.job, () => this.get(path, kind, wrap, aniso)); }
    const n = { job: this.load(path, kind, wrap, aniso), tex: null as Tex | null, users: 1 }; this.made.set(key, n); n.job.then(x => { n.tex = x; }, () => this.made.delete(key)); return n.job;
  }
  drop(x: Tex) { for (const [key, t] of this.made) if (t.tex === x && !--t.users) { this.made.delete(key); this.g.freeTexture(x); } }
  private async load(path: string, kind: 'color' | 'data', wrap: 'repeat' | 'clamp', aniso: number) {
    if (kind === 'data') return dataTex(this.g, path, { levels: 0, filter: 'mip', wrap, aniso });
    const img = await fetchImage(path), t = this.g.texture({ width: img.width, height: img.height, format: 'srgb8a', levels: 0, filter: 'mip', wrap, aniso, name: path });
    this.g.upload(t, img); this.g.mips(t); img.close(); return t;
  }
}
