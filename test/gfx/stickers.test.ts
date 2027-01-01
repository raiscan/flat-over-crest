import { expect, test } from 'bun:test';
import { WRAPS, type CarId } from '../../src/contracts.ts';
import { parseGLB, type Node } from '../../src/gfx/glb.ts';
import { cross, deal, measure, onPlate, type Body, type Spot } from '../../src/gfx/wrap.ts';
import { HERO, OUTLINE, SCATTERED, apart, isScattered, tones, type RGB, type Tone } from '../../src/shared/stickers.ts';

const DIR = `${import.meta.dir}/../../assets/car/`, HERE: CarId[] = ['vesper', 'tarn', 'rattlebag', 'trophee', 'givre', 'bousculade', 'dorata', 'pietrisco', 'soprabito', 'fubuki', 'treeline', 'oni', 'foldaway', 'tentpeg', 'bock', 'luggage', 'blur', 'passe', 'curvy', 'cattlegrid', 'shortcrust', 'boxroom', 'chaperone', 'highc', 'sbuffo', 'dressrehearsal', 'snowbun', 'quickmarch', 'feedbag',];
type Plate = { name: string; u: number; v: number; width: number; height: number; angle: number };
/** the panel is a good deal wider than the digits, less so round the large ones on the roof. On the car the print shows how far it goes; here nobody reads it */
const onPanel = (plates: Plate[], u: number, v: number, rim = 0) => plates.some(q => onPlate([q], u, v, (q.width > 0.07 ? 1.35 : 1.9) - rim));
/** some tools count v from the bottom. On the car the print shows which do; these count from the top */
const FROM_TOP: CarId[] = ['sidekick', 'cricket', 'soletrader', 'potato', 'tarn', 'rattlebag', 'dorata', 'pietrisco', 'soprabito', 'midge', 'gale', 'peregrine', 'blur', 'passe', 'curvy', 'foldaway', 'cattlegrid', 'shortcrust', 'tentpeg', 'luggage', 'boxroom', 'treeline', 'chaperone', 'highc', 'sbuffo', 'givre', 'bousculade', 'dressrehearsal', 'snowbun', 'quickmarch', 'feedbag',];
async function car(id: CarId) {
  const nodes: Node[] = parseGLB(await Bun.file(`${DIR}${id}/car_lod2.glb`).arrayBuffer()); for (const n of nodes) n.name = n.name.replace(/\.\d{3}$/, '');
  const plates = (await Bun.file(`${DIR}${id}/tex/number.json`).json() as Plate[]).map(q => FROM_TOP.includes(id) ? q : { ...q, v: 1 - q.v, angle: -q.angle }); return { nodes, plates, taken: (u: number, v: number) => onPanel(plates, u, v) ? 2 : 0 };
}
/** the middles of all painted triangles that carry a plate (but for its rim: `measure` looks every 2 cm), and which way they face */
function plated(nodes: Node[], plates: Plate[]) {
  const out: { at: number[]; face: RGB }[] = [];
  for (const n of nodes) for (const p of n.parts) if (p.material === 'paint' && p.uv) for (let i = 0; i < p.index.length; i += 3) {
    const k = [0, 1, 2].map(j => p.index[i + j]!), v = k.map(o => [0, 1, 2].map(m => p.position[o * 3 + m]! + n.translation[m]!)), uv = [0, 1].map(m => k.reduce((s, o) => s + p.uv![o * 2 + m]! / 3, 0)); if (!onPanel(plates, uv[0]!, uv[1]!, 0.15)) continue;
    const N = cross(v[1]!.map((x, m) => x - v[0]![m]!), v[2]!.map((x, m) => x - v[0]![m]!)), l = Math.hypot(...N) || 1; out.push({ at: [0, 1, 2].map(m => (v[0]![m]! + v[1]![m]! + v[2]![m]!) / 3), face: N.map(x => x / l) as RGB });
  }
  return out;
}

