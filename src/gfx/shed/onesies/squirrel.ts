import { clamp } from '../../../shared/mathx.ts';
import { aloft, glide } from './air.ts';
import { attach, type Habits } from './habits.ts';

const { sin, tanh, PI } = Math;
export const squirrel: Habits = {
  before(f) {
    glide(f, .826, .837, .451, .528, -.815);
    // Look for the next bend, stop, then check the other side.
    const beat = f.m.time * 5.4;
    f.pig.look += .374 * tanh(6 * sin(beat + .63 * sin(beat * 1.61)));
  },
  after(f) {
    const { parts, chest, wings, m, spread, roll, land, k, ride } = f;
    if (f.parked) return;
    const steer = clamp(m.car.wheels[0].steer + .34 * roll, -.45, .45);
    const fly = k ? spread : aloft(ride);
    attach(parts[0], chest, .091, .012, .083, .21 * fly - .86 * steer, .029 + 2.051 * fly + .16 * sin(PI * land), -.084 - .147 * steer);
    // The skin is still taut as she glides down, long after the birds fold their wings.
    f.spread = fly;
    if (fly >= .67) { attach(wings[0], chest); attach(wings[5], chest); }
  },
};
