/**
 * Which build this is. Everybody who plays together builds the road for themselves, so all of them need the same one.
 * tools/stamp.ts asks git and writes it into the page, `<meta name="foc-build">`; the main menu shows it.
 */
export interface Build {
  /** the whole hash of the commit, 40 characters */ hash: string;
  /** the day of the commit, not of the building: the same on every computer. 2026-12-31 */ date: string;
  /** what was changed since: nothing, a fingerprint of the changes, or 'live' for source that may change at any moment */ change: string;
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], FORM = /^([0-9a-f]{40}) (\d{4}-(?:0[1-9]|1[0-2])-\d\d)(?: ([0-9a-f]{16}|live))?$/;

export const buildWords = (b: Build | null): string => b ? [b.hash, b.date, b.change].filter(Boolean).join(' ') : '';
export const readBuild = (words?: string | null): Build | null => { const [, hash, date, change = ''] = FORM.exec(words ?? '') ?? []; return hash ? { hash, date, change } : null; };
/** Always seven characters: git itself takes more of them the larger it finds the repository, and not the same number everywhere */
export function buildName(b: Build | null): string {
  if (!b) return 'No build code'; const [year, month, day] = b.date.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year} \u00b7 ${b.hash.slice(0, 7)}${b.change && '+' + b.change.slice(0, 4)}`;
}
export const thisBuild = (): Build | null => readBuild(document.querySelector('meta[name="foc-build"]')?.getAttribute('content'));
