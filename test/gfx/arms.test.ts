import { expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { CAR_SPEC, ALL_CARS, type CarId } from '../../src/contracts.ts';
import { special } from '../../src/shared/shed.ts';
import { type Arms, follow, giveArms, hold, pieces } from '../../src/gfx/arms.ts';
import { type Node, parseGLB } from '../../src/gfx/glb.ts';
import { steering } from '../../src/sim/tuning.ts';
import { Cabin } from '../../src/gfx/people/cabin.ts';
import { measureCabin } from '../../src/gfx/people/seats.ts';
import { CUFF, Cut, Panel, Piece, bind, stride } from '../../src/gfx/people/cut.ts';
import { body } from '../../src/gfx/people/body.ts';
import { driving } from '../../src/gfx/people/steering.ts';

type V = [number, number, number];
const read = (id: CarId, level: string): Node[] | null => { const file = `assets/car/${id}/${level}.glb`; if (!existsSync(file)) return null; const b = readFileSync(file), nodes = parseGLB(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); for (const n of nodes) n.name = n.name.replace(/\.\d+$/, ''); return nodes; };
const turned = (q: ArrayLike<number>, [x, y, z]: V): V => { const [a, b, c, w] = [q[0], q[1], q[2], q[3]], t: V = [2 * (b * z - c * y), 2 * (c * x - a * z), 2 * (a * y - b * x)]; return [x + w * t[0] + b * t[2] - c * t[1], y + w * t[1] + c * t[0] - a * t[2], z + w * t[2] + a * t[1] - b * t[0]]; };
const plus = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], far = (a: ArrayLike<number>, b: ArrayLike<number>) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** shoulder, elbow, wrist and grip of one side for a turn of the wheel in degrees */
const arm = (a: Arms, side: 0 | 1, degrees: number) => { const p = hold(a, degrees * Math.PI / 180, [0, 0, 0, 1]), u = p[side * 3], l = p[side * 3 + 1], g = p[side * 3 + 2]; return { shoulder: u.at, elbow: plus(u.at, turned(u.q, [a.upper, 0, 0])), other: plus(l.at, turned(l.q, [a.lower, 0, 0])), wrist: l.at, grip: g.at, all: p }; };
const TURNS = Array.from({ length: 187 }, (_, i) => i * 4 - 372), cars = ALL_CARS.filter(id => !special(id) && existsSync(`assets/car/${id}/car.glb`));

test('there are cars to look at', () => { expect(cars.length).toBeGreaterThan(10); });

for (const id of cars) test(`${id}: arms from the shoulder to the rim, however far the wheel turns`, () => {
  const nodes = read(id, 'car')!, a = giveArms(measureCabin(nodes, id), id)!; expect(a).not.toBeNull(); expect(a.sides.length).toBe(2);
  const hub = a.hub, out = a.frame[2], was: (V | null)[] = [null, null];
  for (const turn of TURNS) {
    const both = ([0, 1] as const).map(s => arm(a, s, turn));
    both.forEach((p, s) => {
      const side = s ? -1 : 1, home = a.sides[s].shoulder, d: V = [p.grip[0] - hub[0], p.grip[1] - hub[1], p.grip[2] - hub[2]], up = d[0] * out[0] + d[1] * out[1] + d[2] * out[2], r = Math.hypot(...d);
      expect(far(p.elbow, p.other)).toBeLessThan(1e-4); // upper arm and forearm meet
      expect(Math.abs(up)).toBeLessThan(1e-4); expect(r).toBeGreaterThan(Math.min(...a.rim) - 1e-3); expect(r).toBeLessThan(Math.max(...a.rim) + 1e-3); // the glove is on the rim
      expect(far(p.shoulder, home)).toBeLessThan(0.115); // the shoulder stays with the body
      expect((p.elbow[0] - a.hip[0]) * side).toBeLessThan(a.door + 0.012); // not through the door
      expect(Math.max((p.elbow[0] - a.hip[0]) * side - 0.18, a.hip[2] - p.elbow[2] - 0.18)).toBeGreaterThan(0); // beside the belly or in front of it: half a belly and half an arm
      expect(far(p.elbow, CAR_SPEC[id].eye)).toBeGreaterThan(0.2);
      if (was[s]) expect(far(p.wrist, was[s]!)).toBeLessThan(0.03); was[s] = p.wrist; // never a jump
      for (const x of p.all) { expect(Math.abs(Math.hypot(...x.q) - 1)).toBeLessThan(1e-4); expect(x.at.every(Number.isFinite)).toBe(true); }
    });
    const [r, l] = both; for (const [p, q] of [[r.wrist, l.wrist], [r.elbow, l.elbow], [r.grip, l.grip]] as const) expect(far(p, q)).toBeGreaterThan(0.15); // no crossing
  }
});

