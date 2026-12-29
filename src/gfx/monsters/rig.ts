import type { CarId } from '../../contracts.ts';
import { MATADOR, MONSTER_SPEC, prizeScale, onPrize, monster, TRAVEL, type Monster } from '../../shared/monsters.ts';
import type { Act, Place } from '../shed/index.ts';
import type { Hinge } from './body.ts';
import type { V } from './kit.ts';
import { springs } from './springs.ts';

// Express the prize car's wheels in the same units as the original drawing until assembly.
export const prizeDrawing = { ...MONSTER_SPEC.stilts, track: MATADOR.track / prizeScale, radius: MATADOR.radius / prizeScale, tyre: MATADOR.tyre / prizeScale };
export const corners = ['FL', 'FR', 'RL', 'RR', 'ML', 'MR'];
export function axleZ(id: Monster, index: number) {
  const half = MONSTER_SPEC[id].wheelbase * .5;
  return index === 0 ? -half : half + (index === 1 ? TRAVEL[id].beam : -TRAVEL[id].beam);
}
export function crank(id: Monster): V {
  return [0, MONSTER_SPEC[id].eye[1] - 1.345, id === 'stilts' ? -.923 : id === 'pogo' ? .835 : .21];
}
type Link = { kind: 'shock' | 'bar' | 'shaft' | 'leaf' | 'beam' | 'ram'; axle: number; from: number; pin: V; foot: V; length: number };

/** The same pins that locate the brackets in the drawing drive the rig. A pin is fixed to the frame, or to another axle
 * (a walking beam, a steering ram or the shaft between axles). The foot always rides with the wheels. */
export function joints(id: Monster, drawing = MONSTER_SPEC[id]) {
  const { radius: y, eye, track } = drawing, { beam } = TRAVEL[id], links: Link[] = [];
  const old = id === 'stilts';
  for (let i = 0; i < (beam ? 3 : 2); i++) {
    const z = axleZ(id, i), f = Math.sign(z), a = f * (beam ? .29 : .42);
    const tie = (kind: Link['kind'], pin: V, foot: V, from = -1) => {
      links.push({ kind, axle: i, from, pin, foot, length: Math.hypot(pin[0] - foot[0], pin[1] - foot[1], pin[2] - foot[2]) });
    };
    const tandem = i === 1 && beam;
    tie('shaft', tandem ? [0, y, z - 2 * beam + .14] : [0, 1.123, a], [0, y, z - f * .145], tandem ? 2 : -1);
    for (const s of [-1, 1]) {
      tie('shock', [s * .431, eye[1] - .927, z - f * .241], [s * .516, y + .067, z]);
      tie('ram', [0, y + .03, z + f * .166], [s * (track * .5 - (drawing === prizeDrawing ? .31 : .485)), y + .03, z + f * .166], i);
      if (old) {
        for (const end of [-1, 1]) tie('leaf', [s * .371, 1.45, z + end * .664], [s * .371, y + .146, z]);
        tie('bar', [s * .394, 1.03, a], [s * .369, y - .118, z]);
      } else if (tandem) {
        tie('beam', [s * .398, y, z - 2 * beam], [s * .398, y, z], 2);
      } else {
        tie('bar', [s * .402, 1.009, a], [s * .39, y - .106, z]);
        tie('bar', [s * .379, 1.38, a], [s * .119, y + .133, z]);
      }
    }
  }
  return links;
}

