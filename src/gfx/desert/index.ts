import type { Ground, SceneFrame, StageData, Vec3 } from '../../contracts.ts';
import { VAN } from '../../game/passer.ts';
import { clamp, lerp } from '../../shared/mathx.ts';
import type { OwnAir, Tools } from '../fx/index.ts';
import { RIGHT, ROUGH } from '../../shared/lamps.ts';
import { Lanterns } from '../lanterns.ts';
import { Glints } from './glints.ts';
import { Masonry } from './masonry.ts';
import { Movers, times, type Piece, type Turn } from '../outback/movers.ts';
import { archPart, cragPart, driverPart, lorryPart, shipPart, teaPart, VAN_WHEELS, vanPart, vanWheelPart } from '../outback/wrecks.ts';
import type { Extra } from '../place/index.ts';
import type { AirLook } from '../places.ts';
import type { Renderer } from '../renderer.ts';
import type { Veil } from '../veil.ts';
import { Wall } from './wall.ts';

const about = (axis: 0 | 1 | 2, a: number): Turn => { const q: Turn = [0, 0, 0, Math.cos(a / 2)]; q[axis] = Math.sin(a / 2); return q; };
/** in the middle of the storm: how much darker it is, what colour the air has there, and how much of the sun comes through */
/** The lamps of The Storm carry farther through the dust than anything else: with the whole thickness one saw two of them at a time, and the third is the one that says whether the way bends */
const CARRIES = 0.72;
const DUSK = { exposure: 0.66, tint: [1.30, 0.84, 0.48], sun: 0.55 };
/** a van: its body and six wheels */
interface Van { body: Piece; wheels: Piece[]; spin: number }

/**
 * What only the desert of Dust Run has: wrecks, a huge van that comes past or lies on its side, a wall of sand, posts with lamps, and air that grows thick and thin along the way.
 * Everything is told by the things the generator put down: 'lorry', 'ship', 'rockarch', 'crag' (n = how high), 'tipped' (the van on its side), 'passer' (it comes past from here on), 'wall' (n = how high, path = [half its length, how far its
 * ends lie back, and how much farther away it is at the start than at the finish]), 'lamppost', and 'murk' (path = metres along the track and how thick the air is there, one after the other).
 */
export class Desert implements Extra {
  private readonly movers: Movers; private readonly wall: Wall; /** a wall that comes nearer the farther one drives: so many metres it is farther away at the start; where it stands at the finish; the length of the road */ private comes = 0; private back = false; private readonly from: [number, number] = [0, 0]; private length = 1; private readonly lamps: Lanterns; private readonly glints: Glints; private readonly masonry: Masonry; readonly veils: Veil[]; private van: Van | null = null; private tipped: Van | null = null; private tea: { man: Piece; arm: Piece; q: Turn; x: number; y: number; z: number } | null = null;
  private murk: number[] = []; /** the sun before the storm */ private readonly sun: Vec3 = [0, 0, 0]; private air_: AirLook | null = null; private ground: Ground | null = null; private readonly a: Turn = [0, 0, 0, 1]; private readonly b: Turn = [0, 0, 0, 1];
  constructor(private r: Renderer, /** what is thrown up here */ private readonly dust: Vec3) { this.movers = new Movers(r); this.wall = new Wall(r, [0.62, 0.43, 0.25]); this.lamps = new Lanterns(r); this.glints = new Glints(r); this.masonry = new Masonry(r); this.veils = [this.wall, this.glints, this.lamps]; }
  readonly air: OwnAir = { update: (o, scene, dt, now) => this.blow(o, scene, dt, now) };

