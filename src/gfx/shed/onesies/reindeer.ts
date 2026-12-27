import { attach, type Habits } from './habits.ts';

export const reindeer: Habits = {
  after({ parts, chest, phase, spread, roll, land, parked }) {
    if (parked) return;
    for (let i = 0; i < 2; i++) {
      const s = i * 2 - 1, ring = spread * Math.sin(phase * 16 + i) + .7 * land * Math.sin(land * 17);
      attach(parts[i], chest, .108 * s, .349, -.164, 0, .24 + .43 * ring, -.38 * roll + .69 * ring);
    }
  },
};
