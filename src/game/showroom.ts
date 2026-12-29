import { quad } from '../shared/quads.ts';
import { CAR_SPEC, SHED, type CarId, type Fit, type SceneFrame, type TyreId, type WorldView } from '../contracts.ts';
import { roomFor } from '../shared/shed.ts';
import { frameOf } from '../shared/bikes.ts';
import { damp, lerp, smoothstep, wrapPi } from '../shared/mathx.ts';
import { GARAGE_REACH } from '../gfx/tow.ts';
import { fetchAhead, isFine, listing, plenty } from '../shared/files.ts';
import { vehicleState } from './pose.ts';

/** what somebody has come to look at: 'menu' = the car beside the menus, 'round' = all the way round it (garage page), 'stickers' = the same beside that wide page, 'beside' = also under the cards of the career for grown-ups, else the part that is being chosen */
export type Bay = 'nose' | 'tail' | 'wheel' | 'side' | 'whole' | 'window';
export type Look = 'menu' | 'round' | 'stickers' | 'beside' | 'tyres' | 'springs' | 'gears';

/** what belongs in the picture, car frame: the car, what sits on its roof, and what stands behind it on its rope */
export function whole(id: CarId): { x: [number, number]; top: number; z: [number, number] } {
  // Just the helmet on the raised pad. The two people are taller than the shelf.
  if (id === 'piggyback') return { x: [-.21, .21], top: .705, z: [-.51, .37] };
  const { size, top = size[1], hook } = CAR_SPEC[id], x = size[0] / 2, z = size[2] / 2;
  const bike = !!frameOf(id) || quad(id) || id === 'sidekick'; // the riders get off before parking
  return { x: [hook ? GARAGE_REACH[0] : -x, x], top: bike ? size[1] : top, z: [-z, hook ? GARAGE_REACH[1] : z] };
}

/** from the front, the nose towards the menu: the side a car likes to be seen from */
const BEST = Math.PI + 0.74;
/** Keep the lamp beyond the cushions. Step round a little farther to see both wheels of a bike. */
export function firstView(id: CarId) {
  return id === 'six' ? BEST + .385 : id === 'piggyback' ? BEST + .43 : id === 'potato' ? Math.PI - .55 : frameOf(id) ? BEST + .24 : id === 'soupkitchen' ? -BEST /* the kitchen is on its right */ : BEST;
}
/** where the walk round it begins in the shed: a little earlier if its good side is the one we come from */
const begin = (id: CarId): number => firstView(id) - (id === 'soupkitchen' ? .8 : 0);
/** the front wheels turned so that their rims face whoever stands there */
const TOWARDS = -0.30;

const FOV = 0.68;
/** the walls of the hall (src/gfx/hall.ts) with some air in front of them: x, z */
const INSIDE = [11.1, 12.1] as const;

/** The car in the garage, behind the menus: how it stands there, and the way the camera goes round it. The car is at the origin, nose towards -Z. */
export class Showroom {
  bay?: Bay;
  readonly scene: SceneFrame = {
    dt: 0, camera: { pos: [0, 1.4, 8], right: [1, 0, 0], up: [0, 1, 0], back: [0, 0, 1], fov: FOV, near: 0.075, mode: 'menu', cut: true },
    car: vehicleState(), ghost: null, lights: { head: false, brake: false, reverse: false }, horn: false, events: [], lens: null, exposure: 0, filter: 'none', doors: false, tyres: 'gravel', ringed: false,
  };
  private angle = BEST; private far = 7; private time = 0; private height = 1.2; private aim: [number, number, number] = [0, 0.74, 0]; private shift = 0.232; /** what the camera goes round: x, z */ private mid: [number, number] = [0, 0]; private away = true; private id: CarId | null = null;
  /** the body on its springs, metres above where it was drawn: height, speed, and where it comes to rest */ private body = { y: 0, v: 0, rest: 0 }; private fit = '';
  /** how far it leans while somebody revs the engine: radians, speed; and how hard the engine pulls, -1..1 */ private lean = { r: 0, v: 0 }; twist = 0;
  /** the camera is where the car looks best */
  get front(): boolean { return Math.abs(wrapPi(this.angle - BEST)) < 0.3; }

