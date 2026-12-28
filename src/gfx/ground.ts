import { fetchImage, shut, together } from '../shared/files.ts';
import { bring, type Brought } from './folded.ts';
import type { Device, Program, Tex } from './gl.ts';
import { FULL_VERTEX, HEAD } from './glsl.ts';
import type { GroundLook } from './places.ts';
import { pointsOf } from './roads.ts';

let mixer: Program | null = null;
export const groundFiles = (name: string) => ['_col.webp', '_nrh.jpg', '_ra.jpg'].map(e => `ground/${name}${e}`);
/** Packs a place's ground materials into two picture stacks: colour + height, and bumps + roughness + shade. */
export async function loadLayers(g: Device, look: GroundLook, size: number, step?: (done: number) => void): Promise<{ color: Tex; normal: Tex }> {
  mixer ??= g.program('ground:pack', FULL_VERTEX, `${HEAD}in vec2 vUV; layout(location = 0) out vec4 a; layout(location = 1) out vec4 b; uniform sampler2D uCol, uNrh, uRa; uniform vec3 uTint;
void main() { vec4 n = texture(uNrh, vUV), r = texture(uRa, vUV); a = vec4(texture(uCol, vUV).rgb * uTint, n.b); b = vec4(n.rg, r.rg); }`);
  const n = look.layers.length; size = Math.min(size, Math.max(...look.layers.map(l => pointsOf(l.name)))); // all layers of a stack are as large as its finest
  const color = g.texture({ kind: 'array', width: size, height: size, depth: n, format: 'srgb8a', levels: 0, filter: 'mip', wrap: 'repeat', aniso: 8, name: 'ground colour' });
  const normal = g.texture({ kind: 'array', width: size, height: size, depth: n, format: 'rgba8', levels: 0, filter: 'mip', wrap: 'repeat', aniso: 8, name: 'ground bumps' });
  let done = 0, given = false; const kept = new Map<string, { job: Promise<[ImageBitmap, Brought]>; uses: number }>(); // one material may lie in several layers
  for (const l of look.layers) { const k = kept.get(l.name); if (k) k.uses++; else kept.set(l.name, { job: together([fetchImage(groundFiles(l.name)[0]), bring(groundFiles(l.name).slice(1))], shut), uses: 1 }); }
  try { await Promise.all(look.layers.map(async (l, i) => {
    const k = kept.get(l.name)!, [picture, maps] = await k.job; if (given) return;
    const col = g.texture({ width: picture.width, height: picture.height, format: 'srgb8a', levels: 0, filter: 'mip', wrap: 'repeat' }); g.upload(col, picture); g.mips(col); const tex = [col, ...maps.make(g, { levels: 0, filter: 'mip', wrap: 'repeat' })];
    const target = g.target([color, normal], null, { layer: i }); g.setTarget(target); g.blend('none');
    const t = l.tint ?? [1, 1, 1]; mixer!.use().t('uCol', tex[0]).t('uNrh', tex[1]).t('uRa', tex[2]).f('uTint', t[0], t[1], t[2]); g.full(mixer!);
    g.freeTarget(target, false); tex.forEach(x => g.freeTexture(x)); if (!--k.uses) { shut(picture); shut(maps); } step?.(++done / n);
  })); } catch (problem) { given = true; g.freeTexture(color); g.freeTexture(normal); for (const k of kept.values()) k.job.then(list => list.forEach(shut), () => {}); throw problem; }
  g.mips(color); g.mips(normal);
  return { color, normal };
}
