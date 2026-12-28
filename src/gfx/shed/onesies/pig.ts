import { attach, type Habits } from './habits.ts';

export const pig: Habits = {
  toeRoom: 0,
  after({ ears, head, phase, beat, wind, spread, land, parked }) {
    for (let i = 0; i < 2; i++) {
      const d = i * 2 - 1;
      attach(ears[i], head, d * .091, .115, .011, 0, .16 + (parked ? 0 : .32 * wind + .23 * beat * spread),
        -d * (.29 + .18 * Math.sin(phase * 31 - .72) * spread + .31 * Math.sin(land * Math.PI)));
    }
  },
};
