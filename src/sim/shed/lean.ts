/**
 * How a motorcycle leans. The rider, the computer driver and the helps all ask here, so that whoever plans a bend knows how long the bike takes to get into it.
 *
 * On two wheels one leans first and turns afterwards: the bars go against the bend for a moment, the bike falls in, and the line bends as far as the lean carries it.
 * How quickly it falls in is what the rider's arms can do against everything that wants to stay as it is: the weight about the line between the tyres, and the wheels,
 * which hold on to their direction the more the faster they turn. Nothing of that is written down by hand for a bike but `quick`, a factor of character near 1, and `nerves`.
 */
import type { Frame } from '../../shared/bikes';
import { dcos, dsin } from '../../stage/dmath';
import type { Tuning } from '../tuning';

/** The help leans the bike in by itself when the driver asks for so much less than the road wants, as a share of all the lean there is: by the strength of the help for turning; the lightest comes with any help for slides. 1: never. With little help it has to come sooner, for nothing else is there to put it right, and so it has to on a bike that takes its time */
export const LATE = [1, .15, .2, .25, .3];

export interface Lean {
  /** the quickest it can be rolled over, rad/s, at so many m/s and with so much grip (1 is good gravel) */ rate(speed: number, grip: number): number;
  /** the most sideways one can ask of it, m/s²: the angle it leans to, or the tyres, or how far the bars turn */ top(speed: number, grip: number): number;
  /** seconds until it rolls as quickly as it is told */ readonly lag: number;
  /** how firmly it is brought to the angle, 1/s: as firmly as it can be without swinging past */ readonly pull: number;
  /** seconds from upright to all the lean there is, in second gear */ readonly whole: number;
  /** roll inertia about the line between the tyres, for each kilogram and metre of height: how far, in metres, the tyres have to step aside for one radian */ readonly step: number;
}

/** How hard a rider pushes at the bars: chosen so that a big single with `quick` 1 rolls at 65 degrees a second in second gear. The rider is the same one on all of them. */
const ARMS = 515;

export function leanOf({ chassis: c, drive: d, steering: s }: Tuning, frame: Frame, { bank, quick = 1, nerves = 1 }: { bank: number; quick?: number; nerves?: number }): Lean {
  const heavy = c.rollInertia + c.mass * c.cg * c.cg, wheels = d.inertia / c.radius, upright = .48 / Math.max(.39, frame.rake); // a steep fork falls into the bend, a long flat one flops about and wants to be asked twice
  const push = ARMS * quick * frame.grip[0] * upright * Math.sqrt(upright), lag = .06 + .0005 * heavy, tilt = c.gravity * dsin(bank) / dcos(bank), turn = dsin(s.lock) / dcos(s.lock) / c.wheelbase;
  const pull = .31 * nerves / lag, rate = (speed: number, grip: number) => push / (heavy + wheels * speed) * 1.3 * grip / (grip + .3);
  return {
    rate, lag, pull, step: heavy / (c.mass * c.cg), whole: lag + 1 / pull + Math.min(tilt / c.gravity, .96) / rate(18, 1),
    top: (speed, grip) => { const a = Math.min(tilt, .96 * grip * c.gravity), b = speed * speed * turn; return a * b / Math.sqrt(a * a + b * b + 1e-9); },
  };
}
