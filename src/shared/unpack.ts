import { unpackShapes } from '../gfx/levels.ts';
import type { Node } from '../gfx/glb.ts';
import { fromLetters } from './letters.ts';
import { unlzma } from './lzma.ts';

/** What came as text becomes a file or a model again: work for a helper (worker.ts), or for the page itself where there are none. */
export interface Task { id: number; text: Uint8Array<ArrayBuffer>; size: number; model: boolean }
/** a model that begins like this is packed the better way; deflate never begins so */
export const LZMA = 7;
/** a model gives a list of shapes: the smaller ones of a car come out of its full one */
export async function unpack(t: Omit<Task, 'id'>): Promise<Uint8Array<ArrayBuffer> | Node[][]> {
  const bytes = fromLetters(t.text, t.size); if (!t.model) return bytes;
  if (bytes[0] === LZMA) return unpackShapes(unlzma(bytes.subarray(1)));
  return unpackShapes(new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()));
}
/** the memory behind the answer: it changes hands instead of being copied */
export const memory = (x: Uint8Array<ArrayBuffer> | Node[][]): ArrayBuffer[] => x instanceof Uint8Array ? [x.buffer] : [...new Set(x.flat().flatMap(n => n.parts.flatMap(p => [p.position, p.normal, p.uv, p.color, p.index].flatMap(a => a ? [a.buffer as ArrayBuffer] : []))))];
