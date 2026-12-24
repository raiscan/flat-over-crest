/** Full screen on F or from the options. Browsers only allow it right after a key press or a click, never from a controller. */
let byHand = false;
export const canFill = (): boolean => document.fullscreenEnabled === true;
export const isFull = (): boolean => !!document.fullscreenElement;

/** resolves with whether it worked */
export async function toggleFull(): Promise<boolean> {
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
  document.addEventListener('fullscreenchange', () => { if (!isFull() && !byHand) left(); byHand = false; changed(); });
}
