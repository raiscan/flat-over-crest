import type { CoDriverId, Habits } from './habits.ts';
import { pigeon } from './pigeon.ts';
import { flamingo } from './flamingo.ts';
import { penguin } from './penguin.ts';
import { frog } from './frog.ts';
import { snake } from './snake.ts';
import { squirrel } from './squirrel.ts';

export const feathers: Partial<Record<CoDriverId, Habits>> = {
  gravel: pigeon, fabian: flamingo, penny: penguin, declan: frog, monty: snake, isla: squirrel,
};
