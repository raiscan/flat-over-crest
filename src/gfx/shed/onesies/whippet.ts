import { offset } from '../crew.ts';
import { attach, type Habits } from './habits.ts';
import { level } from './level.ts';

export const whippet: Habits = {
  before({ pig, chest, ride, off, standing }) {
    const a = pig.yaw, r = .415 + .374 * ride + .134 * off, p = chest.at;
    pig.lean *= off; pig.bank *= off;
    pig.hand(-1, p[0] - r * Math.cos(a) - .32 * Math.sin(a), p[1] + (standing ? .227 : .388) + .138 * ride, p[2] - .32 * Math.cos(a) + r * Math.sin(a));
  },
  after(f) {
    if (f.parked) return;
    const cup = f.parts[1];
    level(cup.q, f);
    offset(cup.at, f.pig.grip(-1), cup.q, 0, .052, 0);
    attach(f.parts[0], f.chest, 0, .024, .116, .76 * Math.sin(23 * f.recoil) * Math.sin(Math.PI * Math.max(0, f.recoil)));
  },
};