  async load(stage: StageData, ground: Ground) {
    this.unload(); const m = this.movers, all = (type: string) => stage.props.filter(p => p.type === type); this.ground = ground;
    for (const [type, part, r] of [['lorry', lorryPart, 4.6], ['ship', shipPart, 12], ['rockarch', archPart, 40]] as const) { const list = all(type); if (!list.length) continue; const mesh = m.mesh(part()); for (const p of list) m.add(mesh, r, p.x, p.y, p.z, 1, 2600).q = about(1, p.yaw); }
    const crags = all('crag'); if (crags.length) { const mesh = m.mesh(cragPart()); for (const p of crags) m.add(mesh, 1.1, p.x, p.y - 0.17 * p.n!, p.z, p.n!, 9000).q = about(1, p.yaw); }
    const van = (): Van => { const body = m.mesh(vanPart()), wheel = m.mesh(vanWheelPart()); return { body: m.add(body, 5.6, 0, 0, 0, 0, 2600), wheels: VAN_WHEELS.map(() => m.add(wheel, 1, 0, 0, 0, 0, 900)), spin: 0 }; };
    if (all('passer').length) this.van = van();
    const [lies] = all('tipped'); if (lies) { // on its left side, a hand deep in the sand; the driver sits on what is the top now
      this.tipped = van(); const q = times(about(1, lies.yaw), about(2, Math.PI / 2 - 0.05), [0, 0, 0, 1]); this.pose(this.tipped, lies.x, lies.y + VAN.wide - 0.22, lies.z, q, 1);
      const seat = this.at(q, [VAN.wide + 0.02, 2.9, -0.5]), up = about(1, lies.yaw + 0.9), x = lies.x + seat[0], y = lies.y + VAN.wide - 0.22 + seat[1], z = lies.z + seat[2]; const man = m.add(m.mesh(driverPart()), 0.9, x, y, z, 1.15, 420); man.q = up; const hand = this.at(up, [0.29, 0.62, 0]); this.tea = { man, arm: m.add(m.mesh(teaPart()), 0.7, x + hand[0] * 1.15, y + hand[1] * 1.15, z + hand[2] * 1.15, 1.15, 420), q: up, x, y, z };
    }
    const [w] = all('wall'); this.wall.tall = w?.n ?? 0; this.comes = 0; if (w) { this.wall.at = [w.x, w.y, w.z, w.yaw]; [this.wall.long, this.wall.back] = [w.path![0]!, w.path![1]!]; this.comes = w.path![2] ?? 0; this.from[0] = w.x; this.from[1] = w.z; this.length = stage.road.length; this.back = !!stage.spec.back; }
    this.masonry.load(stage); this.glints.load(stage);
    // on the left one amber flame, on the right two white ones above each other: whoever cannot tell the colours apart counts them. A little red one at the foot says that this is the rough way
    const flames: number[] = []; for (const p of all('lamppost')) { if (p.n! & RIGHT) for (const up of [3.9, 6.3]) flames.push(p.x, p.y + up, p.z, 13, 128, 142, 158, 0.20); else flames.push(p.x, p.y + 5.4, p.z, 17, 400, 205, 44, 0.28); if (p.n! & ROUGH) flames.push(p.x, p.y + 0.9, p.z, 7, 210, 16, 8, 0.24); }
    for (const p of all('glow')) flames.push(p.x, p.y, p.z, p.n ?? 15, 2.6, 1.55, 0.62, 0.22); this.lamps.lamps = Float32Array.from(flames); this.lamps.pierce = all('lamppost').length ? CARRIES : 1;
    this.murk = all('murk')[0]?.path ?? []; if (this.murk.length) { this.air_ = this.r.air; this.r.air = { ...this.air_, fog: { ...this.air_.fog, tint: [...this.air_.fog.tint] } }; for (let c = 0; c < 3; c++) this.sun[c] = this.r.sky.sunColor[c]!; this.thick(0); }
  }
  unload() { this.movers.clear(); this.masonry.unload(); this.van = this.tipped = this.tea = this.ground = null; this.wall.tall = 0; this.lamps.lamps = new Float32Array(0); this.murk = []; if (this.air_) for (let c = 0; c < 3; c++) this.r.sky.sunColor[c] = this.sun[c]!; this.air_ = null; }