  constructor() { this.turn(TOWARDS); for (const w of this.scene.car!.wheels) w.contact = true; }
  private turn(steer: number) { const car = this.scene.car!; car.wheels[0].steer = car.wheels[1].steer = steer; car.handwheel = steer * 2.3; }

  /** the next picture is the first of a visit */
  enter() { this.away = true; }

  /** A sheet stays put until we have seen it on the right car. A second choice cancels even a tug that is still waiting for the lorry. */
  private waiting = false;
  private circle = 0;
  private readonly burner: [number, number, number, number] = [1, 0, 0, 0];
  private bounds = whole('vesper');
  shed(id?: CarId, covered = false, standing = false, red = false) {
    const current = this.scene.shed;
    if (current?.id === id && !!current?.standing === standing && !!current?.red === red) {
      if (current && !this.revealing) current.pull = covered ? -1 : current.pull === -1 ? undefined : current.pull;
      return;
    }
    if (current?.red) this.scene.car!.shed = undefined;
    this.away = true; this.id = null; this.waiting = false; this.scene.shed = undefined;
    const visit = ++this.visit;
    if (!id) return;
    this.bounds = red ? { x: [-1.9, 1.9], top: 3.95, z: [-3.54, 4.03] } : standing ? { x: [-.21, 1.25], top: 2.39, z: [-.55, 1.16] } : whole(id);
    this.circle = red ? Math.PI + .34 : standing ? Math.PI + .35 : begin(id);
    this.scene.shed = { id, standing, red, big: roomFor(id), pull: covered ? -1 : undefined, shown: () => { if (this.visit === visit) this.waiting = false; } };
    const i = SHED.findIndex(k => k === id), n = SHED.length;
    if (i >= 0) void this.next(visit, [SHED[(i + 1) % n], SHED[(i + n - 1) % n]]).catch(() => {});
  }
  reveal(id: CarId, red = false) {
    this.shed(id, false, false, red); this.scene.shed!.pull = 0; this.waiting = true; this.circle = red ? Math.PI + .34 : begin(id); this.away = true;
  }
  get revealing() { const s = this.scene.shed, t = s?.pull; return t !== undefined && t >= 0 && t < (s?.red ? 4 : 1.5); }
  skip() { if (this.revealing) { this.scene.shed!.pull = undefined; this.waiting = false; this.away = true; } }