const far = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((v, m) => v - b[m]!));
/** whether a giant with this outline lies over a point; on the left side it is a reflection */
const covers = (s: Spot, rows: (typeof OUTLINE)['stars'], at: readonly number[]) => {
  const d = at.map((v, m) => (v - s.at[m]!) / s.size * 218), dot = (a: RGB) => a[0] * d[0]! + a[1] * d[1]! + a[2] * d[2]!, k = (100 - dot(s.up)) / 20, one = rows[Math.floor(k)], two = rows[Math.ceil(k)], x = dot(cross(s.up, s.out)) * (s.at[0] < 0 ? -1 : 1);
  return !!one && !!two && Math.abs(dot(s.out)) < 50 && x > (one[0] + two[0]) / 2 + 5 && x < (one[1] + two[1]) / 2 - 5;
};
function checkPlates(heroes: Spot[], spots: Spot[], outline: (typeof OUTLINE)['stars'], panels: ReturnType<typeof plated>) {
  for (const s of [...heroes, ...spots]) for (const { at, face } of panels) {
    if (face[0] * s.out[0] + face[1] * s.out[1] + face[2] * s.out[2] <= .5) continue;
    expect(heroes.includes(s) ? covers(s, outline, at) : far(at, s.at) < s.size * .45).toBe(false);
  }
}
for (const id of HERE) test(`${id}: giants on bonnet, roof, rear sides and tail for every set, a few between them, the same places every time and none on a start number`, async () => {
  const { nodes, plates, taken } = await car(id), a: Body = measure(nodes, taken), again: Body = measure((await car(id)).nodes, taken), panels = plated(nodes, plates); expect({ ...again, places: 0 }).toEqual({ ...a, places: 0 }); expect(panels.length).toBeGreaterThan(0);
  for (const set of WRAPS) if (isScattered(set)) {
    const { heroes, spots, off } = a.places(set), all = [...heroes, ...spots]; expect(again.places(set)).toEqual(a.places(set)); expect(off).toEqual([]); // here is no lettering that could come off
    // one to be read from the front, one on the roof and up to four on tail and boot lid for whoever comes from behind, and one on each rear side, the same on both
    const [bonnet, roof, right, left, ...tail] = heroes; expect(bonnet!.size).toBeGreaterThan(0.4); expect(bonnet!.at[0]).toBe(0); expect(bonnet!.at[2]).toBeLessThan(set === 'dust' ? -0.6 : -1) /* the shield is widest at its foot: on a long narrow bonnet it sits farther back */; expect(bonnet!.up[2]).toBeGreaterThan(0.9);
    expect(roof!.size).toBeGreaterThan(0.25); expect(roof!.at[1]).toBeGreaterThan(1.1); expect(roof!.up[2]).toBeLessThan(-0.9); expect(right!.size).toBeGreaterThan(0.4); expect(right!.at[0]).toBeGreaterThan(0.6); expect(right!.at[2]).toBeGreaterThan(0.2);
    for (const k of ['at', 'out', 'up'] as const) expect([-left![k][0], left![k][1], left![k][2]]).toEqual([...right![k]]); expect(tail.length).toBeGreaterThan(0); expect(tail.length).toBeLessThan(5); for (const s of tail) { expect(s.at[2]).toBeGreaterThan(1.4); expect(s.size).toBeGreaterThan(0.25); }
    expect(spots.length).toBeGreaterThanOrEqual(6); expect(all.length).toBeLessThanOrEqual(24); for (const s of spots) expect(s.size).toBeLessThanOrEqual(0.3);
    all.forEach((s, i) => { for (const t of all.slice(0, i)) expect(far(s.at, t.at)).toBeGreaterThan((s.size + t.size) * 0.46); });
    for (const s of all) {
      for (const v of [...s.at, ...s.out, ...s.up]) expect(Number.isFinite(v)).toBe(true); expect(Math.abs(s.out[0] * s.up[0] + s.out[1] * s.up[1] + s.out[2] * s.up[2])).toBeLessThan(0.01); if (Math.abs(s.out[0]) > 0.7) expect(s.up[1]).toBeGreaterThan(0.5);
    }
    checkPlates(heroes, spots, OUTLINE[set], panels);
    for (const flank of [1, -1]) expect(all.filter(s => s.out[0] * flank > 0.6).length).toBeGreaterThan(2);
    const many = SCATTERED[set].length, pick = deal(spots, many, HERO[set]); expect(HERO[set]).toBeLessThan(many); expect(pick).not.toContain(HERO[set]); expect(new Set(pick).size).toBe(many - 1);
  }
  const eyes = a.places('shark').heroes; expect(eyes.length).toBe(2); expect(eyes[0]!.at[0]).toBeCloseTo(-eyes[1]!.at[0], 6); for (const e of eyes) { expect(e.at[2]).toBeLessThan(0); expect(e.size).toBeGreaterThan(0.4); expect(e.up[1]).toBeGreaterThan(0.2); }
}, 20000);

