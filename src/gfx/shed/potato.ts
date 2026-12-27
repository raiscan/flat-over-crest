/** Everything in the front room moves except the plumbing. */
import type { Quat, Vec3, VehicleState } from '../../contracts.ts';
import { AGAIN, BULB, KERNELS, STANDARD, TEAR } from '../../shared/potato.ts';
import { clamp, lerp, saturate } from '../../shared/mathx.ts';
import { rotate } from '../mat.ts';
import { Figure } from './crew.ts';
import type { Act, Moment, Place } from './index.ts';

const { sin, cos, abs } = Math;
function place(): Place { return { at: [0, 0, 0], q: [0, 0, 0, 1] }; }
function tilt({ q }: Place, pitch: number, roll = 0) {
  const a = sin(pitch * .5), b = cos(pitch * .5), c = sin(roll * .5), d = cos(roll * .5);
  q[0] = a * d; q[1] = -a * c; q[2] = b * c; q[3] = b * d;
}

// Pairs of kernels. Work out where each pair comes down once, in the world, so they stay on the road as the sofa turns.
class Popcorn {
  private readonly pairs = Array.from({ length: KERNELS / 2 }, () => ({ there: [0, 0, 0] as Vec3, here: place(), flight: 0 }));
  private readonly from: Vec3 = [0, 0, 0];
  private readonly inverse: Quat = [0, 0, 0, 1];
  private launch?: VehicleState;
  private age = 6;
  private last = -1;
  private ready = -1;

  reset() { this.age = 6; this.last = this.ready = -1; }

  update(m: Moment, bounce: boolean) {
    const { car, reel, ground } = m, state = car.shed;
    if (m.parked || !state) { this.reset(); return; }
    const now = reel?.time ?? -1, dt = reel ? now - this.last : m.dt, seek = !!reel && (dt < 0 || dt > .18);
    this.last = now;
    let t = state[0] * AGAIN;
    if (seek && reel) {
      this.age = 6;
      // If the springs are already ready again, look back for the last hop still in sight.
      const sample = this.launch ??= structuredClone(car);
      if (t === AGAIN) for (let ago = 1.75; ago < 6 && now >= ago; ago += 1.75) {
        reel.sample(now - ago, sample);
        const ready = sample.shed?.[0] ?? 1;
        if (ready > 0 && ready < 1) { t = ago + AGAIN * ready; break; }
      }
    }
    // The other driver's picture may have the spring clock but no event. Ignore the wind-up at zero.
    if (bounce || t > 0 && (seek ? t !== AGAIN : this.age >= AGAIN && t < AGAIN && (this.ready <= 0 || this.ready === 1 && t < .15))) {
      let start = car;
      if (bounce && t > .1) t = 0;
      if (reel) {
        start = this.launch ??= structuredClone(car);
        reel.sample(Math.max(0, now - t + .012), start);
      }
      const a = this.from;
      a[0] = -.673; a[1] = 1.201 + (start.shed?.[3] ?? 0); a[2] = -.304;
      rotate(start.quat, a, a);
      for (let k = 0; k < 3; k++) a[k] += start.pos[k] - (reel ? 0 : t * start.vel[k]);
      for (let i = 0; i < this.pairs.length; i++) {
        const pair = this.pairs[i], b = pair.there;
        b[0] = (i - 2.5) * 1.15; b[1] = 2.24 + (i * 3 % 7) * .32; b[2] = .63 + .62 * (i % 3);
        rotate(start.quat, b, b);
        const vx = b[0] + start.vel[0], vy = b[1] + start.vel[1], vz = b[2] + start.vel[2];
        let floor = start.pos[1];
        for (let j = 0; j < 2; j++) {
          pair.flight = clamp((vy + Math.sqrt(Math.max(0, vy * vy + 21 * (a[1] - floor)))) / 10.5, .3, 1.85);
          const distance = (1 - Math.exp(-1.18 * pair.flight)) / 1.18;
          b[0] = a[0] + distance * vx; b[2] = a[2] + distance * vz;
          floor = ground?.height(b[0], b[2]) ?? start.pos[1];
        }
        b[1] = floor + .025;
      }
      this.age = t;
    } else this.age += Math.max(0, dt);
    this.ready = state[0];
    if (this.age >= 6) return;
    const q = car.quat, inv = this.inverse;
    inv[0] = -q[0]; inv[1] = -q[1]; inv[2] = -q[2]; inv[3] = q[3];
    for (let i = 0; i < this.pairs.length; i++) {
      const { here, there, flight } = this.pairs[i], a = this.from, b = here.at;
      const t = Math.min(flight, this.age), u = (1 - Math.exp(-1.18 * t)) / (1 - Math.exp(-1.18 * flight));
      b[0] = lerp(a[0], there[0], u) - car.pos[0]; b[2] = lerp(a[2], there[2], u) - car.pos[2];
      b[1] = lerp(a[1], there[1], t / flight) + 5.25 * t * (flight - t) - car.pos[1];
      rotate(inv, b, b);
      if (t < flight) tilt(here, (12 + i) * t, 7 * t);
      else for (let k = 0; k < 4; k++) here.q[k] = inv[k];
    }
  }
  pose(i: number) { return this.age < 6 ? this.pairs[i].here : null; }
}

