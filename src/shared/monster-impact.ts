/** The collision reports closing speed. Only a fraction of the jolt reaches the body if the thing struck gives way under a tyre. */
import { Hit, type SimEvent } from '../contracts.ts';

export function knockSpeed({ kind, speed }: Extract<SimEvent, { type: 'impact' }>) {
  switch (kind) {
    case Hit.Bush: case Hit.Pole: return speed * .04;
    case Hit.Fence: return speed * .08;
    case Hit.Post: return speed * .15;
    case Hit.Bale: return speed * .29;
    case Hit.Block: return speed * .22;
    default: return speed;
  }
}
