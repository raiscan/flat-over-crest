import { attach, type Habits } from './habits.ts';

export const cow: Habits = {
  helmet: [0],
  after({ parts, head, roll, spread, beat, land, parked }) {
    attach(parts[0], head, 0, .153, 0, 0, 0, parked ? 0 : -.29 * roll + .12 * beat * spread + .27 * Math.sin(land * 11) * land);
  },
};
