import type { Aids, CarId, Fit, Ground, SimEvent, StageData } from '../contracts';
import { LEVELS } from '../shared/help';
import { createBot, homeward } from './driver';
import type { Tuning } from './tuning';
import { createVehicle } from './vehicle';

export { createBot, createVehicle, homeward };

export function referenceTime(stage: StageData, ground: Ground, skill: number, id: CarId = 'vesper', fit?: Fit | Tuning, aids?: Aids): number {
  const car = createVehicle(stage,ground,id,fit), bot = createBot(stage,skill,id,fit); if (aids) car.setAids(aids);
  const events: SimEvent[] = [];
  const dt = 1/60;
  for (let frame=1; frame<=60*(30+stage.road.length/3); frame++) {
    const before = car.state.s;
    events.length = 0;
    car.step(dt,bot.control(car.state,dt),events);
    if (car.state.s >= stage.road.length)
      return (frame - (car.state.s-stage.road.length)/(car.state.s-before))*dt;
  }
  return Infinity;
}

/** The best of four drives on a motorbike, bold and careful, with and without help. On two wheels the boldest one overdoes it here and there and lies in a ditch for ten seconds. */
export const bikeTime = (stage: StageData, ground: Ground, id: CarId, fit?: Fit | Tuning): number =>
  Math.min(...[1, .9].flatMap(skill => [undefined, LEVELS.strong].map(aids => referenceTime(stage, ground, skill, id, fit, aids))));