const place = (): Place => ({ at: [0, 0, 0], q: [0, 0, 0, 1] });
function steerAndSpin(q: Place['q'], yaw: number, spin: number) {
  const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(spin), d = Math.sin(spin);
  q[0] = a * d; q[1] = b * c; q[2] = -b * d; q[3] = a * c;
}
/** Between two points, along local +Y. Spin the splines about that line. */
function between(p: Place, end: V, rest: number, spin: number) {
  const x = end[0] - p.at[0], y = end[1] - p.at[1], z = end[2] - p.at[2];
  const l = Math.sqrt(x * x + y * y + z * z), norm = Math.sqrt(z * z + x * x + (l + y) * (l + y));
  const a = norm < .000001 ? 1 : z / norm, b = norm < .000001 ? 0 : -x / norm, w = norm < .000001 ? 0 : (l + y) / norm;
  p.stretch = l / rest;
  if (!spin) { p.q[0] = a; p.q[1] = 0; p.q[2] = b; p.q[3] = w; return; }
  const sn = Math.sin(.5 * spin), cs = Math.cos(.5 * spin);
  p.q[0] = a * cs - b * sn; p.q[1] = w * sn; p.q[2] = b * cs + a * sn; p.q[3] = w * cs;
}
export function act(frame: CarId, hinges?: Hinge[]): Act | null {
  const prize = frame === 'moonster', id = prize ? 'stilts' : frame;
  if (!monster(id)) return null;
  const scale = prize ? prizeScale : 1, spec = prize ? MATADOR : MONSTER_SPEC[id];
  const { track, radius, limit } = spec, links = joints(id, prize ? prizeDrawing : undefined), beam = TRAVEL[id].beam, axles = beam ? 3 : 2;
  if (prize) for (const link of links) {
    link.pin = onPrize(link.pin); link.foot = onPrize(link.foot); link.length *= scale;
  }
  const poses = new Map<string, Place>();
  const move = (name: string) => { const p = place(); poses.set(name, p); return p; };
  const wheels = corners.slice(0, 2 * axles).map(c => move('wheel_' + c));
  const bars = links.map(({ kind }, i) => {
    const p = move('link' + i);
    if (kind === 'shock') poses.set('case' + i, { at: p.at, q: p.q });
    return p;
  });
  const axle = Array.from({ length: axles }, (_, i) => move('axle_' + corners[i * 2][0]));
  const lift = new Float32Array(6), sine = new Float64Array(3), cosine = new Float64Array(3), end: V = [0, 0, 0];
  const crew = place(), head = place(), loose = hinges?.length ? springs(hinges, id) : null;
  const arms = [place(), place()], [driver, , cab] = spec.eye, eye = MONSTER_SPEC[id].eye[1] * scale;
  const flower = place();
  let seen = false, caught = false, turnAtCatch = 0;
  const wheel = place(), motor = place(), flap = place(), pulley = place(), rpm = place(), speed = place();
  const centre = prize ? onPrize(crank(id)) : crank(id), fence: V = [0, centre[1] + .457 * scale, centre[2] - .223 * scale];
  const pulleyAt: V = [0, centre[1] + .252 * scale, centre[2] - .334 * scale];
  let parked = false, seat = false, phase = 0, rock = 0;
  const point = (out: V, [x, y, z]: V, i: number) => {
    if (i < 0) { out[0] = x; out[1] = y; }
    else {
      const a = cosine[i], b = sine[i];
      out[0] = x * a - (y - radius) * b;
      out[1] = axle[i].at[1] + x * b + (y - radius) * a;
    }
    out[2] = z;
  };
  const turn = (p: Place, angle: number) => { p.q[2] = Math.sin(angle * .5); p.q[3] = Math.cos(angle * .5); };
  return {
    reset() { loose?.reset(); phase = 0; },
    update(m) {
      loose?.update(m);
      parked = m.parked; seat = m.inside;
      const { car } = m;
      for (let i = 0; i < axles; i++) {
        const z = axleZ(id, i) * scale, p = axle[i];
        for (let j = 0; j < 2; j++) {
          const k = 2 * i + j, w = car.wheels[Math.min(i, 1) * 2 + j], { at, q } = wheels[k];
          steerAndSpin(q, w.steer * (i === 2 ? .22 : .5), -.5 * w.spin);
          // A negative stretch packs the extra radius in tenths of mm and the sidewall deflection.
          // Lower the whole axle with the hub. In car.ts the bottom spreads to meet the road.
          const grow = Math.round(Math.min(105, w.spinRate * w.spinRate * .042));
          const load = parked ? .032 : w.contact ? Math.min(.111, w.load / (id === 'pogo' ? 402000 : beam && i ? 719000 : 528000)) : 0;
          wheels[k].stretch = -1 - grow - 8 * load;
          lift[k] = grow * .0001 - load + w.travel + (i && beam ? (car.shed?.[2 + j] ?? 0) * (i === 2 ? 1 : -1) : 0);
          at[0] = (j - .5) * track; at[1] = radius + lift[k]; at[2] = z;
        }
        const left = lift[i * 2], right = lift[i * 2 + 1];
        const roll = Math.atan((right - left) / track);
        sine[i] = Math.sin(roll); cosine[i] = Math.cos(roll);
        p.at[1] = radius + .5 * (left + right); p.at[2] = z;
        p.q[2] = Math.sin(roll * .5); p.q[3] = Math.cos(roll * .5);
      }
      // A guest, ghost or parked truck cannot pick up the driver's rose.
      const since = m.camera && !m.parked ? m.race?.rose ?? 0 : 0;
      seen = since > .74;
      if (seen) {
        const t = Math.min(1, (since - .74) / .58), left = 1 - t, w = car.wheels[2], hub = wheels[2].at;
        const { at, q } = flower;
        at[0] = hub[0] - 3.62 * left; at[1] = hub[1] + left * (2.47 + 3.23 * t); at[2] = hub[2] + 1.06 * left;
        if (t === 1 && !caught) turnAtCatch = w.spin;
        caught = t === 1;
        steerAndSpin(q, w.steer * .5 - left * 1.27, caught ? -.5 * (w.spin - turnAtCatch) : left * 2.1);
      } else caught = false;
      for (let j = 0; j < links.length; j++) {
        const { kind, axle: i, from, pin, foot, length } = links[j], p = bars[j];
        point(p.at, pin, from);
        point(end, foot, i);
        const w = car.wheels[i ? 2 : 0];
        if (kind === 'ram') {
          const s = Math.sign(foot[0]), a = w.steer * (i === 2 ? .44 : 1), y = Math.sin(a), c = Math.cos(a);
          const z = Math.sign(foot[2]) * .166 * scale, arm = track * .5 - Math.abs(foot[0]);
          end[0] = s * (track * .5 - arm * c) + z * y; end[1] = wheels[2 * i + (s > 0 ? 1 : 0)].at[1] + .03 * scale;
          end[2] += s * arm * y + z * (c - 1);
        }
        between(p, end, length, kind === 'shaft' ? w.spin * 4.36 : 0);
      }
      phase = (phase + m.dt * car.rpm * Math.PI / 30) % (Math.PI * 2);
      rock = car.throttle * .063 + (car.rpm ? Math.sin(phase * 2) * .008 : 0);
      motor.at = centre; turn(motor, rock);
      const open = car.throttle * .694, sn = Math.sin(open), cs = Math.cos(open);
      flap.q[0] = sn * motor.q[3]; flap.q[1] = sn * motor.q[2]; flap.q[2] = cs * motor.q[2]; flap.q[3] = cs * motor.q[3];
      turn(pulley, rock - phase * 2);
      const steer = car.handwheel || car.wheels[0].steer * 3.2;
      turn(wheel, steer);
      // Keep the elbows beside the seat. The hands shuffle round the rim at the end of the driver's reach.
      const hand = .91 * Math.tanh(steer);
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1, p = arms[i];
        p.at[0] = driver + s * .238 * scale; p.at[1] = eye - .442 * scale; p.at[2] = cab - .109 * scale;
        end[0] = driver + s * .166 * Math.cos(hand) * scale; end[1] = eye + (s * .166 * Math.sin(hand) - .365) * scale; end[2] = cab - .387 * scale;
        between(p, end, .295 * scale, 0);
      }
      turn(rpm, 2.35 - 4.7 * car.rpm / limit); turn(speed, 2.35 - 4.7 * Math.min(1, car.speed / 46));
      turn(head, Math.max(-.17, Math.min(.17, m.push[0] * .006)));
      for (let i = 0; i < 2; i++) {
        const p = i ? pulley : flap, a = i ? pulleyAt : fence, y = a[1] - centre[1];
        p.at[0] = -Math.sin(rock) * y; p.at[1] = centre[1] + Math.cos(rock) * y; p.at[2] = a[2];
      }
    },
    pose(name, q, at) {
      if (seat && name === 'outside') return null;
      if (name === 'rose') return seen ? flower : null;
      if (name === 'motor') return motor;
      if (name === 'mouth') return flap;
      if (name === 'belt') return pulley;
      if (name === 'steering_wheel') { wheel.at = at; return wheel; }
      if (name === 'needle_rpm' || name === 'needle_speed') {
        const p = name === 'needle_rpm' ? rpm : speed; p.at = at; return p;
      }
      if (name === 'crew_codriver') return undefined;
      if (name.startsWith('crew_')) {
        if (parked) return null;
        if (name === 'crew_driver' || name.endsWith('_head')) { if (seat) return null; head.at = at; return head; }
        if (name === 'crew_one_L' || name === 'crew_one_R') return arms[name === 'crew_one_R' ? 1 : 0];
        crew.at = at; crew.q = q; return crew;
      }
      return name.startsWith('spring_') ? loose?.pose(name, seat) : poses.get(name);
    },
  };
}
