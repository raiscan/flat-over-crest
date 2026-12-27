import { smoothstep } from '../../../shared/mathx.ts';
import { angles, turn } from '../crew.ts';
import { attach, type Habits } from './habits.ts';
import { level } from './level.ts';
import { touch } from './move.ts';

const glance = (time: number) => Math.sin(2.73 * time);
export const giraffe: Habits = {
  helmet: [0, 1],
  before(f) {
    if (f.standing) return;
    const { pig, ride, off } = f;
    pig.look += .216 * glance(f.m.time) * (1 - Math.max(ride, off));
    if (ride) for (let s = -1; s <= 1; s += 2) touch(f, s, ride, .854 * s, .451, -.084);
  },
  after(f) {
    const neck = f.parts[0], face = f.parts[1], shift = f.parts[2].q;
    attach(neck, f.head, 0, .132, 0, 0, .19 - f.spread * 1.48);
    if (f.parked) { attach(face, neck, 0, .425); return; }
    // One reader checks the notes, then the other, half a second later. No history to rewind.
    const follow = glance(f.m.time - .5), read = f.standing ? 0 : (1 - f.off) * (1 - f.ride * smoothstep(.5, .72, f.phase));
    const yaw = f.pig.yaw + .18 * f.roll + .76 * f.m.car.wheels[0].steer;
    level(neck.q, f);
    angles(shift, yaw, -.22 - 1.331 * f.spread, .248 * read + .079 * follow * read);
    turn(neck.q, neck.q, shift);
    attach(face, neck, 0, .425);
    level(face.q, f);
    angles(shift, yaw + (.216 * follow - .288) * read, -.205 * read, 0);
    turn(face.q, face.q, shift);
  },
};
