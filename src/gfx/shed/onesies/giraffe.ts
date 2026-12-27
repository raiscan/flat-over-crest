import { smoothstep } from '../../../shared/mathx.ts';
import { angles, turn } from '../crew.ts';
import { attach, type Habits } from './habits.ts';
import { level } from './level.ts';
import { glide, touch } from './move.ts';

const glance = (time: number) => Math.sin(2.73 * time);
export const giraffe: Habits = {
  helmet: [0, 1],
  before(f) {
    if (f.standing) return;
    const { pig, off } = f, flying = glide(f);
    pig.look += .216 * glance(f.m.time) * (1 - Math.max(flying, off));
    if (flying) for (let s = -1; s <= 1; s += 2) touch(f, s, flying, .854 * s, .451, -.084);
  },
  after(f) {
    const neck = f.parts[0], face = f.parts[1], shift = f.parts[2].q;
    attach(neck, f.head, 0, .132);
    if (f.parked) { attach(face, neck, 0, .425); return; }
    // One reader checks the notes, then the other, half a second later. No history to rewind.
    const flying = glide(f), follow = glance(f.m.time - .5), read = f.standing ? 0 : (1 - f.off) * (1 - flying * smoothstep(.5, .72, f.phase));
    const yaw = f.pig.yaw + .18 * f.roll + .76 * f.m.car.wheels[0].steer;
    level(shift, f);
    angles(neck.q, yaw, -.22 - 1.331 * Math.max(flying, f.spread), .248 * read + .079 * follow * read);
    turn(neck.q, shift, neck.q);
    attach(face, neck, 0, .425);
    angles(face.q, yaw + (.216 * follow - .288) * read, -.205 * read, 0);
    turn(face.q, shift, face.q);
  },
};