test('the narrow panels and the two different sides of the sidecar have room for each picture', async () => {
  for (const id of ['sidekick', 'cricket', 'bull', 'soletrader', 'potato'] as const) {
    const { nodes, plates } = await car(id), panels = plated(nodes, plates);
    const body = measure(nodes, (u, v) => onPlate(plates, u, v, 1.3) ? 2 : 0);
    expect(body.wing, id).toBeGreaterThan(0);
    const eyes = body.places('shark').heroes;
    expect(eyes.length, id).toBe(2);
    if (id === 'sidekick') expect(eyes[0].at[0]).not.toBeCloseTo(-eyes[1].at[0], 2);
    for (const set of WRAPS) if (isScattered(set)) {
      const { heroes, spots } = body.places(set), many = SCATTERED[set].length;
      expect(heroes.length, id + ' ' + set).toBeGreaterThan(0);
      expect(heroes.length + spots.length).toBeLessThanOrEqual(24);
      checkPlates(heroes, spots, OUTLINE[set], panels);
      expect(new Set(deal(spots, many, HERO[set])).size, id + ' ' + set).toBe(many - 1);
    }
  }
}, 20000);

test('a sign on the bonnet comes off for a giant, one on the side stays, and small stickers keep away from both', async () => {
  const { nodes } = await car('vesper'), { heroes, spots, off } = measure(nodes, () => 1).places('stars'); // lettering everywhere
  expect(heroes.length).toBeGreaterThan(1); for (const s of heroes) expect(Math.abs(s.out[0])).toBeLessThan(0.6); expect(spots).toEqual([]);
  expect(off.length).toBeGreaterThan(0); for (const [u0, v0, u1, v1] of off) { expect(u1).toBeGreaterThan(u0); expect(v1).toBeGreaterThan(v0); }
}, 20000);

test('the shark clears the signs off its mouth and leaves those on the tail', async () => {
  const { nodes } = await car('fubuki'), ends = [new Set<number>(), new Set<number>()], cell = (u: number, v: number) => Math.floor(v * 128) * 128 + Math.floor(u * 128); // the paint of both bumpers, on the texture
  for (const n of nodes) for (const p of n.parts) if (p.material === 'paint' && p.uv) for (let i = 0; i < p.position.length / 3; i++) { const z = p.position[i * 3 + 2]! + n.translation[2]!, y = p.position[i * 3 + 1]! + n.translation[1]!; if (y < 0.65 && Math.abs(z) > 1.9) ends[z < 0 ? 0 : 1]!.add(cell(p.uv[i * 2]!, p.uv[i * 2 + 1]!)); }
  const { off } = measure(nodes, (u, v) => ends.some(e => e.has(cell(u, v))) ? 1 : 0).places('shark'), gone = ends.map(e => [...e].filter(k => off.some(([u0, v0, u1, v1]) => { const u = (k % 128 + 0.5) / 128, v = (Math.floor(k / 128) + 0.5) / 128; return u > u0 && u < u1 && v > v0 && v < v1; })).length);
  expect(gone[0]).toBeGreaterThan(10); expect(gone[1]).toBe(0);
}, 20000);

test('the outlines are those of the giants: within the cell, and as wide as it somewhere', () => {
  for (const rows of Object.values(OUTLINE)) { expect(rows.length).toBe(11); const has = rows.filter(r => r !== null); expect(has.length).toBeGreaterThan(6); for (const [l, r] of has) { expect(l).toBeGreaterThanOrEqual(-109); expect(r).toBeLessThanOrEqual(109); expect(r).toBeGreaterThan(l); } expect(Math.max(...has.map(r => r[1])) - Math.min(...has.map(r => r[0]))).toBeGreaterThan(120); }
});

test('three colours that are alike still make a pattern one can see', () => {
  const t = (r: number, g: number, b: number, shine = 0): Tone => ({ rgb: [r, g, b], shine }), white = t(0.9, 0.88, 0.84), black = t(0.01, 0.01, 0.01), red = t(0.5, 0.02, 0.02), gold = t(0.9, 0.6, 0.2, 1);
  for (const all of [[white, white, white], [black, black, black], [red, red, red], [gold, gold, gold], [white, black, white], [red, red, black], [white, t(0.86, 0.86, 0.86), red]]) {
    const [a, b, c] = tones(all[0]!, all[1]!, all[2]!); expect(a).toEqual(all[0]!); expect(apart(a, b)).toBeGreaterThan(0.3); expect(apart(a, c)).toBeGreaterThan(0.3); expect(apart(b, c)).toBeGreaterThan(0.3);
  }
  expect(tones(white, red, black)).toEqual([white, red, black]); // and what the player chose stays whenever it can
});

/** The number has to be visible even over the rubbing strips. Shoot through the paint from the side.
 * First find its height and station from the chart, then the outside trim at that height and station. */
