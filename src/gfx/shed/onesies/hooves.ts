import type { CoDriverId, Habits } from './habits.ts';
import { whippet } from './whippet.ts';
import { cow } from './cow.ts';
import { reindeer } from './reindeer.ts';
import { giraffe } from './giraffe.ts';
import { dragon } from './dragon.ts';
import { walrus } from './walrus.ts';

export const hooves: Partial<Record<CoDriverId, Habits>> = {
  arthur: whippet, hamish: cow, veikko: reindeer, ravi: giraffe, dai: dragon, nigel: walrus,
};
