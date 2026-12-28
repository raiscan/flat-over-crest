/**
 * How fine a picture is on the thing that wears it. Some bushes had four points on every millimetre: that weighs as much as a mountain and nobody ever saw it, because nothing grows nearer than 4.5 m to the middle of a road,
 * where one point of a 4K screen is 2.5 mm wide. So the models themselves say how large their pictures have to be, and new ones get the right size without anybody thinking of it.
 * A picture gets just as many points as that takes, in steps of 64: only ever halving it would keep up to four times as many.
 */
import { parseGLB, type Part } from '../src/gfx/glb.ts';
import { pointsOf, underWheels, type AirLook, type GroundLook } from '../src/gfx/roads.ts';
import { byNight, NIGHT_POINTS } from '../src/gfx/sky.ts';
import { SPECIES, type Species } from '../src/stage/species.ts';

/** so many millimetres one point may cover: as much as a point of a 4K screen does from 3.7 m away */
export const SHARP = 2;
/** and so many on a plant or stone no taller than a metre. Those stand right at the edge of the road, and somebody who stops beside the heather sees every flower */
export const LOW = 1.2;

/** beside a road one point of the ground may cover so many millimetres: as many as on the coarsest road */
export const BESIDE = 4;
/**
 * How many points along its side each ground needs. What the wheels run on lies right under the lens on the bumper: it has as many as the game draws it with. The others lie beside the road,
 * and there one that repeats every two metres needs fewer than one that repeats every four. In steps of 128, for whoever repeats it least often.
 */
export function grounds(looks: Pick<GroundLook, 'layers'>[]): Map<string, number> {
  const out = new Map<string, number>(); for (const { layers } of looks) layers.forEach((l, i) => out.set(l.name, Math.max(out.get(l.name) ?? 0, underWheels(l, i) ? pointsOf(l.name) : Math.min(pointsOf(l.name), Math.ceil(l.size * 1000 / BESIDE / 128) * 128)))); return out;
}

/** skies that only ever lie behind strong northern lights or stars of our own, and how many points the game shows of them */
export function skies(looks: Pick<AirLook, 'sky' | 'aurora' | 'stars'>[]): Map<string, number> { const day = new Set(looks.filter(l => !byNight(l)).map(l => l.sky)); return new Map(looks.filter(l => !day.has(l.sky)).map(l => [l.sky, NIGHT_POINTS])); }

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

/** what the builders of the roads put down by hand, larger than the woods of its place have it: names that begin like this, and how many times as large as their model they get */
const BY_HAND: Readonly<Record<string, number>> = { wall_: 1.3, cliff_grey: 1.05, basalt_wall: 1.25, lava_moss: 1.4, termite: 1.2, thrift: 1.8, ash: 1.2, bamboo: 1.15, sakura_spread: 1.14, sakura_weep: 1.24 };
/**
 * How many times as large as its model each plant and stone may stand beside a road. The woods of the places say it, and src/stage/scatter.ts makes some stones a quarter larger still, some ferns and heather a tenth.
 * test/stage/checks.ts looks on every road whether it holds.
 */
export function grown(kinds: Iterable<string> = []): Map<string, number> {
  const out = new Map<string, number>(), more: Record<string, number> = { rock: 1.25, fern: 1.1, heath: 1.1 }, put = (kind: string, large: number) => out.set(kind, Math.max(out.get(kind) ?? 1, large));
  for (const woods of Object.values(SPECIES)) for (const [list, trees] of Object.entries(woods) as [string, Species[]][]) for (const s of trees) put(s.kind, s.scale[1] * (more[list] ?? 1));
  for (const kind of new Set([...out.keys(), ...kinds])) for (const [start, large] of Object.entries(BY_HAND)) if (kind.startsWith(start)) put(kind, large); return out;
}

/** how many points along its longer side each picture of plants, stones and animals needs, if that is fewer than it has. Whoever wears it largest decides. `same`: a file that is only another name for one; `large`: how large each plant and stone may stand, see `grown` */
export function needed(all: string[], read: (f: string) => Uint8Array, sizeOf: (f: string) => [number, number], same: Record<string, string> = {}, large?: ReadonlyMap<string, number>): Map<string, number> {
  const has = new Set(all), table = (f: string) => JSON.parse(new TextDecoder().decode(read(f))), shares = new Map<string, number>();
  const rocks = has.has('rocks/rocks.json') ? table('rocks/rocks.json') as Record<string, { file?: string; textures: Record<string, string> }> : {}, size = large ?? grown(Object.keys(rocks));
  const model = (f: string) => { const b = read(f); return parseGLB(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer); };
  const wear = (parts: Part[], pictures: string[], larger = 1) => { const share = onAMetre(parts) / larger ** 2; if (share) for (const g of pictures) if (has.has(g)) { const f = same[g] ?? g; shares.set(f, Math.min(share, shares.get(f) ?? Infinity)); } };
  /** how many times as fine as its model: as large as it stands there, and finer still where it is low */ const close = (parts: Part[], large = 1) => { let top = 0; for (const { position: p } of parts) for (let i = 1; i < p.length; i += 3) top = Math.max(top, p[i]); return top * large > 1 ? large : large * SHARP / LOW; };
  if (has.has('plants/plants.json')) for (const v of table('plants/plants.json').variants as { name: string; file: string; materials: Record<string, Record<string, string>> }[]) if (has.has('plants/' + v.file)) {
    const near = model('plants/' + v.file).find(n => n.name === 'lod0')?.parts ?? [], as = close(near, size.get(v.name)); for (const [name, pictures] of Object.entries(v.materials)) wear(near.filter(p => (p.material === 'leaf') === (name === 'leaf')), Object.values(pictures).map(f => 'plants/' + f), as);
  }
  for (const [kind, r] of Object.entries(rocks)) if (r.file && has.has('rocks/' + r.file)) { const nodes = model('rocks/' + r.file), near = (nodes.find(n => n.name === 'lod0') ? nodes.filter(n => n.name === 'lod0') : nodes).flatMap(n => n.parts); wear(near, Object.values(r.textures).map(f => 'rocks/' + f), close(near, size.get(kind))); }
  for (const f of all) if (/^animals\/.*\.glb$/.test(f)) wear(model(f).flatMap(n => n.parts), ['_col.webp', '_nrm.jpg', '_mat.jpg'].map(e => f.replace(/\.glb$/, e)));
  const out = new Map<string, number>(); for (const [f, share] of shares) { const [w, h] = sizeOf(f), long = Math.max(w, h), fit = Math.max(128, Math.ceil(long / (SHARP / 1000 * Math.sqrt(share * w * h)) / 64) * 64); if (fit < long) out.set(f, fit); } return out;
}
