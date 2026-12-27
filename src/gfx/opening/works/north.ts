import { block } from './block.ts';
import { greenWorks } from './village.ts';
import { lifts } from './hoist.ts';
import { railway } from './railway.ts';
import { cottage } from './cottage.ts';
import { breakers } from './breakers.ts';
import { lighthouse } from './lighthouse.ts';
import { stavewick } from './stavewick.ts';

export const north = () => [cottage(), greenWorks(), lifts(), railway(), stavewick(), lighthouse(), breakers(), block('glen'), block('fjell'), block('noel')];
