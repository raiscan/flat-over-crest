/** Everything up to the grips turns about the sloping steering head. The rider's hands follow the grips. */
import { CAR_SPEC, Surface, type Quat, type ShedCar, type Vec3 as V } from '../../contracts.ts';
import { FRAME, TUMBLE } from '../../shared/bikes.ts';
import { clamp, lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import { Figure } from './crew.ts';
import type { Act, Place } from './index.ts';

const { sin, cos, atan2 } = Math;
const pose = (): Place => ({ q: [0, 0, 0, 1], at: [0, 0, 0] });
const set = (o: V, x: number, y: number, z: number) => { o[0] = x; o[1] = y; o[2] = z; };
function axis(q: Quat, x: number, y: number, z: number, a: number) {
  const s = sin(a * .5); q[0] = x * s; q[1] = y * s; q[2] = z * s; q[3] = cos(a * .5);
}
function mul(q: Quat, a: Quat, b: Quat) {
  const x = a[0], y = a[1], z = a[2], w = a[3], i = b[0], j = b[1], k = b[2], l = b[3];
  q[0] = x * l + w * i + y * k - z * j; q[1] = y * l + w * j + z * i - x * k;
  q[2] = z * l + w * k + x * j - y * i; q[3] = w * l - x * i - y * j - z * k;
}
function rotate(out: V, q: Quat, x: number, y: number, z: number) {
  const a = 2 * (q[1] * z - q[2] * y), b = 2 * (q[2] * x - q[0] * z), c = 2 * (q[0] * y - q[1] * x);
  set(out, x + q[3] * a + q[1] * c - q[2] * b, y + q[3] * b + q[2] * a - q[0] * c, z + q[3] * c + q[0] * b - q[1] * a);
}
const copy = (o: V, v: V) => set(o, v[0], v[1], v[2]);

export function act(id: ShedCar): Act {
  const raid = id === 'puddle', spec = CAR_SPEC[id], { rake, grip, pivot } = raid ? FRAME.puddle : FRAME.margherita;
  const half = spec.wheelbase * .5, r = spec.radius, back = spec.rear?.[0] ?? r, shaft = Math.tan(rake);
  const [px, py, pz] = grip, [height, aft] = pivot, length = Math.hypot(half - aft, height - back), rest = atan2(height - back, half - aft);
  const rider = new Figure('rider'), bar = pose(), slider = pose(), swing = pose(), front = pose(), rear = pose(), loose = pose(), tmp = pose(), stand = pose(), upright = pose();
  const hand: V = [0, 0, 0];
  let parked = false, fall = 0, rpm = 0, speed = 0;
  axis(stand.q, 0, 0, 1, .165);

  function steered(o: V, x: number, y: number, z: number) {
    rotate(o, bar.q, x, y - r, z + half); o[1] += r; o[2] -= half;
  }

  return {
    update(m) {
      const { car } = m, f = car.wheels[0], b = car.wheels[2], q = car.quat, state = car.shed;
      parked = m.parked; rpm = car.rpm; speed = Math.abs(car.speed);
      const steer = parked ? .43 : f.steer, travel = parked ? 0 : f.travel;
      const lean = atan2(2 * (q[0] * q[1] + q[2] * q[3]), 1 - 2 * (q[0] * q[0] + q[2] * q[2]));
      fall = (state?.[1] ?? 0) / TUMBLE;
      axis(bar.q, 0, cos(rake), sin(rake), steer); set(bar.at, 0, r, -half);
      set(slider.at, 0, r + travel, -half + travel * shaft);
      copy(front.at, slider.at);
      axis(front.q, 1, 0, 0, -f.spin); mul(front.q, bar.q, front.q);
      const angle = Math.asin(clamp((height - back - (parked ? 0 : b.travel)) / length, -1, 1));
      axis(swing.q, 1, 0, 0, angle - rest); set(swing.at, 0, height, aft);
      set(rear.at, 0, height - length * sin(angle), aft + length * cos(angle));
      axis(rear.q, 1, 0, 0, -b.spin * r / back);
      const up = raid ? state?.[2] ?? 0 : 0, wave = raid ? state?.[3] ?? 0 : 0;
      const rough = smoothstep(.03, .105, Math.max(Math.abs(f.travel), Math.abs(b.travel)));
      const standing = raid ? Math.max(rough * (1 - up), smoothstep(.01, .17, car.airTime)) * smoothstep(2, 8, speed) : 0;
      const hang = clamp(-lean * .95, -.64, .64), fast = smoothstep(12, 39, speed);
      if (raid) rider.pegs(0, 1.006, .207, standing, hang, up);
      else { rider.seated(.054 * hang, .847, .186); rider.lean = .105; rider.bank = -.2 * hang; }
      rider.lean += (.34 * fast + .16 * up + .097 * car.brake) * (1 - wave) - .42 * wave;
      rider.nod = -.067 + .24 * up; rider.look = lean * .44;
      const dirt = f.surface !== Surface.Tarmac && f.surface !== Surface.WetTarmac;
      const dab = dirt ? smoothstep(.25, .58, Math.abs(lean)) * (1 - smoothstep(11, 19, speed)) * (1 - standing) : 0;
      for (let s = -1; s <= 1; s += 2) {
        const foot = s * lean < 0 ? dab : 0;
        steered(hand, px * s, py, pz);
        rider.hand(s, lerp(hand[0], .75 * s, wave), lerp(hand[1], 1.99, wave), lerp(hand[2], .16, wave));
        rider.foot(s, s * ((raid ? .19 : .154) + .175 * foot), (raid ? .38 : .232) - .058 * foot, (raid ? .056 : -.17) - (raid ? .46 : .19) * foot);
        rider.knee(s, s * (raid ? .27 : .46), .35, -1);
      }
      rider.solve(m);
      axis(upright.q, 0, 0, 1, -lean * smoothstep(0, .125, Math.abs(fall)) * (1 - smoothstep(.86, 1, Math.abs(fall))));
    },
    pose(name, turn, at) {
      const who = rider.pose(name);
      if (who !== undefined) {
        if (!who || !fall) return who;
        rotate(loose.at, upright.q, who.at[0], who.at[1], who.at[2]); mul(loose.q, upright.q, who.q);
        return loose;
      }
      let part: Place;
      if (name === 'wheel_FL' || name === 'wheel_FR') part = front;
      else if (name === 'wheel_RL' || name === 'wheel_RR') part = rear;
      else if (name === 'bars') part = bar;
      else if (name === 'slider') { part = slider; part.q = bar.q; }
      else if (name === 'swingarm') part = swing;
      else if (name === 'needle_rpm' || name === 'needle_speed') {
        const fraction = name === 'needle_rpm' ? rpm / (raid ? 12000 : 10000) : speed * 3.6 / (raid ? 200 : 120);
        axis(tmp.q, 0, sin(.77), cos(.77), 2.27 - 4.54 * saturate(fraction));
        mul(tmp.q, bar.q, tmp.q); steered(tmp.at, at[0], at[1], at[2]); part = tmp;
      } else {
        if (!parked) return name === 'stand' ? null : undefined;
        rotate(loose.at, stand.q, at[0], at[1], at[2]); mul(loose.q, stand.q, turn); return loose;
      }
      if (!parked) return part;
      rotate(loose.at, stand.q, part.at[0], part.at[1], part.at[2]); mul(loose.q, stand.q, part.q);
      return loose;
    },
  };
}
