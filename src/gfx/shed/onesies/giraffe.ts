import { angles, turn } from '../crew.ts';
import { attach, type Habits } from './habits.ts';
import { level } from './level.ts';

export const giraffe: Habits = {
  helmet: [0, 1],
  after(f) {
    const neck = f.parts[0], face = f.parts[1];
    attach(neck, f.head, 0, .132, 0, 0, .19 - f.spread * 1.48);
    attach(face, neck, 0, .425);
    if (f.parked) return;
    level(face.q, f);
    angles(f.parts[2].q, f.pig.yaw + f.pig.look, -.19 * (1 - f.spread), 0);
    turn(face.q, face.q, f.parts[2].q);
  },
};