for (const id of cars) test(`${id}: every distance has the same steering marks and the old sleeves are gone`, () => {
  let first: Arms | null = null;
  for (const level of ['car', 'car_lod1', 'car_lod2']) {
    const nodes = read(id, level)!; const area = (n?: Node) => { let sum = 0; for (const p of n?.parts ?? []) for (let i = 0; i < p.index.length; i += 3) { const [a, b, c] = [0, 1, 2].map(k => [0, 1, 2].map(x => p.position[p.index[i + k] * 3 + x])), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]); sum += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2; } return sum; };
    const crew = () => nodes.find(n => n.name === 'crew_driver'), before = area(crew()), a = giveArms(measureCabin(nodes, id), id)!;
    expect(a).not.toBeNull();
    expect(nodes.some(n => n.name.startsWith('hands'))).toBe(false);
    expect(area(crew())).toBeLessThan(.97 * before);
    // None of the old driver's black gloves may remain out in front of the visor.
    for (const p of crew()!.parts) if (p.material === 'interior') {
      for (let i = 2; i < p.position.length; i += 3) expect(p.position[i]).toBeGreaterThan(-.32);
    }
    if (id === 'bull' && level !== 'car_lod2') {
      const book = nodes.find(n => n.name === 'crew_codriver')!.parts.find(p => p.material === 'interior')!;
      const lines = pieces(book).list.filter(js => {
        const y = js.map(i => book.position[3*i+1]);
        return Math.min(...y) > .09 && Math.max(...y) < .095 && Math.max(...y) - Math.min(...y) < .002;
      });
      expect(lines).toHaveLength(6);
    }
    const names = nodes.map(n => n.name);
    for (const anchor of ['fit_grip','fit_shoulder','fit_along','fit_wrist']) expect(names.filter(n => n === anchor).length).toBe(1);
    const cabin = new Cabin(id, nodes, []), pose = hold(a, .5, straight);
    cabin.arrange(a, pose, straight);
    for (const k of [1,2,6,7,12,13]) {
      const p = cabin.pilot.pins[k];
      for (const list of [p.at,p.q]) expect(list.every(Number.isFinite)).toBe(true);
      expect(p.stretch).toBeGreaterThan(0);
    }
    expect(cabin.pilot.pins[13].at).toEqual(pose[2].at);
    expect(cabin.pilot.pins[12].at).toEqual(pose[5].at);
    expect(nodes.filter(n => n.parts.length).length).toBeLessThanOrEqual(62); // the table of the parts has 64 rows
    if (!first) first = a; else for (let s = 0; s < 2; s++) { expect(far(a.sides[s].shoulder, first.sides[s].shoulder)).toBeLessThan(0.16); expect(Math.abs(a.sides[s].angle - first.sides[s].angle)).toBeLessThan(0.35); }
  }
});

