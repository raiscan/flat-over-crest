/** Functions of the system and of the graphics driver, called from JavaScript. `koffi` is the bridge; nothing else here knows it. */
type Koffi = { load(file: string): { func(name: string, result: string, args: string[]): Call }; proto(text: string): unknown; decode(at: bigint, proto: unknown): Call };
export type Call = (...args: unknown[]) => any;
let bridge: Koffi | null = null;
/** the program and the page each bring their own */
export const useBridge = (k: unknown): void => { bridge = k as Koffi; };

/** one letter for each argument, and before the colon what comes back: v nothing, u and i whole numbers, f a fraction, z a size, l 64 bits, h a handle, s words, w several words, p memory of ours */
const WORDS: Record<string, string> = { v: 'void', u: 'uint32_t', i: 'int32_t', f: 'float', z: 'size_t', l: 'int64_t', h: 'uintptr_t', s: 'const char *', w: 'const char **', p: 'void *' };
const split = (shape: string): [string, string[]] => { const [back, args = ''] = shape.split(':'); return [WORDS[back!]!, [...args].map(a => WORDS[a]!)]; };

/** from a library of the system, by name */
export function system<K extends string>(file: string, list: Record<K, string>): Record<K, Call> {
  const lib = bridge!.load(file), out = {} as Record<K, Call>; for (const k in list) { const [back, args] = split(list[k]); out[k] = lib.func(k, back, args); } return out;
}
let made = 0;
/** by address: that is how a graphics driver hands them out */
export function byAddress(at: bigint | number, shape: string): Call { const k = bridge!, [back, args] = split(shape); return k.decode(BigInt(at), k.proto(`${back} Foc${++made}(${args.join(', ')})`)); }
