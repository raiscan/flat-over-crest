/** What the program is told when it starts. Out of the source run.ts says it (FOC_NATIVE); packed to be given away (pack.ts) nobody does, and it reads the same words off its own command line. */
export interface Wish { /** where the finished game is: a server, or a folder as file://... */ from: string; home: string; framed: boolean; size: [number, number] | null; free: boolean; count: boolean; check: boolean; slow: boolean; hidden: boolean; screen: number; query: string }

/** '1600x900' in numbers; null for anything else, which is the whole screen */
export const sizeOf = (text: string): [number, number] | null => { const m = /^(\d{3,5})x(\d{3,5})$/.exec(text); return m ? [Math.max(640, Number(m[1])), Math.max(360, Number(m[2]))] : null; };
/** what the options offer on such a screen: the whole of it, and every usual size that leaves room for a frame */
export const roomsOn = (width: number, height: number): string[] => ['full', ...[[1280, 720], [1600, 900], [1920, 1080], [2560, 1080], [2560, 1440], [3440, 1440], [3840, 2160]].filter(([w, h]) => w! < width && h! < height).map(s => s.join('x'))];

export function wishOf(args: string[], from: string, home: string): Wish {
  const flag = (n: string) => args.includes('--' + n), opt = (n: string, or = '') => { const i = args.indexOf('--' + n); return i < 0 ? or : args[i + 1] ?? or; }, size = sizeOf(opt('size'));
  return { from, home, framed: flag('framed') || !!size, size, free: flag('free'), count: flag('count'), check: flag('check'), slow: flag('slow-menus'), hidden: flag('hidden'), screen: Number(opt('screen', '0')), query: opt('query') };
}