  /** Fit the whole machine and its hem, with the name high on the right. The shed has very little room to step back. */
  private roundShed(dt: number, aspect: number, tyres: TyreId): SceneFrame {
    const { scene, bounds: b } = this, shed = scene.shed!, { big = 1 } = shed, c = scene.camera, car = scene.car!;
    c.cut = this.away; this.away = false; this.id = shed.id;
    if (shed.pull !== undefined && shed.pull >= 0 && !this.waiting) shed.pull = Math.min(4, shed.pull + Math.min(dt, .08));
    const t = shed.pull ?? -1, red = shed.red && t >= 0;
    const walk = red ? smoothstep(.19, 2.63, t) : 0;
    if (red) {
      // The big cover and the little cape trade places on the same frame.
      shed.caught = t >= 2.44;
      // Walk round from the horns to the tail. Nothing burns on the rack.
      this.circle = Math.PI + .34 + 1.224 * walk + .038 * smoothstep(2.63, 4, t);
      const s = car.shed = this.burner;
      s[1] = Math.max(0, t - .64); s[2] = smoothstep(.64, .85, t); s[3] = s[1] / 4; s[0] = 1 - s[3];
    } else if (!shed.red && !this.revealing) this.circle += dt * .14;
    const bounce = Math.max(0, t - (red ? .69 : .45)), y = -.105 * Math.exp(-3.9 * bounce) * Math.sin(14 * bounce);
    this.turn(TOWARDS); car.quat[0] = car.quat[1] = car.quat[2] = 0; car.quat[3] = 1; car.pos[0] = car.pos[2] = 0; car.pos[1] = y;
    for (let i = 0; i < 4; i++) car.wheels[i].travel = -y;
    const mx = (b.x[0] + b.x[1]) * .5, mz = (b.z[0] + b.z[1]) * .5 + .46 * walk, r = .5 * Math.hypot(b.x[1] - b.x[0], b.z[1] - b.z[0]);
    const small = shed.id === 'piggyback' && !shed.standing, a = Math.sin(this.circle), h = Math.cos(this.circle), height = shed.standing ? 1.28 : (small ? .57 : 1.03) + b.top * .31;
    const far = Math.min((small ? 1.58 : 3.4) + 1.32 * r, (5.25 * big - Math.sign(a) * mx) / Math.abs(a), (5.65 * big - Math.sign(h) * mz) / Math.abs(h));
    // Tangents to the circle swept out by the corners. On a long machine, allow less room for the menu as the camera passes the side wall.
    const hem = r + (small ? .27 : .52), lens = shed.red ? (.57 + .07 * walk) * Math.max(1, 1.78 / aspect) : Math.max(.275, hem / (Math.sqrt(far * far - hem * hem) * .535 * aspect), shed.standing ? b.top / (far - r) : (b.top + .16) / (far * .94 - r) / 1.08) * (big > 1 ? .67 + .11 * b.top : 1); // the taller a truck, the wider
    const shift = shed.red ? .35 - .24 * walk : Math.min(.35, Math.atan(.34 * Math.min(1.96, aspect) * lens), Math.atan(.874 * aspect * lens) - Math.asin(hem / far));
    const turn = this.circle + shift, close = far * Math.cos(shift) - r;
    const tilt = Math.max(0, Math.atan2(height - .48 * b.top, close) - Math.atan(.21 * lens), Math.atan2(height, close - .45) - Math.atan(.746 * lens));
    // Look up with the cloth, then settle back on the machine.
    const fly = red ? smoothstep(.48, 1.18, t) - smoothstep(1.56, 2.65, t) : t > 0 && t < 1.25 ? Math.sin(t * Math.PI / 1.25) ** 2 : 0;
    // The paint page shares this camera. Leave the ears below its longer caption as well.
    const pitch = shed.red ? -.01 - .074 * fly : shed.standing ? -.099 : tilt - .053 * fly - (small ? .108 : 0), sh = Math.sin(turn), ch = Math.cos(turn), sp = Math.sin(pitch), cp = Math.cos(pitch);
    c.pos[0] = mx + a * far; c.pos[1] = height; c.pos[2] = mz + h * far; c.fov = 2 * Math.atan(lens * (1 + .106 * fly));
    c.right[0] = ch; c.right[1] = 0; c.right[2] = -sh; c.up[0] = -sh * sp; c.up[1] = cp; c.up[2] = -ch * sp;
    c.back[0] = sh * cp; c.back[1] = sp; c.back[2] = ch * cp;
    scene.dt = dt; scene.doors = scene.ringed = false; scene.tyres = tyres; return scene;
  }