  private at(q: Turn, v: readonly [number, number, number]): Vec3 { const [x, y, z, w] = q, [a, b, c] = v, tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]; }
  private pose(van: Van, x: number, y: number, z: number, q: Turn, size: number) {
    const { body, wheels } = van; body.x = x; body.y = y; body.z = z; body.s = size; for (let k = 0; k < 4; k++) body.q[k] = q[k]!;
    const s = Math.sin(-van.spin / 2), c = Math.cos(-van.spin / 2); this.a[0] = s; this.a[1] = this.a[2] = 0; this.a[3] = c; // forwards is over the top
    for (let i = 0; i < wheels.length; i++) { const w = wheels[i]!, [wx, wz] = VAN_WHEELS[i]!, [qx, qy, qz, qw] = q, tx = 2 * (qy * wz - qz * VAN.wheel), ty = 2 * (qz * wx - qx * wz), tz = 2 * (qx * VAN.wheel - qy * wx); w.x = x + wx + qw * tx + qy * tz - qz * ty; w.y = y + VAN.wheel + qw * ty + qz * tx - qx * tz; w.z = z + wz + qw * tz + qx * ty - qy * tx; w.s = size; times(q, this.a, w.q); }
  }
  /** how thick the air is so far along the track */
  private thick(s: number) {
    const m = this.murk, was = this.air_, { air, sky } = this.r; if (!was) return; let i = 0; while (i < m.length - 4 && m[i + 2]! < s) i += 2; const t = clamp((s - m[i]!) / Math.max(1, m[i + 2]! - m[i]!), 0, 1);
    const thick = lerp(m[i + 1]!, m[i + 3]!, t * t * (3 - 2 * t)), k = Math.min(1, thick); air.fog.density = was.fog.density * thick; air.fog.banks = was.fog.banks * thick; air.exposure = was.exposure * lerp(1, DUSK.exposure, k);
    for (let c = 0; c < 3; c++) { air.fog.tint[c] = lerp(was.fog.tint[c]!, DUSK.tint[c]!, k); sky.sunColor[c] = this.sun[c]! * lerp(1, DUSK.sun, k); }
  }

  update(scene: SceneFrame, time: number) {
    this.movers.remember(); const { van, tipped, tea } = this, by = scene.passer;
    if (van) { if (by && !scene.modelled) { if (!van.body.s) { van.body.fresh = true; for (const w of van.wheels) w.fresh = true; } van.spin = by.wheels[0].spin; this.pose(van, by.pos[0], by.pos[1], by.pos[2], by.quat, 1); } else if (van.body.s) { van.body.s = 0; for (const w of van.wheels) w.s = 0; } }
    if (tipped) { tipped.spin = time * 3.1; this.pose(tipped, tipped.body.x, tipped.body.y, tipped.body.z, tipped.body.q, scene.unwrecked || scene.modelled ? 0 : 1); } // nobody has turned it off
    if (tea) { tea.arm.s = tea.man.s = scene.unwrecked ? 0 : 1.15; const near = scene.car ? Math.hypot(scene.car.pos[0] - tea.x, scene.car.pos[2] - tea.z) : 99, wave = near < 130 ? 1.5 + 0.5 * Math.sin(time * 6) : 0.1 * Math.sin(time * 0.7), h = wave / 2; this.b[0] = Math.sin(h); this.b[1] = this.b[2] = 0; this.b[3] = Math.cos(h); times(tea.q, this.b, tea.arm.q); } // he waves with it
    this.movers.settle(); if (scene.car) this.thick(scene.car.s);
    if (this.comes) { const along = clamp((scene.car?.s ?? 0) / this.length, 0, 1), left = this.back ? along : 1 - along, away = this.comes * left * left, { at } = this.wall; at[0] = this.from[0] + Math.sin(at[3]!) * away; at[2] = this.from[1] + Math.cos(at[3]!) * away; }
  }
  /** what twelve tonnes leave in the air behind them */
  private blow(o: Tools, scene: SceneFrame, dt: number, now: number) {
    const by = scene.passer, eye = scene.camera.pos; if (!by || by.speed < 12) return; const [x, y, z] = by.pos, far = Math.hypot(x - eye[0], z - eye[2]); if (far > 700) return; const v = by.speed, ux = by.vel[0] / v, uz = by.vel[2] / v, y0 = this.ground?.height(x, z) ?? y;
    for (let e = 0; e < 2; e++) for (let n = o.due(e, far < 160 ? 34 : 14, dt, 4); n > 0; n--) { const a = o.rnd() * dt, w = (e ? 1 : -1) * (0.9 + 0.7 * o.rnd()), back = 1.5 + 2.5 * o.rnd(); o.puff(now - a, x - ux * (back + v * a) - uz * w, y0 + 0.35, z - uz * (back + v * a) + ux * w, ux * v * 0.22 + (o.rnd() - 0.5) * 3, 1.3 + 2.6 * o.rnd(), uz * v * 0.22 + (o.rnd() - 0.5) * 3, y0, this.dust, 0.9 + 0.5 * o.rnd(), 5 + 2.5 * o.rnd(), 2.6 + 2.2 * o.rnd(), 0.85, 0, 1.2, 0.35); }
  }
  collect(...a: Parameters<Movers['collect']>) { this.movers.collect(...a); this.masonry.collect(...a); }
  draw(...a: Parameters<Movers['draw']>) { this.movers.draw(...a); this.masonry.draw(...a); }
}
