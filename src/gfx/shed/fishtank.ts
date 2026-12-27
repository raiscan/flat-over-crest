/** A run of links advances one pitch, then the next link takes its place. Both lengths travel on the tape in wheel.spin. */
import { CAR_SPEC, type Quat, type Vec3, type VehicleState } from '../../contracts.ts';
import { height as muzzleHeight, muzzle, reload } from '../../shared/fishtank.ts';
import { clamp, lerp, saturate } from '../../shared/mathx.ts';
import type { Act, Moment, Place } from './index.ts';

const { sin, cos, PI } = Math, pitch = .14, radius = .287;
// Name, height and station at each end, links, direction. Also used by the drawing.
export const runs = [
  ['sole', .039, -1.4, .039, 1.4, 20, 1], ['return', .713, -.98, .713, .98, 14, -1],
  ['climb', .37, -2.145, .039, -1.4, 6, 1], ['fall', .039, 1.4, .37, 2.145, 6, 1],
  ['feed', .91, -1.955, .713, -.98, 7, -1], ['slack', .713, .98, .91, 1.955, 7, -1],
] as const;

function place(): Place { return { q: [0, 0, 0, 1], at: [0, 0, 0] }; }
function put(p: Place, x: number, y: number, z: number, yaw = 0, tilt = 0, roll = 0) {
  const a = sin(yaw / 2), b = cos(yaw / 2), c = sin(tilt / 2), d = cos(tilt / 2), e = sin(roll / 2), f = cos(roll / 2), q = p.q;
  p.at[0] = x; p.at[1] = y; p.at[2] = z;
  q[0] = b * c * f + a * d * e; q[1] = a * d * f - b * c * e; q[2] = b * d * e - a * c * f; q[3] = b * d * f + a * c * e;
}

function belt(parts: Record<string, Place>, side: number) {
  const tag = side ? 'R' : 'L', x = (side - .5) * CAR_SPEC.fishtank.track;
  const rollers = Array.from({ length: 7 }, (_, i) => parts['roller' + tag + i] = place());
  const drive = parts['drive' + tag] = place(), idler = parts['idler' + tag] = place();
  const strips = runs.map(([name]) => parts[name + tag] = place());
  return ({ car, parked }: Moment) => {
    const a = car.wheels[side], b = car.wheels[side + 2], dist = parked ? 0 : (a.spin + b.spin) * .5 * CAR_SPEC.fishtank.radius;
    const step = dist - pitch * Math.round(dist / pitch), front = parked ? 0 : a.travel, back = parked ? 0 : b.travel;
    for (let i = 0; i < 7; i++) {
      const end = i === 0 || i === 6;
      put(rollers[i], x, end ? .63 : .348 + lerp(front, back, (i - 1) / 4), end ? (i === 0 ? -2.02 : 2.02) : (i - 3) * .675, 0, -dist / (end ? radius : .31));
    }
    put(drive, x, .63, -2.02, 0, -step / radius); put(idler, x, .63, 2.02, 0, -step / radius);
    for (let i = 0; i < runs.length; i++) {
      const line = runs[i], y = line[1], z = line[2], h = line[3], end = line[4], advance = step * line[6];
      const u = Math.abs(z) > 1.5 ? 0 : lerp(front, back, .5 + z / 2.8), v = Math.abs(end) > 1.5 ? 0 : lerp(front, back, .5 + end / 2.8);
      const slope = Math.atan2(h + v - y - u, end - z);
      put(strips[i], x, (y + u + h + v) / 2 + sin(slope) * advance, (z + end) / 2 + cos(slope) * advance, 0, Math.atan2(h - y, end - z) - slope);
    }
  };
}