for (const id of [
  'bousculade', 'tentpeg', 'quickmarch', 'chaperone', 'blur', 'passe', 'curvy', 'treeline',
  'boxroom', 'luggage', 'shortcrust', 'cattlegrid', 'foldaway', 'feedbag',
  'rattlebag', 'givre', 'sbuffo', 'highc', 'pietrisco', 'soprabito',
] as const) test(`${id}: the driver's sleeve stays inside the door through both locks`, () => {
  const nodes = read(id, 'car')!, arms = giveArms(measureCabin(nodes, id), id)!;
  // On the narrow car the outer skin is close to the seat, despite the scoops behind it.
  // In the wide cars look at the lining beside the elbow. It can be seen through the low side window.
  const narrow = id === 'bousculade', panel = nodes.find(n => n.name === (narrow ? 'door_FR' : 'interior'))!;
  const [cx, cy, cz] = panel.translation, [sx, sy, sz] = CAR_SPEC[id].eye;
  let edge = Infinity;
  for (const p of panel.parts) if (p.material === (narrow ? 'paint' : 'interior')) {
    for (let i = 0; i < p.position.length; i += 3) {
      const x = cx + p.position[i], y = cy + p.position[i + 1], z = cz + p.position[i + 2];
      if (narrow || (x > sx + .25 && Math.abs(z - sz) < .24 && Math.abs(y - sy + .4) < .08)) edge = Math.min(edge, x);
    }
  }
  expect(Number.isFinite(edge)).toBe(true);
  expect(sleeveWidth(id,nodes,arms)).toBeLessThan(edge);
});

// Inside faces of the rolled lip, sill tube and tandem tub alongside the driver's elbow.
for (const [id, edge] of [['knucklebone', .513], ['hedgefund', .58], ['halfstep', .375]] as const)
  test(`${id}: neither sleeve sticks through the side of the tub`, () => {
    const nodes = read(id, 'car')!, arms = giveArms(measureCabin(nodes, id), id)!;
    expect(sleeveWidth(id,nodes,arms)).toBeLessThan(edge);
  });

// The same for every machine, against its own paint and glass: how far out the skin is at each height and length, in squares of a centimetre.
test('no sleeve comes out through the skin of any car', () => {
  const H = 420, L = 900, out: string[] = []; // room for a truck
  for (const id of cars) {
    const nodes = read(id, 'car')!, skin = [new Float32Array(H * L), new Float32Array(H * L)];
    for (const n of nodes) if (/^(body|door_|glass)/.test(n.name)) for (const p of n.parts) for (let t = 0; t < p.index.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map(k => { const i = p.index[t + k] * 3; return [p.position[i] + n.translation[0], (p.position[i + 1] + n.translation[1]) * 100, (p.position[i + 2] + n.translation[2]) * 100 + L / 2]; });
      const d = (b[1] - a[1]) * (c[2] - a[2]) - (c[1] - a[1]) * (b[2] - a[2]); if (Math.abs(d) < 1e-5) continue;
      const [y0, z0] = [1, 2].map(k => Math.max(0, Math.floor(Math.min(a[k], b[k], c[k])))), y1 = Math.min(H - 1, Math.max(a[1], b[1], c[1])), z1 = Math.min(L - 1, Math.max(a[2], b[2], c[2]));
      for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
        const e = y + .5 - a[1], f = z + .5 - a[2], u = (e * (c[2] - a[2]) - (c[1] - a[1]) * f) / d, v = ((b[1] - a[1]) * f - e * (b[2] - a[2])) / d; if (u < -.02 || v < -.02 || u + v > 1.02) continue;
        const x = a[0] + u * (b[0] - a[0]) + v * (c[0] - a[0]), side = skin[x > 0 ? 0 : 1], i = y * L + z; side[i] = Math.max(side[i], Math.abs(x));
      }
    }
    const arms = giveArms(measureCabin(nodes, id), id)!; let most = -1;
    eachSleeve(id,nodes,arms,12,(x,y,z) => {
      const row = Math.floor(y*100), at = Math.floor(z*100 + L/2); if (row < 0 || row >= H || at < 0 || at >= L) return;
      const wall = skin[x>0 ? 0 : 1][row*L+at]; if (wall>.2) most = Math.max(most, Math.abs(x)-wall);
    });
    if (most > .002) out.push(`${id}: ${Math.round(most * 1000)} mm`);
  }
  expect(out).toEqual([]);
}, 20000);

