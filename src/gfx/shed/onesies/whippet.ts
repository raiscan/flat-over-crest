import { smoothstep } from '../../../shared/mathx.ts';
import { offset } from '../crew.ts';
import { type Habits, attach } from './habits.ts';
import { level } from './level.ts';
import { touch } from './move.ts';

export const whippet: Habits = {
  before(f) {
    const { pig, off, ride, standing } = f;
    if (!standing) {
      pig.lean *= off; pig.bank *= off; pig.nod *= .8 + .2 * off;
    }
    touch(f, -1, 1, -.415 - .374 * ride - .175 * off, (standing ? .227 : .388) + .138 * ride, -.32);
    pig.elbow(-1, -.58, -1, .19);
  },
  after(f) {
    if (f.parked) return;
    const cup = f.parts[1];
    level(cup.q, f);
    offset(cup.at, f.pig.grip(-1), cup.q, 0, .052, 0);
    const wag = Math.max(0, f.recoil), clean = 1 - smoothstep(.35, .49, Math.abs(f.roll));
    attach(f.parts[0], f.chest, 0, .024, .116, .83 * clean * Math.sin(23 * wag) * Math.sin(Math.PI * wag), -.14 * f.wind);
  },
};
