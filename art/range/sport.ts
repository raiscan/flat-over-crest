/** Short competition shells. The road car's glasshouse sits between separate, much wider wings. */
import { mkdirSync } from 'node:fs';
import { makerOf } from '../../src/shared/privateer/makers.ts';
import { Press, type V, type UV, X, Y, Z, mul, plus, steps } from './press.ts';
import { Shell, type Drawing, body, black, chrome, dark, lamps, sides, tag } from './touring.ts';
import { running, cockpit } from './fittings.ts';

const { abs, min, max } = Math;
export const clamp = (t: number) => min(1, max(0, t));
export const plan: UV = ([x, , z]) => [.5 + z * .189, .814 - x * .196];
export const side = (s: number): UV => ([, y, z]) => [.5 - s * .189 * z, (s > 0 ? .305 : .617) - (y - .16) * .18];
export const front = mul(Z, -1);

/** Linear colour, roughness, metalness. The road wheels are fitted before the competition paint. */
type Finish = [number, number, number, number, number];

export interface Profile extends Omit<Drawing, 'finish'> {
  wheels: { works: Finish; road: Finish };
  lenses?: V; searchlight?: V; hub?: number;
  width: (z: number) => number;
  /** Extra half-width of a wing below the window, in metres. */
  flare: (z: number, below: number) => number;
  finish: (p: Press, car: Sport) => void;
}

export class Sport extends Shell {
  constructor(readonly shape: Profile) { super({ ...shape, finish: p => shape.finish(p, this) }); }
  width(z: number) { return this.shape.width(z); }
  flank(s: number, z: number, y: number): V {
    const h = max(0, this.d.waist(z) - y);
    return [s * (this.width(z) + this.tuck(h) + this.shape.flare(z, h)), y, z];
  }