/** Check the shared sleeve itself, right out to the folds and cuffs. Follow the bend in people/surface.ts
 * on the card's quantised vertices, with the wheel on both locks and the driver's body upright. */
const cut = new Cut(0); body(cut); driving(cut);
const { vertices, starts, index } = cut.finish(), f = new Float32Array(vertices.buffer), normal = new Int8Array(vertices.buffer);
// First the centre of the last ring of sleeve, then that of the gauntlet where the wrist goes.
function ring(panel: Panel, bone: number, along: number): V {
  const points: V[] = [];
  for (let k=0; k<vertices.length; k+=stride) {
    const j = k/4;
    if (vertices[k+31] !== panel || vertices[k+29] !== bone || Math.abs(f[j+5]-along) > 1e-5) continue;
    if (vertices[k+30] !== 255) throw Error('The wrist must move as one');
    points.push([f[j]-bind[bone][0],f[j+1]-bind[bone][1],f[j+2]-bind[bone][2]]);
  }
  points.pop(); // duplicated seam
  if (points.length < 8) throw Error('Missing cuff');
  return points.reduce((s,p) => plus(s,[p[0]/points.length,p[1]/points.length,p[2]/points.length]), [0,0,0]);
}
const cuffs = [7,2].map((bone,i) => ({ fore: ring(Panel.Sleeve,bone,.587), hand: ring(Panel.Driving,13-i,.139) }));
function fit(cabin: Cabin, held: ReturnType<typeof hold>, i: number) {
  const { pins, width } = cabin.pilot, { fore, hand } = cuffs[i];
  const sleeve = pins[i ? 2 : 7], glove = pins[13-i], wrist = held[i*3+1].at;
  const end = plus(sleeve.at, turned(sleeve.q,[fore[0]*width,fore[1]*sleeve.stretch,fore[2]*width]));
  const cuff = plus(sleeve.at, turned(sleeve.q,[0,-CUFF*sleeve.stretch,0]));
  const start = plus(cuff, turned(glove.q,[(hand[0]-(i?-1:1)*.104)*width,(hand[1]-.114)*width,(hand[2]+.012)*width]));
  expect(far(start,wrist)).toBeLessThan(1e-5);
  expect(far(end,start)).toBeLessThan(.002);
}
const sleeve = [...new Set([Piece.Coat, Piece.Upper, Piece.Arms].flatMap(p => [...index.subarray(starts[p], starts[p+1])]))]
  .filter(k => [1,2,6,7].includes(vertices[stride*k+29])).map(k => {
    const i = stride*k, j = i/4, a = vertices[i+28], b = vertices[i+29], w = vertices[i+30]/255;
    const [x,y,z] = bind[b], t = f[j+5];
    const rise = (u: number) => { const t = Math.min(1, Math.max(0,u)); return t*t*(3-2*t); };
    const reach = a === 0 ? rise((f[j+2]-.015)/.1)*rise((f[j+1]-.16)/.20)*rise(Math.abs(f[j])/.09)*(1-w)*.01 : 0;
    const loose = vertices[i+31] === Panel.Sleeve ? (a ? 1 : w)*rise(t/.15)*(1-rise((t-.45)/.11)) : 0;
    return { a,b,w,reach,loose,taper:1-.215*rise((y-f[j+1]-.135)/.137),fold:(vertices[i+26]/255-.45)*.029*w*(1-w)*4, nx:normal[i+12]/127, ny:normal[i+13]/127, nz:normal[i+14]/127, x:f[j]-x, y:f[j+1]-y, z:f[j+2]-z };
  });
