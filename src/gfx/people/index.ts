import { frameYield } from '../../shared/card.ts';
import { spawnWorker } from '../../shared/files.ts';
import { ATTR, type Device, type Mesh, type Program, type Tex } from '../gl.ts';
import type { Renderer } from '../renderer.ts';
import { bindShadow, compileSurface, type SurfacePrograms } from '../surface.ts';
import { Piece, stride } from './cut.ts';
import { across, along, rolls } from './folds.ts';
import { Cloth, width } from './cloth.ts';
import { make, type Wardrobe } from './make.ts';
import { surface } from './surface.ts';
import type { Outfit } from './wardrobe.ts';

export interface Rig {
  table: Tex; pos: ArrayLike<number>; was: ArrayLike<number>; wind: number;
  visible(row: number): boolean;
  outside(joints: Float32Array, radii: number[]): boolean;
}
// Pairs of joint and room for cloth, in metres. Leave the ankles room for the toes.
const legs = [3,.19, 4,.16, 5,.23, 8,.19, 9,.16, 10,.23];
const jacket = [0,.26, 1,.20, 2,.15, 6,.20, 7,.15, 12,.19, 13,.19];
const wheel = [Piece.Wheel, Piece.Wheel + 1, Piece.Upper, Piece.Arms + 1];

let work: Promise<Wardrobe> | undefined;
export function patterns() {
  return work ??= new Promise<Wardrobe>((done, fail) => {
    const worker = spawnWorker('people');
    // Some file: pages disallow workers. Give the first paint of the garage its turn.
    const here = () => { worker?.terminate(); void frameYield().then(make).then(done, fail); };
    if (!worker) return here();
    worker.onmessage = e => { worker.terminate(); done(e.data); };
    worker.onerror = worker.onmessageerror = here;
  }).catch(e => { work = undefined; throw e; });
}

/** The player and guests draw from these same three buffers. A car with a crew waits for the first set. There is no more to make on changing car. */
export class People {
  readonly ready: Promise<void>;
  private programs: SurfacePrograms;
  private levels: { mesh: Mesh; starts: number[] }[] = [];
  private cloth!: Tex; private relief!: Tex;

  constructor(private r: Renderer, ghost: string) {
    const g = r.g; this.programs = compileSurface(g, surface(ghost));
    this.ready = patterns().then(({ tiles, levels, relief }) => {
      this.cloth = g.texture({ name: 'cloth', width, height: width, kind: 'array', format: 'rgba8', depth: Cloth.Count, levels: 0, wrap: 'repeat', filter: 'mip', aniso: 4 });
      g.upload(this.cloth, tiles, { depth: Cloth.Count }); g.mips(this.cloth);
      this.relief = g.texture({ name: 'folds', width: across, height: along, kind: 'array', format: 'rg8', depth: rolls.length, levels: 0, wrap: 'repeat', wrapT: 'clamp', filter: 'mip' });
      g.upload(this.relief, relief, { depth: rolls.length }); g.mips(this.relief);
      this.levels = levels.map(({ vertices, index, starts }) => ({ starts, mesh: g.mesh({ index, data: [{ bytes: vertices, stride, attributes: [
        { name: 'position', loc: ATTR.position, size: 3, type: 'f32', offset: 0 }, { name: 'normal', loc: ATTR.normal, size: 3, type: 's8n', offset: 12 },
        { name: 'uv', loc: ATTR.uv, size: 2, type: 'f32', offset: 16 }, { name: 'color', loc: ATTR.color, size: 4, type: 'u8n', offset: 24 },
        { name: 'extra', loc: ATTR.extra, size: 4, type: 'u8', offset: 28 },
      ] }] }) }));
    });
  }

  threads(p: Program) { return p.t('uThread', this.cloth).t('uFolds', this.relief); }

  draw(crew: Outfit[], rig: Rig, lod: number, eye: ArrayLike<number>, shadow: Program | null, probe: boolean, ghost: number, dirt: number[], soil: number[], behind = false) {
    const g = this.r.g;
    let p: Program | undefined;
    for (let i = 0; i < crew.length; i++) {
      const c = crew[i], full = rig.visible(c.chest);
      // Looking over the animal's shoulders sometimes leaves only the two shins in view.
      const shin = c.joints[4*4+3];
      const notes = full && c.holder && rig.visible(c.holder.page);
      let list = notes ? c.holder!.pieces : full ? c.sprint && !rig.visible(shin) ? c.sprint : c.full :
        rig.visible(c.wrist) ? c.seated : c.shins && rig.visible(shin) ? c.shins : undefined;
      if (!list?.length) continue;
      // From the driver's seat the reader is often wholly outside the lens. A look round brings them back.
      if (!lod && c.width && !rig.visible(crew[0].chest) && rig.outside(c.joints, legs)) {
        if (!i) list = wheel;
        else if (rig.outside(c.joints, jacket)) continue;
      }
      const l = this.levels[behind && c.screened ? 2 : lod]; if (!l) return;
      const { mesh, starts: end } = l;
      if (!p) {
        if (shadow) p = shadow.f('uBlur', 0, 1, 0, -1);
        else {
          p = (probe ? this.programs.probe : this.programs.g).use();
          const at = rig.pos, was = rig.was, prev = this.r.view.prevPos;
          this.threads(p).t('uParts', rig.table).f('uAt', at[0]-eye[0], at[1]-eye[1], at[2]-eye[2], 0).f('uWas', was[0]-prev[0], was[1]-prev[1], was[2]-prev[2], 0);
          p.v('uDirt', dirt).f('uDirtCol', soil[0], soil[1], soil[2], ghost ? .18 / this.r.air.exposure : 0);
          if (probe) bindShadow(g, p, this.r.shadows.target.depth);
        }
      }
      p.v('uBones', c.joints).f('uFit', Math.cos(c.arch), Math.sin(c.arch), c.build, c.width ? 0 : full ? rig.wind : rig.visible(c.joints[4*3+3]) ? -1 : -2).f('uEase', c.ease, notes ? 1 : 0, c.shortScarf ? 1 : 0, c.width ?? 0);
      if (!shadow) p.v('uDye', c.dyes).f('uLook', ghost, c.suit, c.glints ? 1 : 0);
      for (let j = 0; j < list.length; j += 2) {
        const a = end[list[j]], b = end[list[j + 1]];
        if (b > a) g.draw(mesh, 1, a, b-a);
      }
    }
  }
}
