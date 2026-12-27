import { block, greenBlocks } from './block.ts';
import { cottage } from './cottage.ts';
import { lighthouse } from './lighthouse.ts';
import { stavewick } from './stavewick.ts';

export const north = () => [cottage(), greenBlocks(), stavewick(), lighthouse(), block('glen'), block('fjell'), block('noel')];