export function act(): Act {
  const parts: Record<string, Place> = Object.create(null), left = belt(parts, 0), right = belt(parts, 1);
  const turret = parts.turret = place(), barrel = parts.barrel = place(), water = parts.water = place(), fish = parts.admiral = place(), head = parts.crew_track = place();
  const shoal = catchOfDay(parts), whip = parts.whip = place();
  const cap = parts.cap = place(), needle = parts.load_fish = place();
  let parked = false, inside = false;
  return {
    update(m) {
      left(m); right(m); shoal(m); parked = m.parked; inside = m.inside;
      const s = m.car.shed, yaw = parked ? 0 : s?.[1] ?? 0, elapsed = (s?.[0] ?? 1) * reload, t = s?.[3] || m.time;
      const recoil = parked ? 0 : .37 * saturate(elapsed * 24) * (1 - saturate((elapsed - .05) * 3.4)) ** 2;
      const wave = parked ? 0 : Math.exp(-3.7 * elapsed) * sin(19 * elapsed), x = .557 * cos(yaw), z = .38 - .557 * sin(yaw);
      put(needle, 0, 2.06, .918, 0, 0, -1.5 * PI * (s?.[0] ?? 1));
      put(turret, 0, 1.38, .38, yaw);
      const speed = parked ? 0 : saturate(Math.abs(m.car.speed) / 22);
      put(whip, 1, 1.296, 1.792, .39 + .25 * sin(10 * t), .09 + speed * (.23 + .061 * sin(24 * t)), .025 * sin(6 * t) - .016 * m.push[0]);
      put(barrel, recoil * sin(yaw), 1.38 - .116 * recoil, .38 + recoil * cos(yaw), yaw);
      put(head, -.409, 1.52 - .12 * saturate(sin(yaw) * 1.8), -.93, .25 * m.car.handwheel, m.push[2] * .008);
      // The bowl turns with the turret. Its free surface answers to the hull and even after the kick it rings for a second.
      const tilt = clamp(.033 * m.push[2] + .63 * cos(yaw) * wave, -.47, .47), roll = clamp(-.034 * m.push[0] + .13 * sin(2 * yaw), -.42, .42);
      put(water, x, 2.365, z, 0, tilt, roll);
      const startle = saturate(elapsed * 6) * (1 - saturate((elapsed - .62) * 2));
      // The cap comes down just after the fish, at a slight angle.
      const bounce = Math.abs(sin(10 * elapsed)) * Math.exp(-5 * elapsed), look = yaw + (parked ? .46 : 1.13 + .74 * sin(t * 2.6)) * cos(yaw / 2) + .23 * sin(t * 3) + PI * startle;
      const height = 2.303 + .015 * sin(t * 3) + .09 * wave;
      put(cap, x + .075 * roll, height + .212 * bounce, z + .07 * tilt, look, -.12 + .34 * wave, -.14 * sin(t * 4) + .76 * bounce);
      put(fish, x + .075 * roll, height, z + .07 * tilt, look, -.12 + .34 * wave, -.14 * sin(t * 4));
    },
    pose(name: string, _q: Quat, _at: Vec3) {
      if (!inside && (name === 'eyepiece' || name === 'load_fish' || name === 'needle_rpm' || name === 'needle_speed')) return null;
      if (parked && name === 'crew_track') return null;
      return parts[name];
    },
  };
}

// The last three haddock. Their places are in the world, even after the tank has gone round the corner.
// Keep the launch, not a running integration: stopping, slow motion and going backwards through a shot all work.
class Haddock {
  readonly pose = place();
  readonly origin: Vec3 = [0, 0, 0];
  serial = 0; start = 0; x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0; yaw = 0; land = 0; slap = false;

  fire(car: VehicleState, ground: Moment['ground']) {
    const s = car.shed!, back = s[1] > 1.5, q = car.quat, p = car.pos, age = s[0] * reload;
    this.start = s[3] - age; this.serial = Math.round(s[2]); this.slap = back && this.serial % 3 === 0;
    const dx = 2 * (q[0] * q[2] + q[3] * q[1]), dy = 2 * (q[1] * q[2] - q[3] * q[0]), dz = 1 - 2 * (q[0] * q[0] + q[1] * q[1]);
    const out = back ? 20 : -18, v = car.vel;
    muzzle(car, this.origin);
    this.x = this.origin[0] - v[0] * age; this.y = this.origin[1] - v[1] * age; this.z = this.origin[2] - v[2] * age;
    this.yaw = Math.atan2(dx, dz);
    const sideways = this.serial % 2 ? -2.8 : 2.8;
    this.vx = v[0] + out * dx + sideways * dz; this.vy = clamp(v[1] + out * dy, -4, 5) + 2.65; this.vz = v[2] + out * dz - sideways * dx;
    // Find the first patch of ground it reaches, not the height of the road under the tank.
    this.land = 0;
    for (let i = 1; i <= 72; i++) {
      const t = i / 24, k = t / (1 + .52 * t);
      this.land = t;
      if (this.y + t * (this.vy - 4.905 * t) < (ground?.height(this.x + this.vx * k, this.z + this.vz * k) ?? p[1]) + .09) break;
    }
  }

