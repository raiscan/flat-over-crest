/** clips the co-driver needs. Everything in PaceNote.voice comes from here. */
export const VOICE_CLIPS: string[] = [
  ...[1, 2, 3, 4, 5, 6].flatMap(g => [`left${g}`, `right${g}`]), 'hairpinleft', 'hairpinright',
  'long', 'short', 'tightens', 'opens', 'dontcut', 'cut', 'overcrest', 'intodip', 'late', 'narrows', 'maybe',
  'crest', 'jump', 'bigjump', 'dip', 'bridge', 'water', 'caution', 'into', 'and', 'finish',
  '30', '40', '50', '60', '70', '80', '100', '120', '150', '200', '250', '300',
];
export const DISTANCES = [30, 40, 50, 60, 70, 80, 100, 120, 150, 200, 250, 300];
export const DISTANCE_WORDS: Record<number, string> = { 30: 'thirty', 40: 'forty', 50: 'fifty', 60: 'sixty', 70: 'seventy', 80: 'eighty', 100: 'one hundred', 120: 'one twenty', 150: 'one fifty', 200: 'two hundred', 250: 'two fifty', 300: 'three hundred' };
