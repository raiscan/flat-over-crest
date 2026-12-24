/** The menus read out what the player points at, for drivers who are still learning to read. The game has recordings of most words and leaves out the rest. */

import type { Screen } from './core.ts';

/** what a page has under the finger: the name of the thing, what stands beside it, and the line the page writes about it */
export function pointed(page: HTMLElement): string[] {
  const at = page.querySelector<HTMLElement>('.is-focus'); if (!at) return [];
  const words = (from: HTMLElement, ...kinds: string[]) => [...new Set(kinds.flatMap(kind => [...from.querySelectorAll<HTMLElement>(kind)]))].map(el => el.textContent ?? '');
  const names = words(at, '.k', '.name', '.txt', '.pct');
  return [...names.length ? names : [at.textContent ?? ''], ...words(page, '.foc-blurb', '.foc-note')].filter(Boolean);
}

export class Reader {
  private last: string[] = [];
  private timer = 0;
  /** `read`: these texts, now; none: be quiet */
  constructor(private read: (texts: string[]) => void) {}
  /** Something may have moved on the page. Only what is new is read, from the first change on: beside the same row only the new value. `fresh`: the page has just been opened */
  look(page: Screen | null, fresh = false): void {
    const now = page ? page.says?.() ?? pointed(page.el) : [], old = this.last; let same = 0;
    if (!fresh) while (same < now.length && now[same] === old[same]) same++;
    this.last = now; if (!fresh && same === now.length && (now.length || !old.length)) return;
    // whoever runs down a list only hears where they stop
    clearTimeout(this.timer); this.read([]);
    const texts = now.slice(same); if (texts.length) this.timer = window.setTimeout(() => this.read(texts), fresh ? 420 : 240);
  }
}
