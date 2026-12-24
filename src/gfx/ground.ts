import { fetchImage } from '../shared/files.ts';
import type { Device, Program, Tex } from './gl.ts';
import { FULL_VERTEX, HEAD } from './glsl.ts';
import type { GroundLook } from './places.ts';

let mixer: Program | null = null;
/** Packs a place's ground materials into two picture stacks: colour + height, and bumps + roughness + shade. */
export async function loadLayers(g: Device, look: GroundLook, size: number, step?: (done: number) => void): Promise<{ color: Tex; normal: Tex }> {
  mixer ??= g.program('ground:pack', FULL_VERTEX, `${HEAD}in vec2 vUV; layout(location = 0) out vec4 a; layout(location = 1) out vec4 b; uniform sampler2D uCol, uNrh, uRa; uniform vec3 uTint;
void main() { vec4 n = texture(uNrh, vUV), r = texture(uRa, vUV); a = vec4(texture(uCol, vUV).rgb * uTint, n.b); b = vec4(n.rg, r.rg); }`);
  const n = look.layers.length;
  const color = g.texture({ kind: 'array', width: size, height: size, depth: n, format: 'srgb8a', levels: 0, filter: 'mip', wrap: 'repeat', aniso: 8, name: 'ground colour' });
  const normal = g.texture({ kind: 'array', width: size, height: size, depth: n, format: 'rgba8', levels: 0, filter: 'mip', wrap: 'repeat', aniso: 8, name: 'ground bumps' });
  let done = 0;
  await Promise.all(look.layers.map(async (l, i) => {
    const pictures = await Promise.all(['_col.webp', '_nrh.jpg', '_ra.jpg'].map(e => fetchImage(`ground/${l.name}${e}`)));
    const tex = pictures.map((p, k) => { const t = g.texture({ width: p.width, height: p.height, format: k === 0 ? 'srgb8a' : 'rgba8', levels: 0, filter: 'mip', wrap: 'repeat' }); g.upload(t, p); g.mips(t); p.close(); return t; });
    const target = g.target([color, normal], null, { layer: i }); g.setTarget(target); g.blend('none');
    const t = l.tint ?? [1, 1, 1]; mixer!.use().t('uCol', tex[0]).t('uNrh', tex[1]).t('uRa', tex[2]).f('uTint', t[0], t[1], t[2]); g.full(mixer!);
    g.freeTarget(target, false); tex.forEach(x => g.freeTexture(x)); step?.(++done / n);
  }));
  g.mips(color); g.mips(normal);
  return { color, normal };
}
