import type { Mesh, Tex } from '../gl.ts';
import { uploadPart } from '../glb.ts';
import type { IdList } from '../ids.ts';
import { looseSurface, WIDTH } from '../loosedraw.ts';
import type { Extra } from '../place/index.ts';
import type { Renderer } from '../renderer.ts';
import { bindShadow, compileSurface } from '../surface.ts';
import { masonry } from './stands.ts';

/** The same paint and light as the pieces which come off. One pose for the whole building. */
export class RingView implements Extra {
  private programs;
  private tex: Tex;
  private stand?: Mesh;
  private bases = new Uint32Array(13);
  constructor(private r: Renderer, private atlas: Tex) {
    this.programs = compileSurface(r.g, looseSurface);
    this.tex = r.g.texture({ width: WIDTH, height: 1, format: 'rgba32f', filter: 'nearest', name: 'bullring' });
  }
  async load() {
    const g = this.r.g, part = masonry(), data = new Float32Array(WIDTH * 4);
    data[7] = data[15] = data[16] = data[17] = data[18] = 1; data[19] = .42;
    g.upload(this.tex, data);
    this.stand = uploadPart(g, part, new Uint8Array(part.position.length / 3 * 4));
  }
  unload() { const g = this.r.g; g.freeMesh(this.stand); g.freeTexture(this.tex); }
  collect(kind: 'main' | 'shadow' | 'probe', index: number, _view: unknown, ids: IdList) {
    this.bases[kind === 'main' ? 0 : kind === 'shadow' ? 1 + index : 6 + index] = ids.mark;
    ids.push(0);
  }
  draw(pass: 'g' | 'shadow' | 'probe', index: number, ids: IdList) {
    const g = this.r.g, p = this.programs[pass];
    p.use().t('uLoose', this.tex).t('uPropAtlas', this.atlas).t('uPeople', this.atlas).f('uHomely', 0);
    if (pass === 'probe') bindShadow(g, p, this.r.shadows.target.depth);
    p.i('uMode', 0).f('uPivot', 0, 0, 0).f('uBend', 0, 0, 0).f('uRaise', 1);
    ids.bind(p, this.bases[pass === 'g' ? 0 : pass === 'shadow' ? 1 + index : 6 + index]); g.cull('back'); g.draw(this.stand!, 1);
  }
}
