import { fetchImage } from '../shared/files.ts';
import type { Device, Tex } from './gl.ts';

/** Pictures shared by name, so that ten trees using one bark load it once. */
export class Pictures {
  private made = new Map<string, Promise<Tex>>();
  constructor(private g: Device, public maxSize = 4096) {}
  get(path: string, kind: 'color' | 'data', wrap: 'repeat' | 'clamp' = 'repeat', aniso = 4): Promise<Tex> {
    const key = `${path}|${kind}|${wrap}`; let t = this.made.get(key);
    if (!t) { t = this.load(path, kind, wrap, aniso); this.made.set(key, t); }
    return t;
  }
  private async load(path: string, kind: 'color' | 'data', wrap: 'repeat' | 'clamp', aniso: number) {
    const img = await fetchImage(path), t = this.g.texture({ width: img.width, height: img.height, format: kind === 'color' ? 'srgb8a' : 'rgba8', levels: 0, filter: 'mip', wrap, aniso, name: path });
    this.g.upload(t, img); this.g.mips(t); img.close(); return t;
  }
}
