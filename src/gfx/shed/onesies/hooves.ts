import type { CoDriverId, Habits } from './habits.ts';
import { whippet } from './whippet.ts';
import { cow } from './cow.ts';
import { giraffe } from './giraffe.ts';
import { dragon } from './dragon.ts';

export const hooves: Partial<Record<CoDriverId, Habits>> = {
  arthur: whippet, hamish: cow, ravi: giraffe, dai: dragon,
};
