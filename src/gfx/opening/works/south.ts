import { outback } from './outback.ts';
import { sakura } from './sakura.ts';
import { col } from './col.ts';
import { jarvi } from './jarvi.ts';
import { lava } from './lava.ts';
import { savanna } from './savanna.ts';
import { block } from './block.ts';
export const south = () => [jarvi(), col(), sakura(), outback(), block('terra'), savanna(), block('island'), lava()];
