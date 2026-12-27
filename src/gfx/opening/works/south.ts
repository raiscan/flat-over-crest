import { col } from './col.ts';
import { jarvi } from './jarvi.ts';
import { lava } from './lava.ts';
import { savanna } from './savanna.ts';
import { block } from './block.ts';
export const south = () => [jarvi(), col(), block('sakura'), block('outback'), block('terra'), savanna(), block('island'), lava()];
