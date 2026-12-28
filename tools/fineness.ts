/**
 * How fine a picture is on the thing that wears it. Some bushes had four points on every millimetre: that weighs as much as a mountain and nobody ever saw it, because nothing grows nearer than 4.5 m to the middle of a road,
 * where one point of a 4K screen is 2.5 mm wide. So the models themselves say how large their pictures have to be, and new ones get the right size without anybody thinking of it.
 * A picture gets just as many points as that takes, in steps of 64: only ever halving it would keep up to four times as many.
 */
import { parseGLB, type Part } from '../src/gfx/glb.ts';
import { GROUND_POINTS, type AirLook, type GroundLook } from '../src/gfx/roads.ts';
import { byNight, NIGHT_POINTS } from '../src/gfx/sky.ts';

/** so many millimetres one point may cover: as much as a point of a 4K screen does from 3.7 m away */
export const SHARP = 2;

/** On a road one point of the ground may cover so many millimetres. With as many points for every road, one that repeats every four metres gets points of four, one that repeats every two gets points of two: it need not be that much finer than the others */
export const ROAD = 3;
/** beside it: as many as on the coarsest road */
export const BESIDE = 4;
/**
 * How many points along its side each ground needs: one that repeats every two metres needs fewer than one that repeats every four. The first three of a place lie on its road, right under the lens on the bumper,
 * the others beside it. In steps of 128, for whoever repeats it least often, and never more than the game draws them with.
 */
export function grounds(looks: Pick<GroundLook, 'layers'>[]): Map<string, number> {
  const out = new Map<string, number>(); for (const { layers } of looks) layers.forEach((l, i) => out.set(l.name, Math.max(out.get(l.name) ?? 0, Math.min(GROUND_POINTS, Math.ceil(l.size * 1000 / (i < 3 ? ROAD : BESIDE) / 128) * 128)))); return out;
}

/** skies that only ever lie behind strong northern lights, and how many points the game shows of them */
export function skies(looks: Pick<AirLook, 'sky' | 'aurora'>[]): Map<string, number> { const day = new Set(looks.filter(l => !byNight(l)).map(l => l.sky)); return new Map(looks.filter(l => !day.has(l.sky)).map(l => [l.sky, NIGHT_POINTS])); }

/** which part of the picture lies on a square metre of these parts, in the middle of their surface */
export function onAMetre(parts: Pick<Part, 'position' | 'uv' | 'index'>[]): number {
  const all: [number, number][] = []; let surface = 0;
  for (const { position: p, uv, index } of parts) if (uv) for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]], side = (q: number, j: number) => p[q * 3 + j] - p[a * 3 + j], along = (q: number, j: number) => uv[q * 2 + j] - uv[a * 2 + j];
    const large = Math.hypot(side(b, 1) * side(c, 2) - side(b, 2) * side(c, 1), side(b, 2) * side(c, 0) - side(b, 0) * side(c, 2), side(b, 0) * side(c, 1) - side(b, 1) * side(c, 0)) / 2;
    if (large > 0) { all.push([Math.abs(along(b, 0) * along(c, 1) - along(b, 1) * along(c, 0)) / 2 / large, large]); surface += large; }
  }
  all.sort((a, b) => a[0] - b[0]); let so = 0; for (const [share, large] of all) if ((so += large) >= surface / 2) return share; return 0;
}

/** how many points along its longer side each picture of plants, stones and animals needs, if that is fewer than it has. Whoever wears it largest decides. `same`: a file that is only another name for one */
export function needed(all: string[], read: (f: string) => Uint8Array, sizeOf: (f: string) => [number, number], same: Record<string, string> = {}): Map<string, number> {
  const has = new Set(all), table = (f: string) => JSON.parse(new TextDecoder().decode(read(f))), shares = new Map<string, number>();
  const model = (f: string) => { const b = read(f); return parseGLB(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer); };
  const wear = (parts: Part[], pictures: string[], larger = 1) => { const share = onAMetre(parts) / larger ** 2; if (share) for (const g of pictures) if (has.has(g)) { const f = same[g] ?? g; shares.set(f, Math.min(share, shares.get(f) ?? Infinity)); } };
  if (has.has('plants/plants.json')) for (const v of table('plants/plants.json').variants as { file: string; scaleRange?: [number, number]; materials: Record<string, Record<string, string>> }[]) if (has.has('plants/' + v.file)) {
    const near = model('plants/' + v.file).find(n => n.name === 'lod0')?.parts ?? []; for (const [name, pictures] of Object.entries(v.materials)) wear(near.filter(p => (p.material === 'leaf') === (name === 'leaf')), Object.values(pictures).map(f => 'plants/' + f), v.scaleRange?.[1]);
  }
  if (has.has('rocks/rocks.json')) for (const r of Object.values(table('rocks/rocks.json')) as { file?: string; textures: Record<string, string> }[]) if (r.file && has.has('rocks/' + r.file)) { const nodes = model('rocks/' + r.file); wear((nodes.find(n => n.name === 'lod0') ? nodes.filter(n => n.name === 'lod0') : nodes).flatMap(n => n.parts), Object.values(r.textures).map(f => 'rocks/' + f)); }
  for (const f of all) if (/^animals\/.*\.glb$/.test(f)) wear(model(f).flatMap(n => n.parts), ['_col.webp', '_nrm.jpg', '_mat.jpg'].map(e => f.replace(/\.glb$/, e)));
  const out = new Map<string, number>(); for (const [f, share] of shares) { const [w, h] = sizeOf(f), long = Math.max(w, h), fit = Math.max(128, Math.ceil(long / (SHARP / 1000 * Math.sqrt(share * w * h)) / 64) * 64); if (fit < long) out.set(f, fit); } return out;
}