const straight: [number, number, number, number] = [0,0,0,1];
function eachSleeve(id: CarId, nodes: Node[], arms: Arms, step: number, check: (x: number, y: number, z: number) => void) {
  const cabin = new Cabin(id, nodes, []), { pins, width, cloth } = cabin.pilot;
  for (let turn = -372; turn <= 372; turn += step) {
    const held = hold(arms, turn*Math.PI/180, straight);
    cabin.arrange(arms, held, straight);
    fit(cabin,held,0); fit(cabin,held,1);
    for (const v of sleeve) {
      const a = pins[v.a], b = pins[v.b], A = a.q, B = b.q, w = v.w;
      const dot = A[0]*B[0]+A[1]*B[1]+A[2]*B[2]+A[3]*B[3], h = dot < 0 ? w-1 : 1-w;
      const q = [A[0]*h + B[0]*w, A[1]*h + B[1]*w, A[2]*h + B[2]*w, A[3]*h + B[3]*w];
      const len = Math.hypot(q[0],q[1],q[2],q[3]); for (let i=0;i<4;i++) q[i] /= len;
      const radius = v.a ? width*(1-.25*w*(1-w))*v.taper : width;
      const stretch = v.a === 0 ? a.stretch*(1-w) + b.stretch*w : v.y>0 ? a.stretch : b.stretch;
      const fold = (1-Math.abs(dot))*v.fold, pull = Math.min(1, Math.max(0, (.97-Math.abs(dot))/.61));
      const p = plus(b.at,turned(q, [(v.x + fold*v.nx)*radius, (v.y + fold*v.ny)*stretch, (v.z + fold*v.nz + v.reach*pull*pull*(3-2*pull))*radius]));
      if (v.a === 0) {
        const top = bind[v.b], pin = plus(a.at, turned(a.q,[top[0]*width,top[1]*a.stretch,0]));
        for (let i=0;i<3;i++) p[i] += (pin[i]-b.at[i])*(1-w);
      }
      if (v.loose) {
        const dir = turned(q,[0,1,0]), down = [dir[0]*dir[1], dir[1]*dir[1]-1, dir[2]*dir[1]];
        const len = Math.hypot(v.nx/radius,v.ny/stretch,v.nz/radius);
        const n = turned(q,[v.nx/radius/len,v.ny/stretch/len,v.nz/radius/len]), d = Math.max(0, down[0]*n[0]+down[1]*n[1]+down[2]*n[2]);
        for (let i=0;i<3;i++) p[i] += cloth.ease*v.loose*(down[i]*(.24+d*d)-n[i]*.23*Math.max(0,-down[1]-d));
      }
      check(p[0],p[1],p[2]);
    }
  }
}
function sleeveWidth(id: CarId, nodes: Node[], arms: Arms) {
  let widest = 0;
  eachSleeve(id,nodes,arms,4,x => { widest = Math.max(widest,Math.abs(x)); });
  return widest;
}

test('a hand goes along with the wheel for a quarter turn or so and then lets the rim slide', () => {
  const deg = (x: number, side = 1) => follow(x * Math.PI / 180, side) * 180 / Math.PI;
  expect(deg(45)).toBeCloseTo(45, 5); expect(deg(-60)).toBeCloseTo(-60, 5); expect(deg(372)).toBeLessThan(103); expect(deg(-372, -1)).toBeGreaterThan(-103);
  for (let x = -372; x < 372; x += 2) { const step = deg(x + 2) - deg(x); expect(step).toBeGreaterThanOrEqual(0); expect(step).toBeLessThan(2.001); }
});

test('a car without hands or without a driver is left as it is', () => { const nodes = read('vesper', 'car')!.filter(n => n.name !== 'hands'), n = nodes.length; expect(giveArms(measureCabin(nodes, 'vesper'), 'vesper')).toBeNull(); expect(nodes.length).toBe(n); });

test('the wheel of a ghost turns as far as that of the car did', () => { expect(readFileSync('src/gfx/car.ts', 'utf8')).toContain(`wheels[0].steer * ${steering.ratio}`); });