const atTriangle = (a: Float32Array, stride: number, i: number, j: number, k: number, x: number, y: number, plane = stride - 2) => {
  const start = (t: number) => t * stride + plane;
  const u = start(i), v = start(j), w = start(k);
  const bx = a[v] - a[u], by = a[v + 1] - a[u + 1], cx = a[w] - a[u], cy = a[w + 1] - a[u + 1];
  const det = bx * cy - by * cx;
  if (Math.abs(det) < 1e-10) return;
  const b = ((x - a[u]) * cy - (y - a[u + 1]) * cx) / det, c = ((y - a[u + 1]) * bx - (x - a[u]) * by) / det;
  if (b >= 0 && c >= 0 && b + c <= 1) return (p: Float32Array, axis: number) => (1 - b - c) * p[3 * i + axis] + b * p[3 * j + axis] + c * p[3 * k + axis];
};

for (const id of ['chaperone', 'pietrisco', 'soprabito', 'highc', 'sbuffo', 'givre', 'bousculade', 'rattlebag', 'blur', 'passe', 'curvy', 'foldaway', 'cattlegrid', 'shortcrust', 'tentpeg', 'luggage', 'boxroom', 'treeline', 'dressrehearsal', 'snowbun', 'quickmarch', 'feedbag'] as const) test(`${id}: both door numbers clear the trim at every distance`, async () => {
  const plates = await Bun.file(`${DIR}${id}/tex/number.json`).json() as Plate[];
  for (const file of ['car', 'car_lod1', 'car_lod2']) {
    const nodes = parseGLB(await Bun.file(`${DIR}${id}/${file}.glb`).arrayBuffer());
    const trim = nodes.flatMap(n => n.parts.filter(p => p.material === 'trim').map(p => ({ p, at: n.translation })));
    for (const side of [-1, 1]) {
      const plate = plates.find(p => p.name === (side < 0 ? 'door_left' : 'door_right'))!;
      const door = nodes.find(n => n.name === (side < 0 ? 'door_FL' : 'door_FR'))!, paint = door.parts.find(p => p.material === 'paint')!;
      for (const row of [-.44, 0, .44]) {
        const { index: ix, position } = paint;
        let hit = false;
        for (let t = 0; t < ix.length; t += 3) {
          const sample = atTriangle(paint.uv!, 2, ix[t], ix[t + 1], ix[t + 2], plate.u, plate.v + row * plate.height);
          if (!sample) continue;
          const [x, y, z] = door.translation.map((origin, i) => origin + sample(position, i));
          for (const { p, at } of trim) for (let j = 0; j < p.index.length; j += 3) {
            const depth = atTriangle(p.position, 3, p.index[j], p.index[j + 1], p.index[j + 2], y - at[1], z - at[2]);
            if (depth) expect(side * (depth(p.position, 0) + at[0] - x), file + ' ' + plate.name).toBeLessThan(.001);
          }
          hit = true; break;
        }
        expect(hit).toBe(true);
      }
    }
  }
});

for (const id of ['treeline', 'snowbun', 'pietrisco', 'bousculade', 'rattlebag', 'givre', 'sbuffo', 'cattlegrid', 'shortcrust', 'tentpeg', 'boxroom', 'feedbag', 'curvy'] as const) test(`${id}: the extra lights leave the registration legible`, async () => {
  for (const file of ['car', 'car_lod1', 'car_lod2']) {
    const nodes = parseGLB(await Bun.file(DIR + id + '/' + file + '.glb').arrayBuffer());
    const bumper = nodes.find(n => n.name === 'bumper_F')!, plate = bumper.parts.find(p => p.material === 'plate')!;
    const lamps = nodes.find(n => n.name === 'lamp_pod')!;
    const edge = (i: number) => plate.position.filter((_, k) => k % 3 === i);
    const mid = (i: number) => bumper.translation[i] + (Math.min(...edge(i)) + Math.max(...edge(i))) / 2 - lamps.translation[i];
    const x = mid(0), y = mid(1), z = mid(2);
    // Look straight at the letters, over the full width used by the painter.
    for (const part of lamps.parts) {
      const { index, position } = part;
      for (let t = 0; t < index.length; t += 3) for (const row of [-.024, 0, .024]) for (let i = -8; i <= 8; i++) {
        const hit = atTriangle(position, 3, index[t], index[t + 1], index[t + 2], x + i * .02, y + row, 0);
        if (hit) expect(hit(position, 2), file).toBeGreaterThan(z);
      }
    }
  }
});
