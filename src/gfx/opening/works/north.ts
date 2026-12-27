import { block, greenBlocks } from './block.ts';
import { cottage } from './cottage.ts';
import { lighthouse } from './lighthouse.ts';

export const north = () => [cottage(), greenBlocks(), block('mainland'), lighthouse(), block('glen'), block('fjell'), block('noel')];
