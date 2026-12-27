import { lerp, smoothstep } from '../../../shared/mathx.ts';
import { angles, offset, turn } from '../crew.ts';
import { aloft, lift, reach } from './air.ts';
import { attach, type Habits } from './habits.ts';

const { sin, PI } = Math;
export const flamingo: Habits = {
  helmet: [2],
  before(f) {
    const { pig, driver, chest, parts, ride, phase, roll } = f, t = aloft(ride);
    if (!t) return;
    // The right shoe goes on the driver's shoulder. The other never quite comes down.
    const perch = parts[6], q = parts[7].q, a = chest.at, hip = driver.pose('crew_driver_chest')!.at;
    angles(q, driver.yaw, driver.pitch, driver.roll); angles(perch.q, driver.twist, -driver.lean, driver.bank);
    turn(perch.q, q, perch.q); offset(perch.at, hip, perch.q, .19, .507, .026);
    const b = perch.at;
    a[0] = lerp(a[0], b[0] - .094 - roll * .117, t); a[1] = lerp(a[1], b[1] + .929, t); a[2] = lerp(a[2], b[2], t);
    pig.bank = -.27 * roll; pig.lean *= 1 - t; pig.nod *= 1 - t;
    lift(f, 1, t, b[0], b[1], b[2]); lift(f, -1, t, a[0] - .012, a[1] - .408, a[2] + .047);
    pig.knee(-1, -1, .58, -.35);
    for (let s = -1; s <= 1; s += 2) {
      const arc = (.09 + .089 * sin(phase * 4)) * s - .29 * roll;
      reach(f, s, t, a[0] + s * .813, a[1] + .52 + arc, a[2] - .062);
      pig.elbow(s, s * .53, -.75, .14);
      driver.hand(s, lerp(s * .235, s > 0 ? b[0] + .06 : -.529, t), lerp(hip[1] + .322, b[1] + (s > 0 ? .087 : -.083), t),
        lerp(b[2] - .389, b[2] - .053, t));
    }
  },
  after({ parts, head, chest, parked, standing, spread, phase, land, wind, m, roll }) {
    const lift = .37 * sin(land * PI);
    attach(parts[2], head, 0, .131, .041, -.22 * roll, (parked || standing ? 0 : .31 * (1 - spread)) + .12 * wind - lift, -.091 * spread * sin(phase * 8));
    if (parked) return;
    const breeze = Math.max(spread, smoothstep(1, 21, m.car.speed)), wave = sin(phase * 11 + m.time * 3);
    attach(parts[0], chest, .171, .482, .042, 0, -.51 - .84 * breeze, .67 + .18 * wave * breeze);
    attach(parts[1], parts[0], 0, -.294, 0, .29 * wave * breeze, .215 - .339 * breeze - lift, -.47 + .31 * breeze * sin(phase * 11 - 1.64));
  },
};