export function act(): Act {
  const driver = new Figure('cook'), passenger = new Figure('guest');
  const pan = place(), footrest = place(), lamp = place(), skirt = place(), left = place(), right = place(), middle = place(), motor = place();
  const book = place(), bucket = place(), cup = place(), channel = [place(), place(), place()];
  const headlamp = { at: [...BULB] as Vec3, turn: -.04 };
  const cat = place(), tail = place(), pillow = place();
  const corn = new Popcorn(), spill = place(), spring = place(), fluff = [place(), place(), place()];
  let wet = 1, burst = -1, hooked = false, inside = false, parked = false, swing = 0, sway = 0, fore = 0, side = 0, rise = 0;
  return {
    headlamp,
    reset() { corn.reset(); wet = 1; burst = -1; fore = side = swing = sway = rise = 0; },
    update(m) {
      const { car, push, time } = m, s = car.shed;
      parked = m.parked; inside = m.inside;
      const up = parked ? 0 : s?.[1] ?? 0, out = parked ? 0 : s?.[2] ?? 0, back = parked ? 0 : s?.[3] ?? 0;
      const a = parked ? 0 : car.handwheel, grip = clamp(a, -.91, .91), v = sin(.5 * a);
      pan.q[1] = v * .445; pan.q[2] = v * .896; pan.q[3] = cos(.5 * a);
      const angle = out * 1.85, y = .764 - .479 * cos(angle) + .176 * sin(angle), z = -.381 - .479 * sin(angle) - .176 * cos(angle);
      const air = parked ? 0 : car.airTime;
      const hop = saturate(3 * air);
      let bounce = false, knock = 0;
      for (let i = 0; i < m.events.length; i++) {
        const e = m.events[i];
        if (e.type === 'trick' && e.what === 'bounce') bounce = true;
        if (e.type === 'impact' && e.kind !== -1) knock = Math.max(knock, e.speed);
      }
      corn.update(m, bounce);
      if (burst >= 0) burst += m.dt;
      if (knock > 6 && (burst < 0 || burst > .75)) burst = 0;
      wet += m.dt;
      if (bounce || wet > .56 && (knock > 3 || abs(up) > .072 || abs(push[0]) > 14)) wet = 0;
      if (parked) { wet = 1; burst = -1; }
      if (wet < .57) {
        spill.at[0] = .929 + wet * .86; spill.at[1] = 1.125 + wet * (2.3 - 5.6 * wet); spill.at[2] = -.175 + wet * wet;
        tilt(spill, wet * 5, -wet * 6);
      }
      if (burst >= 0) {
        const jump = Math.exp(-3 * burst);
        spring.at[0] = TEAR[0]; spring.at[1] = TEAR[1]; spring.at[2] = TEAR[2] - .315 * jump * cos(24 * burst);
        tilt(spring, -.47 + jump * sin(29 * burst) - 3 * back, .3 * sin(18 * burst));
        if (burst < 1.12) for (let i = 0; i < 3; i++) {
          const f = fluff[i], t = burst, spread = Math.sqrt(t);
          f.at[0] = TEAR[0] + (1.37 * i - .97) * spread;
          f.at[1] = TEAR[1] + t * (2.96 + .94 * i - 4.87 * t);
          f.at[2] = TEAR[2] + (1.88 - .54 * i) * spread + .23 * car.speed * t;
          tilt(f, 4 * t + i * 2, (i - 1.4) * 9 * t);
        }
      }
      driver.seated(.52, .795 + up, .012); passenger.seated(-.52, .795 + back, .012);
      driver.lean = .056 - .143 * out; passenger.lean = .027 - .172 * out;
      driver.bank = push[0] * .007; passenger.bank = push[0] * .012;
      driver.nod = -.55 * up; passenger.nod = .31 - .34 * out - back;
      for (let k = -1; k <= 1; k += 2) {
        const r = k * .159, high = r * sin(grip);
        driver.hand(k, .52 + r * cos(grip), 1.109 + .896 * high, -.422 - .445 * high);
        driver.knee(k, k * (.08 + 1.8 * out), .62 - .74 * out, -1);
        passenger.knee(k, k * (.08 + .9 * out), .62 - .65 * out, -1);
        driver.foot(k, .52 + k * (.132 + .035 * out), y, z); passenger.foot(k, -.52 + k * (.132 + .035 * out), y, z);
      }
      passenger.hand(-1, -.73, 1.07 + back, -.304).hand(1, -.316, 1.09 + back, -.345);
      driver.solve(m); passenger.solve(m, false);
      book.at = passenger.grip(1); bucket.at = passenger.grip(-1);
      tilt(book, -back * 1.7, -.13 + .021 * push[0]); tilt(bucket, -.13 * out + back * 2.5, .027 * push[0]);
      tilt(cup, .015 * push[2] + up * 1.4, .026 * push[0] - .4 * out);
      const speed = Math.round(abs(car.speed) * 3.6);
      for (let i = 0, div = 100; i < 3; i++, div /= 10) tilt(channel[i], Math.floor(speed / div) % 10 * Math.PI / 5);
      tilt(footrest, angle);
      rise += ((up + back) * .5 - rise) * Math.min(1, 15 * m.dt);
      right.at[1] = .595 + up; left.at[1] = .595 + back; middle.at[1] = .595 + rise;
      // A long brass stem. The shade keeps swinging after the push has gone.
      if (parked) fore = side = swing = sway = rise = 0;
      const n = Math.ceil(Math.min(m.dt, .16) * 90), dt = Math.min(.16, m.dt) / (n || 1);
      for (let i = 0; i < n && !parked; i++) {
        fore += dt * (-49 * swing - 3.2 * fore - .45 * push[2] + .32 * push[1] + 9 * (up + back));
        side += dt * (-51 * sway - 3.5 * side + .51 * push[0]);
        swing = clamp(swing + dt * fore, -.23, .22); sway = clamp(sway + dt * side, -.035, .21);
      }
      tilt(lamp, swing, sway);
      const bulb = headlamp.at;
      for (let k = 0; k < 3; k++) bulb[k] = BULB[k] - STANDARD[k];
      rotate(lamp.q, bulb, bulb);
      for (let k = 0; k < 3; k++) bulb[k] += STANDARD[k];
      // Asleep, facing the chase camera. Just a twitch at the tip of the tail.
      hooked = air > .025;
      tilt(cat, -.026 * sin(time * 2.1) + Math.max(0, up) * .3, Math.max(0, back) * .5);
      tilt(tail, .07 * sin(time * 2.8) - 2 * swing, .105 * cos(time * 3.4) + .7 * hop - 1.5 * sway);
      pillow.at[0] = -.008 * push[0]; pillow.at[1] = .891 + rise + .577 * Math.max(0, sin(Math.min(1, air * .87) * Math.PI));
      pillow.at[2] = .046 - .14 * hop;
      tilt(pillow, rise * 2 + swing + .49 * hop, .154 + .023 * push[0] - 1.2 * hop);
      tilt(skirt, parked ? 0 : -.009 * car.speed - .3 * sin(26 * time) * Math.min(1, abs(car.speed) / 20) - rise * 3, push[0] * .002);
      tilt(motor, parked ? 0 : (.003 + .009 * car.throttle) * sin(time * 52));
    },
    pose(name, _, at) {
      if (inside && (name === 'crew_cook_chest' || name.startsWith('crew_cook_arm_'))) return null;
      const who = driver.pose(name); if (who !== undefined) return who;
      const other = passenger.pose(name); if (other !== undefined) return other;
      if (name === 'book') return parked ? null : book;
      if (name === 'bucket') return parked ? null : bucket;
      if (name === 'claws') return hooked ? undefined : null;
      if (name.startsWith('pop')) return corn.pose(name.charCodeAt(3) - 48);
      if (name === 'spill') return wet < .57 ? spill : null;
      if (name === 'spring') return burst >= 0 ? spring : null;
      if (name.startsWith('fluff')) return burst >= 0 && burst < 1.12 ? fluff[name.charCodeAt(5) - 48] : null;
      if (parked) return;
      if (name.startsWith('channel')) { const drum = channel[name.charCodeAt(7) - 48]; drum.at = at; return drum; }
      switch (name) {
        case 'cat': cat.at = at; return cat;
        case 'tail': tail.at = at; return tail;
        case 'pillow': return pillow;
        case 'footrest': footrest.at = at; return footrest;
        case 'left': left.at[0] = at[0]; left.at[2] = at[2]; return left;
        case 'right': right.at[0] = at[0]; right.at[2] = at[2]; return right;
        case 'middle': middle.at[2] = at[2]; return middle;
        case 'standard': lamp.at = at; return lamp;
        case 'hem': case 'skirt': skirt.at = at; return skirt;
        case 'pan': pan.at = at; return pan;
        case 'cup': cup.at = at; return cup;
        case 'motor': motor.at = at; return motor;
      }
    },
  };
}