  /** The camera stays put in the shop. The turntable moves, along with the horse on it. */
  private spin = 0; private delivered = false; private visit = 0;
  display(id: CarId, world: Pick<WorldView, 'standing' | 'carReady'>, ready: (ok: boolean) => void, neighbours: CarId[]): void {
    this.shed(); const visit = ++this.visit; this.bay = 'window'; this.scene.dealer = id;
    const arrived = (ok: boolean) => {
      if (this.visit !== visit) return;
      this.delivered = ok; ready(ok);
      if (ok && neighbours.length) setTimeout(() => {
        if (this.visit === visit) void this.next(visit, neighbours).catch(() => { /* the one in the window comes first */ });
      }, 420);
    };
    if (world.standing === id) arrived(true);
    else world.carReady().then(() => arrived(world.standing === id), () => arrived(false));
  }
  close(): void {
    ++this.visit; this.bay = undefined; this.scene.dealer = undefined; this.delivered = false;
    const car = this.scene.car!; car.pos[0] = car.pos[2] = 0;
  }
  /** Only the light models on either side. Each file yields to actual purchases and drives. */
  private async next(visit: number, neighbours: CarId[]): Promise<void> {
    if (!await plenty()) return;
    for (const id of neighbours) for (const path of listing(`car/${CAR_SPEC[id].like ?? id}/`)) {
      if (visit !== this.visit) return;
      if (!isFine(path)) await fetchAhead(path);
    }
  }
  private window(dt: number, id: CarId, aspect: number, tyres: TyreId, lift: number): SceneFrame {
    const { scene } = this, c = scene.camera, car = scene.car!, { size, hook, top = size[1] } = CAR_SPEC[id];
    c.cut = !this.away || this.id !== id; this.away = true; this.id = id;
    if (c.cut) this.spin = -0.73;
    else if (this.delivered) this.spin -= dt * 0.143;
    this.turn(TOWARDS); car.quat[0] = car.quat[2] = 0; car.quat[1] = Math.sin(this.spin * 0.5); car.quat[3] = Math.cos(this.spin * 0.5);
    car.pos[0] = car.pos[2] = 0;
    if (hook) { // the middle of the turntable is between the tractor and its horse
      const x = (GARAGE_REACH[0] + size[0] / 2) / 2, z = (GARAGE_REACH[1] - size[2] / 2) / 2;
      car.pos[0] = -x * Math.cos(this.spin) - z * Math.sin(this.spin); car.pos[2] = x * Math.sin(this.spin) - z * Math.cos(this.spin);
    }
    car.pos[1] = lift; for (let i = 0; i < 4; i++) car.wheels[i]!.travel = -lift;
    // The phone has a taller row of models relative to its picture (the compact layout in ui/index.ts).
    const compact = Math.min(globalThis.innerWidth / 1920, globalThis.innerHeight / 1080) < 0.62;
    const tall = Math.max(0, top - 1.6), range = (hook ? 10.8 : Math.max(7.65, (size[2] + 0.5) / 0.54, top * 4.15)) * Math.max(1, 1.7 / aspect) * (compact ? 1.23 : 1.07);
    const far = Math.min(INSIDE[1], range), extra = range / far;
    // The middle of the window is between the list and the ticket.
    const turn = Math.PI + (compact ? -0.023 : 0.017) * extra, height = 1.25 + Math.min(0.6, tall * 0.55) + 0.04 * (far - 9), tilt = compact ? 0.082 : 0.07;
    const sh = Math.sin(turn), ch = Math.cos(turn), sp = Math.sin(tilt), cp = Math.cos(tilt);
    c.pos[0] = 0; c.pos[1] = height; c.pos[2] = -far; c.fov = extra > 1 ? 2 * Math.atan(Math.tan(FOV / 2) * extra) : FOV;
    c.right[0] = ch; c.right[1] = 0; c.right[2] = -sh; c.up[0] = -sh * sp; c.up[1] = cp; c.up[2] = -ch * sp;
    c.back[0] = sh * cp; c.back[1] = sp; c.back[2] = ch * cp;
    scene.dt = dt; scene.doors = false; scene.tyres = tyres; scene.ringed = false; return scene;
  }

