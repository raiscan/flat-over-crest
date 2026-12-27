/** What the program is told when it starts. Out of the source run.ts says it (FOC_NATIVE); packed to be given away (pack.ts) nobody does, and it reads the same words off its own command line. */
export interface Wish { /** where the finished game is: a server, or a folder as file://... */ from: string; home: string; framed: boolean; size: [number, number] | null; free: boolean; count: boolean; check: boolean; slow: boolean; hidden: boolean; screen: number; query: string }

export function wishOf(args: string[], from: string, home: string): Wish {
  const flag = (n: string) => args.includes('--' + n), opt = (n: string, or = '') => { const i = args.indexOf('--' + n); return i < 0 ? or : args[i + 1] ?? or; }, size = /^(\d+)x(\d+)$/.exec(opt('size'));
  return { from, home, framed: flag('framed') || !!size, size: size ? [Number(size[1]), Number(size[2])] : null, free: flag('free'), count: flag('count'), check: flag('check'), slow: flag('slow-menus'), hidden: flag('hidden'), screen: Number(opt('screen', '0')), query: opt('query') };
}