  // Enamel cut with the very same die as the sign in the showroom.
  badge(p: Press, y: number, depth: number, width = .091, x = 0) {
    const at: V = [x, y, this.d.nose - depth];
    p.box(body, chrome, at, [width, width, .018], .007);
    p.skin(body, 'plate', 1, 1, (u, v) => plus(at, [(width - .009) * (.5 - u), (width - .009) * (.5 - v), -.01]), front,
      (_, u, v) => [(544 + 192 * u) / 1024, (544 + 192 * v) / 1024]);
  }
  // Reflector with recessed bowl and a clear pressed cover.
  light(p: Press, at: V, r: number, axis = front, mat = 'lamp_head', name = lamps) {
    const n = p.count(20, 12, 8);
    const turn = (material: string, rows: number[][]) => p.lathe(name, material, at, axis, rows.map(([z, x]) => [z * r, x * r]), n);
    turn(black, [[-1, .93], [-.18, 1.1], [.04, 1.1], [.06, .96]]);
    turn(chrome, [[-.09, 1.01], [.07, 1.01], [.09, .91], [-.02, .89]]);
    turn(mat, [[.05, .92], [-.14, .57], [-.19, .001]]);
    turn('lamp_glass', [[.07, .925], [.15, .56], [.18, .001]]);
    if (!p.lod) p.tube(name, chrome, plus(at, axis, -r * .22), at, r * .15, 8, true);
  }
  grille(p: Press, f: number, part: string, a: number, b: number, y: number, h: number, ribs: number, depth = .033) {
    const out = mul(Z, f), rows = steps(p.count(14, 8, 5), a, b);
    p.skin(part, black, rows, 2, (u, v) => this.face(f, u, y + h * v, depth), out);
    if (p.lod === 2) return;
    for (let i = 1; i <= ribs; i++) p.skin(part, dark, rows, [0, .009], (u, v) =>
      this.face(f, u, y + h * i / (ribs + 1) + v, depth + .007), out);
  }
  rearWing(p: Press, at: V, span: number, chord: number, height: number, posts: number) {
    p.node('wing', at);
    const axis = [X, [0, .985, -.173] as V, [0, .173, .985] as V];
    p.box('wing', dark, at, [span, .046, chord], p.lod ? 0 : .021, undefined, axis);
    for (const s of sides) {
      p.box('wing', black, plus(at, [s * posts, -height / 2, -.035]), [.03, height, .114], .011);
      p.box('wing', black, plus(at, [s * span * .5, .004, 0]), [.015, .099, chord + .022], .006, undefined, axis);
    }
  }
  // The floor, guard and axle tubes of the standard running gear end inside the bodywork.
  running(p: Press) {
    const { spec, d } = this, gear = new Press(p.lod);
    running(gear, this.axle, spec.track / 2, spec.radius, spec.tyre, d.spokes, d.base - .207, d);
    for (const [key, n] of gear.nodes) {
      if (key === 'underbody' || key === 'guard') {
        for (const part of n.parts) {
          const a = part.position;
          for (let i = 0; i < a.length; i += 3) {
            a[i] = Math.sign(a[i]) * min(abs(a[i]), spec.track * .5, this.width(0) - .076);
            a[i + 2] = min(this.rear - .049, max(this.front + .049, a[i + 2]));
          }
        }
        p.node(key).parts.push(...n.parts);
      } else p.nodes.set(key, n);
      if (this.shape.hub && key.startsWith('wheel_')) {
        const r = this.shape.hub, at = n.translation, out = mul(X, Math.sign(at[0])), depth = spec.tyre * .7;
        p.lathe(key, chrome, at, out, [[depth - .031, r], [depth, r], [depth + .017, r * .77], [depth + .029, .0001]], p.count(22, 14, 9));
      }
    }
  }
  async cabin(p: Press, suffix: string) { await cockpit(p, suffix, this.spec.eye[1] - 1.075, this.shape.cabin); }
  async build() {
    const { spec, shape: d } = this, dir = 'assets/car/' + d.id + '/';
    const pair = ([x, y, z]: V): V[] => sides.map(s => [s * x, y, z]);
    const drive = d.pods.flatMap(pair);
    if (d.searchlight) drive.push(d.searchlight);
    mkdirSync(dir + 'tex', { recursive: true });
    for (const lod of [0, 1, 2]) {
      const p = new Press(lod), suffix = lod ? '_lod' + lod : '';
      for (const s of sides) {
        this.sides(p, s);
        const mirror = p.node('mirror_' + tag(s)), [, y, z] = mirror.translation;
        mirror.translation[0] = this.flank(s, z, y)[0] - s * .008;
      }
      this.frame(p); this.ends(p);
      p.nodes.delete('wing');
      this.d.finish(p, this);
      for (const at of drive) this.pod(p, at);
      this.running(p);
      await this.cabin(p, suffix);
      p.write(dir + 'car' + suffix + '.glb');
    }
    this.shadow(dir);
    const json = { eye: spec.eye, lamps: { head: pair(d.head), drive }, exhaust: spec.pipes, brake: pair(d.brake) };
    await Bun.write(dir + 'car.json', JSON.stringify(json, null, 1));
    const { ink, light, sign } = makerOf(d.id)!;
    const panel = { id: d.id, cabin: d.cabin, plate: d.plate, legend: d.legend, maker: spec.maker.toUpperCase(), name: spec.name.toUpperCase(), limit: spec.limit, sport: true, badge: [sign, ink, light] };
    const pictures = Bun.spawnSync(['python3', 'art/range/paint.py', JSON.stringify(panel), ...process.argv.slice(2)], { stderr: 'inherit' });
    if (pictures.exitCode) throw new Error('paint');
    const file = dir + 'tex/materials.json', table = await Bun.file(file).json();
    const { works, road } = d.wheels;
    table.rim = { base: works.slice(0, 3), roughness: works[3], metallic: works[4], clearcoat: .3, road };
    if (d.lenses) table.lamp_drive.base = d.lenses;
    if (!drive.length) delete table.lamp_drive;
    await Bun.write(file, JSON.stringify(table, null, 1));
  }
}
