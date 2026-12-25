import type { CarId, Fit, Ground, SimEvent, StageData } from '../contracts';
import { createBot, homeward } from './driver';
import type { Tuning } from './tuning';
import { createVehicle } from './vehicle';

export { createBot, createVehicle, homeward };

export function referenceTime(stage: StageData, ground: Ground, skill: number, id: CarId = 'vesper', fit?: Fit | Tuning): number {
  const car = createVehicle(stage,ground,id,fit), bot = createBot(stage,skill,id,fit);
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