  show({ car, ground, camera }: Moment): Place | undefined {
    const age = car.shed![3] - this.start;
    if (!this.serial || age < 0) return;
    const air = Math.min(this.land, age), slide = age - air, travel = air / (1 + .52 * air) + .19 * (1 - Math.exp(-2.8 * slide));
    let x = this.x + this.vx * travel, z = this.z + this.vz * travel, y = this.y + air * (this.vy - 4.905 * air);
    const flat = saturate(slide * 6), flop = Math.abs(sin(14 * slide)) * Math.exp(-4 * slide);
    let yaw = this.yaw + 1.28 * cos(9 * air), roll = (1 - flat) * sin(11 * air) * 1.3, tilt = 1.57 * flat + .36 * sin(18 * air) * (1 - flat) + .6 * flop;
    if (slide > 0) y = (ground?.height(x, z) ?? this.y - muzzleHeight) + .097 + .29 * flop;
    // One in three sticks to the chase camera for a beat. Keep the road clear above it.
    if (this.slap && camera?.mode === 'chase' && camera.back[0] * sin(this.yaw) + camera.back[2] * cos(this.yaw) > .65 && age > .045 && age < .78) {
      const a = saturate((age - .045) / .138), fall = saturate((age - .27) / .46);
      const right = .13 - .19 * fall, up = -.095 - .86 * fall * fall + .047 * sin(34 * age) * (1 - fall);
      const c = camera.pos, r = camera.right, u = camera.up, b = camera.back, d = 1.06 - .08 * sin(23 * (age - .18));
      x = lerp(x, c[0] + r[0] * right + u[0] * up - b[0] * d, a);
      y = lerp(y, c[1] + r[1] * right + u[1] * up - b[1] * d, a);
      z = lerp(z, c[2] + r[2] * right + u[2] * up - b[2] * d, a);
      yaw += a * Math.atan2(sin(Math.atan2(b[0], b[2]) - yaw), cos(Math.atan2(b[0], b[2]) - yaw));
      tilt = lerp(tilt, -Math.asin(clamp(b[1], -1, 1)), a); roll = lerp(roll, -.23 - .61 * fall + .085 * sin(26 * age), a);
    }
    const p = car.pos, q = car.quat, o = this.pose;
    x -= p[0]; y -= p[1]; z -= p[2];
    if (x * x + y * y + z * z > 140 * 140) return;
    // The car draws its parts in its own coordinates. Undo its turn, including pitch and bank.
    const a = -q[0], b = -q[1], c = -q[2], w = q[3], i = 2 * (b * z - c * y), j = 2 * (c * x - a * z), k = 2 * (a * y - b * x);
    put(o, x + w * i + b * k - c * j, y + w * j + c * i - a * k, z + w * k + a * j - b * i, yaw, tilt, roll);
    const e = o.q[0], f = o.q[1], g = o.q[2], h = o.q[3];
    o.q[0] = w * e + a * h + b * g - c * f; o.q[1] = w * f + b * h + c * e - a * g;
    o.q[2] = w * g + c * h + a * f - b * e; o.q[3] = w * h - a * e - b * f - c * g;
    return o;
  }
}

function catchOfDay(parts: Record<string, Place | null>) {
  const fish = [new Haddock(), new Haddock(), new Haddock()], names = ['haddockA', 'haddockB', 'haddockC'];
  let last = 0, time = 0, sample: VehicleState | undefined, tape: Moment['reel'];
  return (m: Moment) => {
    const s = m.car.shed, reel = m.reel, n = Math.max(0, Math.floor((s?.[2] ?? 0) + .001)), now = s?.[3] ?? 0;
    if (s && !m.parked) {
      if (reel !== tape) { for (let i = 0; i < fish.length; i++) fish[i].serial = 0; last = 0; tape = reel; }
      if (reel && n && (now < time || now > time + .2 || n !== last)) {
        // After a seek find the launches by number. Only the short stretch since the last reset matters.
        sample ??= structuredClone(m.car);
        for (let k = n; k > 0 && k > n - fish.length; k--) {
          const f = fish[k % fish.length];
          if (f.serial === k && f.start <= now) continue;
          let lo = Math.max(0, reel.time - now - .05), hi = reel.time;
          while (hi - lo > .002) { const mid = (lo + hi) * .5; reel.sample(mid, sample); if ((sample.shed?.[2] ?? 0) < k - .001) lo = mid; else hi = mid; }
          reel.sample(hi, sample); if (sample.shed) f.fire(sample, m.ground);
        }
      } else if (n && n !== last && s[0] < .2) fish[n % fish.length].fire(m.car, m.ground);
      last = n; time = now;
    }
    for (let i = 0; i < fish.length; i++) {
      const f = fish[i]; if (!n && !m.parked) f.serial = 0;
      parts[names[i]] = s && !m.parked && f.serial <= n && f.serial > n - fish.length ? f.show(m) ?? null : null;
    }
  };
}
