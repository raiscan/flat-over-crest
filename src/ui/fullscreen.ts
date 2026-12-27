/** Full screen on F or from the options. Browsers only allow it right after a key press or a click, never from a controller. */
import { room } from '../shared/card.ts';

let byHand = false, before = '';
/** in a window of our own the options have a row with its sizes instead */
export const canFill = (): boolean => !room() && document.fullscreenEnabled === true;
export const isFull = (): boolean => { const r = room(); return r ? r.now() === 'full' : !!document.fullscreenElement; };

/** resolves with whether it worked */
export async function toggleFull(): Promise<boolean> {
  const r = room(); if (r) { const now = r.now(); if (now !== 'full') before = now; r.set(now === 'full' ? before || r.choices[2] || r.choices[1] || 'full' : 'full'); return true; }
  try {
    if (isFull()) { byHand = true; await document.exitFullscreen(); }
    else {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      // where the browser allows it, Escape pauses the game as usual instead of leaving full screen
      void (navigator as Navigator & { keyboard?: { lock?: (keys: string[]) => Promise<void> } }).keyboard?.lock?.(['Escape']).catch(() => {});
    }
    return true;
  } catch { return false; }
}
/** somebody pressed Escape, which the browser keeps for itself: `left` is told, `changed` hears about every change */
export function watchFull(left: () => void, changed: () => void): void {
  if (room()) { addEventListener('resize', changed); return; }
  document.addEventListener('fullscreenchange', () => { if (!isFull() && !byHand) left(); byHand = false; changed(); });
}
