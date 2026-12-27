/** A straight face at both ends. The reader lets the book hang by its cord while he is flying. */
import type { Vec3 as V } from '../../contracts.ts';
import { clamp, lerp, smoothstep } from '../../shared/mathx.ts';
import { angles, Figure, offset, turn, LOWER, SHIN } from './crew.ts';
import { habits } from './onesies/index.ts';
import { pig as original } from './onesies/pig.ts';
import { attach, type Fitting } from './onesies/habits.ts';
import type { Act, Moment, Place } from './index.ts';

const { sin, cos, abs, atan2, PI } = Math, R = .1525;
const part = (): Place => ({ at: [0, 0, 0], q: [0, 0, 0, 1] });
const set = (v: V, x: number, y: number, z: number) => { v[0] = x; v[1] = y; v[2] = z; };
const origin: V = [0, 0, 0];

// Set just the lower limbs about the eyes. Their ends are close enough to cross the lens as the camera steadies itself in a bend.
function inHand(p: Place, eye: Place, length: number, x: number, y: number, depth: number, pitch: number, roll: number) {
  angles(p.q, 0, pitch, roll); turn(p.q, eye.q, p.q);
  offset(p.at, eye.at, eye.q, x, y, -depth); offset(p.at, p.at, p.q, 0, length, 0);
}