  /** `lift`: how high the springs hold the body, metres. The first picture of another car, and every visit, begins at the front */
  update(dt: number, id: CarId, look: Look, aspect: number, doors: boolean, fit: Fit, tyres: TyreId, lift: number): SceneFrame {
    if (this.scene.shed) return this.roundShed(dt, aspect, tyres);
    const bay = look === 'beside' ? this.bay : undefined;
    if (bay === 'window') return this.window(dt, this.scene.dealer ?? id, aspect, tyres, lift);
    const { scene, body } = this, c = scene.camera, spec = CAR_SPEC[id], wide = look === 'stickers' || look === 'beside', round = !bay && (look === 'round' || wide), other = id !== this.id; this.id = id; if (other && round) { this.away = true; this.angle = BEST - 0.12; } const ease = this.away ? 1 : damp(look === 'menu' || round ? 1.6 : 3.4, dt); this.time += dt;
    // where to stand, and what to look at: the front wheel on the near side for tyres and springs
    const wheel: [number, number, number] = [-spec.track / 2, spec.radius, -spec.wheelbase / 2], near = Math.hypot(wheel[0], wheel[2]), all = whole(id), tall = Math.max(0, all.top - 1.5), close = look === 'tyres' || look === 'springs' || bay === 'wheel', mid = [close ? 0 : (all.x[0] + all.x[1]) / 2, close ? 0 : (all.z[0] + all.z[1]) / 2] as const, over = all.top - spec.size[1], big = Math.max(0, spec.size[2] - 5) /* a truck */, room = tall * 1.3 + (spec.hook ? 1.5 : 0) + big * 1.2;
    const [bearing, far, height, aim, shift] = id === 'piggyback' ?
      [firstView(id), wide ? 3.09 : round ? 2.76 : 2.32, .83, [0, round ? .36 : .31, -.07] as [number, number, number], wide ? .325 : .241] as const
      : bay ?
      [bay === 'tail' ? -.83 : bay === 'side' ? -1.6 : bay === 'wheel' ? BEST+.38 : BEST-.16,
        close ? near+Math.max(3.5,spec.radius*9.8) : spec.size[2]+(bay === 'whole' ? 5.75 : (bay === 'side' ? 6.6 : 6.05)+tall*2.75)+room,
        (close ? .76 : 1.95)+tall*.5, close ? wheel : [mid[0],.67+tall*.46+over*.36,mid[1]] as [number,number,number], bay === 'nose' ? -.032 : bay === 'tail' ? -.09 : -.064] as const
      : look === 'tyres' ? (spec.rear?.[0] ?? 0) > 0.5 ? [BEST - 0.02, near + 3.3, 0.86, [wheel[0], 0.62, -0.1] as [number, number, number], 0.27] as const /* the big ones are at the back */ : [BEST - 0.10, near + 1.72 + big * 1.15, 0.66 + big * 0.1, wheel, 0.33] as const : look === 'springs' ? [BEST + 0.30, near + 2.75 + big * 1.1, 0.82 + big * 0.2, [wheel[0], 0.56, wheel[2] + 0.35] as [number, number, number], 0.31] as const
      : [BEST + 0.16 * Math.sin(this.time * 0.17), spec.size[2] + (wide ? 5.8 + big * 2.2 : round ? 3.55 : 3.2) + room + Math.max(0, spec.size[0] - 2.1) * 1.3 /* a monster truck is as wide as a door is high */, (round ? 1.62 : 1.18) + tall * 0.5, [mid[0], 0.74 + tall * 0.45 - big * 0.15 + (look === 'beside' ? 0.7 : 0) + over * (wide ? 0 : round ? 0.62 : -0.35) /* an ice cream on the roof: lower where the car's name stands above it, higher where it stands below */, mid[1]] as [number, number, number], wide ? 0.325 : 0.232] as const;
    if (this.away && !round) this.angle = BEST; if (round) this.angle += dt * 0.16; else this.angle += wrapPi(bearing - this.angle) * ease;
    // a narrow screen is looked at from further away
    this.height = lerp(this.height, height, ease); this.far = lerp(this.far, far * Math.max(1, 1.62 / aspect), ease); this.shift = lerp(this.shift, shift, ease); for (let k = 0; k < 3; k++) this.aim[k] = lerp(this.aim[k], aim[k], ease); for (const k of [0, 1] as const) this.mid[k] = lerp(this.mid[k], mid[k], ease);
    this.turn(lerp(scene.car!.wheels[0].steer, look === 'tyres' ? 0.16 : TOWARDS, ease));
    // the body on its springs: a change is a push, soft ones take their time to settle
    const now = fit.springs + fit.tyres, hz = fit.springs < 0 ? 1.25 : fit.springs ? 3.4 : 2.0, give = fit.springs < 0 ? 0.16 : 0.3, w = hz * Math.PI * 2; if (this.away || other) { body.y = lift; body.v = 0; } else if (now !== this.fit) body.v += body.rest !== lift ? -0.42 : 0.3; this.fit = now; body.rest = lift;
    for (let t = Math.min(dt, 0.1); t > 1e-6; t -= 1 / 240) { const h = Math.min(t, 1 / 240); body.v += ((lift - body.y) * w * w - 2 * give * w * body.v) * h; body.y += body.v * h; }
    const { lean } = this; for (let t = Math.min(dt, 0.1); t > 1e-6; t -= 1 / 240) { const h = Math.min(t, 1 / 240); lean.v += (this.twist * 3.4 - 190 * lean.r - 7 * lean.v) * h; lean.r += lean.v * h; }
    scene.car!.pos[1] = body.y; scene.car!.quat = [0, 0, Math.sin(lean.r / 2), Math.cos(lean.r / 2)]; scene.car!.wheels.forEach((q, i) => { q.travel = -body.y - (i % 2 ? 0.5 : -0.5) * spec.track * lean.r; }); // the wheels stay on the floor
    // the car stands low and to the right: on the left is the menu, above it its name
    const s = Math.sin(this.angle), o = Math.cos(this.angle), reach = Math.min(this.far, (s < 0 ? INSIDE[0] + this.mid[0] : INSIDE[0] - this.mid[0]) / Math.abs(s), (o < 0 ? INSIDE[1] + this.mid[1] : INSIDE[1] - this.mid[1]) / Math.abs(o)), more = this.far / reach /* a step that the wall does not allow is made up for by a wider lens */, x = this.mid[0] + s * reach, z = this.mid[1] + o * reach, dx = x - this.aim[0], dz = z - this.aim[2], turn = Math.atan2(dx, dz) + this.shift * Math.min(1, aspect / 1.62) * more, tilt = Math.atan2(this.height - this.aim[1], Math.hypot(dx, dz)) - (bay ? bay === 'whole' ? -.016 : close ? -.096 : -.105 : close ? 0.02 : 0.086) * more;
    const sh = Math.sin(turn), ch = Math.cos(turn), sp = Math.sin(tilt), cp = Math.cos(tilt);
    c.fov = more > 1 ? 2 * Math.atan(Math.tan(FOV / 2) * more) : FOV; c.pos[0] = x; c.pos[1] = this.height; c.pos[2] = z; c.back[0] = sh * cp; c.back[1] = sp; c.back[2] = ch * cp; c.right[0] = ch; c.right[1] = 0; c.right[2] = -sh; c.up[0] = -sh * sp; c.up[1] = cp; c.up[2] = -ch * sp;
    c.cut = this.away; this.away = false; scene.dt = dt; scene.doors = doors; scene.tyres = tyres; scene.ringed = fit.tyres !== 'team'; return scene;
  }

  /** where the car is in the picture, 0..1: left, top, right, bottom */
  box(aspect: number): [number, number, number, number] {
    const c = this.scene.camera, all = this.scene.shed ? this.bounds : whole(this.id ?? 'vesper'), up = 1 / Math.tan(c.fov / 2), out: [number, number, number, number] = [1, 1, 0, 0];
    const angle = this.scene.dealer ? this.spin : 0, sn = Math.sin(angle), cs = Math.cos(angle), pos = this.scene.car!.pos;
    for (let i = 0; i < 8; i++) {
      const side = all.x[i & 1], fore = all.z[i >> 2];
      const v = [cs * side + sn * fore + pos[0] - c.pos[0], (i & 2 ? all.top : 0) - c.pos[1], cs * fore - sn * side + pos[2] - c.pos[2]], on = (a: readonly number[]) => v[0] * a[0] + v[1] * a[1] + v[2] * a[2], w = -on(c.back);
      const x = 0.5 + 0.5 * on(c.right) * up / aspect / w, y = 0.5 - 0.5 * on(c.up) * up / w; out[0] = Math.min(out[0], x); out[1] = Math.min(out[1], y); out[2] = Math.max(out[2], x); out[3] = Math.max(out[3], y);
    }
    return out;
  }
}