export function act(): Act {
  const driver = new Figure('driver'), pig = new Figure('pig');
  const boots = [part(), part()], tyre = part(), deck = part(), cap = part(), book = part(), ears = [part(), part()];
  const shin = driver.pose('crew_driver_shin_L')!;
  const shins = [pig.pose('crew_pig_shin_L')!, pig.pose('crew_pig_shin_R')!];
  const gloves = [driver.pose('crew_driver_sleeve_L')!, driver.pose('crew_driver_sleeve_R')!];
  const mitts = [pig.pose('crew_pig_sleeve_L')!, pig.pose('crew_pig_sleeve_R')!];
  const wing = new Map<string, Place>();
  for (const side of ['L', 'R']) for (let n = 0; n < 5; n++) wing.set('wing_' + side + n, part());
  const leaves = [...wing.values()], shoulder = part(), loose = part(), upright = part(), eye = part(), inv = part();
  const helmet = pig.pose('crew_pig_head')!, chest = pig.pose('crew_pig_chest')!;
  const parts = Array.from({ length: 8 }, part);
  const f = { pig, driver, chest, head: helmet, book, ears, wings: leaves, parts } as Fitting;
  let habit = original;
  const headlamp = { at: [0, 0, 0] as V, turn: 0 };
  let parked = false, standing = false, inside = false, spread = 0, visor = 0, off = 0, tether = 0;

  function seat(m: Moment, roll: number, recoil: number) {
    const c = m.camera!, p = m.car.pos, q = m.car.quat, a = inv.q;
    a[0] = -q[0]; a[1] = -q[1]; a[2] = -q[2]; a[3] = q[3];
    angles(eye.q, atan2(c.back[0], c.back[2]), -Math.asin(c.back[1]), atan2(c.right[1], c.up[1]));
    turn(eye.q, a, eye.q); offset(eye.at, origin, a, c.pos[0] - p[0], c.pos[1] - p[1], c.pos[2] - p[2]);
    // The leading leg runs out below the frame. Turn it about the top of the laced boot.
    offset(shin.at, boots[0].at, boots[0].q, 0, .115, 0);
    angles(shin.q, 0, 1.19, 0); offset(shin.at, shin.at, shin.q, 0, SHIN - .115, 0);
    const width = Math.tan(c.fov / 2) * (m.aspect || 16 / 9);
    // On one hard landing in three, a pair of pink mitts grab the visor for at most a third of a second.
    visor = smoothstep(.33, .58, -recoil) * (1 - smoothstep(.87, 1, -recoil));
    for (let i = 0; i < 2; i++) {
      const d = i * 2 - 1;
      const x = d * (.325 * width - .013), y = -.102 + .44 * spread + .034 * d * roll + .014 * sin(m.time * 4 + d) - .039 * abs(recoil);
      inHand(shins[i], eye, SHIN, x + d * (habit.toeRoom ?? .01), y, .334, -.035, -.33 * d - .14 * roll);
      inHand(gloves[i], eye, LOWER, x - d * .052, y + .04, .29, -.19, (PI + .57) * d);
      if (visor) inHand(mitts[i], eye, LOWER, .081 * d, .23 - .208 * visor, .221, -.29, -.56 * d);
    }
  }

  return {
    headlamp,
    update(m) {
      const { car } = m, q = car.quat, s = car.shed, front = car.wheels[0], back = car.wheels[2];
      standing = m.parked && !!m.standing; parked = m.parked && !standing; inside = !m.parked && m.inside;
      const roll = atan2(2 * (q[0] * q[1] + q[2] * q[3]), 1 - 2 * (q[0] * q[0] + q[2] * q[2]));
      const pitch = Math.asin(clamp(2 * (q[0] * q[3] - q[1] * q[2]), -1, 1)), press = (front.travel + back.travel) * .5;
      const high = m.parked ? R : R + press + .065 * abs(sin(roll)), tip = m.parked ? .338 : .19 * car.brake - .048 * car.throttle;
      set(tyre.at, 0, high, 0); angles(tyre.q, 0, m.parked ? 0 : -(front.spin + back.spin) * .5, 0);
      set(deck.at, 0, high, 0); angles(deck.q, 0, tip, 0);
      const k = (s?.[1] ?? 0) % 1, ride = s?.[2] ?? 0, recoil = s?.[3] ?? 0;
      const phase = (s?.[0] ?? 1) * 3, beat = sin(phase * 31), land = abs(recoil), wind = smoothstep(19, 26, car.speed);
      off = smoothstep(0, .12, k) * (1 - smoothstep(.88, 1, k)); visor = 0;
      habit = habits[m.mate ?? 'rory'] ?? original;
      f.m = m; f.parked = parked; f.standing = standing; f.head = parked ? cap : helmet;
      f.pitch = pitch; f.roll = roll; f.k = k; f.off = off; f.ride = ride; f.phase = phase;
      f.beat = beat; f.recoil = recoil; f.land = land; f.wind = wind; spread = 0;
      if (standing) {
        // Notes under the right arm. Leave the other hand free for the cup of tea.
        const x = .608, y = .929;
        pig.seated(x, y, 0);
        pig.foot(-1, x - .142, 0, .042).foot(1, x + .148, 0, -.048);
        pig.hand(-1, x - .284, .845, -.13).elbow(-1, -.74, -.5, .89);
        pig.hand(1, x + .187, .995, -.225).elbow(1, .39, -.45, 1);
        set(book.at, x + .186, 1.096, -.067); angles(book.q, 1.43, -.06, .26);
        f.spread = tether = 0; habit.before?.(f); pig.solve();
      } else if (!parked) {
        const push = .16 * car.throttle - .22 * car.brake + .12 * wind;
        const dip = .176 * sin(PI * smoothstep(.48, 1, land)), crouch = clamp(press * .68 + dip, -.035, .22);
        const h = high + .856 - crouch, z = -.106 * push;
        driver.seated(0, h, z); driver.yaw = -1.37; driver.twist = 1.02; driver.look = .35;
        driver.lean = push + .065 - pitch * .45; driver.bank = -.19 * roll;
        // The board checks, the driver goes over the nose. The co-driver only discovers the ground much later.
        const way = Math.floor(s?.[1] ?? 0) % 2 ? -1 : 1;
        const fly = smoothstep(0, .091, k) * (1 - smoothstep(.35, .49, k)), run = smoothstep(.37, .49, k);
        const back = smoothstep(.446, .821, k), leap = smoothstep(.773, .971, k), hop = sin(PI * smoothstep(.754, .992, k));
        const stride = sin(65 * k) * run * (1 - leap), reach = smoothstep(.03, .12, k) * (1 - smoothstep(.905, .998, k));
        const base = h + .565 + .77 * ride + dip - .202 * sin(PI * smoothstep(.31, .89, land));
        const x = .067 * roll - way * 1.04 * smoothstep(0, .28, k) * (1 - leap);
        const y = lerp(lerp(lerp(base, 2.58, smoothstep(0, .191, k)), .839 + .064 * stride * stride, smoothstep(.18, .474, k)), base, leap) + 1.13 * hop;
        const pz = z + .167 - .36 * push - .157 * ride;
        const fwd = pz - 3.79 * (1 - Math.max(0, 1 - k / .408) ** 2) + 4.88 * back - 1.09 * leap;
        spread = Math.max(ride, fly);
        pig.seated(x, y, fwd); pig.yaw = way * PI * smoothstep(.369, .512, k) * (1 - smoothstep(.72, .875, k));
        pig.lean = lerp(push + .092 + wind * .24 - .18 * ride, .32 + .82 * fly, off);
        pig.bank = -.33 * roll + .24 * way * fly;
        pig.nod = .39 * (1 - Math.max(ride, off)) + .04 * sin(m.time * 3) - .76 * fly;
        pig.look = .18 * roll + .37 * way * stride;
        const angle = (.18 + beat * .56) * ride + .155 * sin(k * 43) * fly;
        tether = Math.max(reach, smoothstep(0, .42, ride));
        set(book.at, .02 + x, y + .317, fwd - .497 - push * .37);
        angles(book.q, .035, -.77 + .59 * tether, -.045 + .19 * sin(phase * 14) * tether);
        angles(shoulder.q, pig.yaw, -pig.lean, pig.bank);
        for (let i = 0; i < 2; i++) {
          const side = 2 * i - 1, footX = side * .235, footY = lerp(h + .253, h + .47, ride), footZ = z - .356 - .33 * push + .362 * ride;
          const boot = boots[i];
          offset(boot.at, deck.at, deck.q, -.056, .04, .268 * side);
          angles(boot.q, -1.515 - .22 * side, 0, 0); turn(boot.q, deck.q, boot.q);
          driver.foot(side, boot.at[0], boot.at[1], boot.at[2]).knee(side, 1, .3, side * .44);
          driver.hand(side, footX, footY + .069, footZ + .012).elbow(side, side * .72, -1, .1);
          const step = stride * side, draw = .35 * Math.max(0, side * cos(65 * k)) * run * (1 - leap);
          pig.foot(side, lerp(footX, x + side * (.169 + .32 * hop) * cos(pig.yaw), off),
            lerp(footY, y - .75 + .49 * fly + draw + .35 * hop, off), lerp(footZ, fwd + .82 * fly + .41 * step - .43 * hop, off))
            .knee(side, .38 * side, .63, -cos(pig.yaw));
          const arm = shoulder.at;
          offset(arm, origin, shoulder.q, side * (.19 + .64 * cos(angle)), .45 + .64 * sin(angle), -.085);
          pig.hand(side, lerp(lerp(book.at[0] + .178 * side, x + .27 * side * cos(pig.yaw), reach), x + arm[0], spread),
            lerp(lerp(book.at[1], y + .29 + .23 * step, reach), y + arm[1], spread),
            lerp(lerp(book.at[2], fwd - .47 * cos(pig.yaw) - .29 * step, reach), fwd + arm[2], spread))
            .elbow(side, side * .47, -1, .3);
        }
        f.spread = spread;
        habit.before?.(f);
        driver.tumble(k, 1, way).solve(m); pig.solve(m, false);
        if (tether) {
          offset(shoulder.at, chest.at, chest.q, 0, .158, -.225);
          for (let i = 0; i < 3; i++) book.at[i] = lerp(book.at[i], shoulder.at[i], tether);
          turn(book.q, chest.q, book.q);
        }
        if (off) {
          // Keep both people in the upright frame while the nose digs in.
          angles(upright.q, 0, -pitch * off, -roll * off);
          for (let i = 0; i < 2; i++) {
            const side = i * 2 - 1, b = boots[i], foot = driver.sole(side);
            set(b.at, foot[0], foot[1], foot[2]);
            const spin = 2 * PI * smoothstep(.067, .39, k);
            angles(b.q, lerp(-1.515 - .22 * side, -.32 * side, off), .29 * off * sin(58 * k) - spin, 0);
          }
        }
        if (spread) for (let i = 0; i < leaves.length; i++) {
          const leaf = leaves[i], side = i < 5 ? -1 : 1;
          offset(leaf.at, chest.at, chest.q, .18 * side, .445, 0);
          angles(leaf.q, 0, 0, side * (i % 5) * (PI / 2 + angle - .51) * .25); turn(leaf.q, chest.q, leaf.q);
        }
      } else {
        offset(cap.at, deck.at, deck.q, 0, .198, -.255); angles(cap.q, .23, tip - .13, 0);
      }
      const head = f.head;
      f.spread = spread;
      original.after!(f);
      if (habit !== original) {
        for (let i = 0; i < parts.length; i++) attach(parts[i], parked ? head : chest);
        habit.after?.(f);
      }
      if (inside && !parked && m.camera) seat(m, roll, recoil);
      offset(headlamp.at, head.at, head.q, 0, .109, -.185);
      headlamp.turn = parked ? 0 : front.steer * .76 + pig.look;
    },
    pose(name) {
      if (name === 'body') return deck;
      if (name === 'hub') return tyre;
      let p: Place | undefined | null;
      if (name === 'ear_L' || name === 'ear_R') p = inside ? null : ears[+(name === 'ear_R')];
      else if (name.startsWith('suit_')) {
        const i = +name[5];
        p = inside || parked && !habit.helmet?.includes(i) ? null : parts[i];
      }
      else if (parked) return name === 'crew_pig_head' ? cap : null;
      else if (standing && name.startsWith('crew_driver_')) return null;
      else if (name === 'crew_driver_boot_L' || name === 'crew_driver_boot_R') p = boots[+(name === 'crew_driver_boot_R')];
      else if (inside && name !== 'crew_driver_shin_L' && !name.startsWith('crew_driver_sleeve') && !name.startsWith('crew_pig_shin') && !(visor && name.startsWith('crew_pig_sleeve'))) return null;
      else if (name === 'notes' || name === 'cord') p = name === 'notes' || tether > .65 ? book : null;
      else if (name.startsWith('wing_')) p = f.spread < .67 ? null : wing.get(name);
      else p = driver.pose(name) ?? pig.pose(name);
      if (!p || !off || inside) return p;
      offset(loose.at, origin, upright.q, p.at[0], p.at[1], p.at[2]); turn(loose.q, upright.q, p.q);
      return loose;
    },
  };
}
