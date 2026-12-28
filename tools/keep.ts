import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

/** Where saved games lie when the game has a window of its own. A Firefox from the Store or from snap may not keep things just anywhere: what it writes under AppData goes when it is removed, and hidden folders are closed to it */
export function keep(home = homedir(), windows = process.platform === 'win32'): string {
  if (windows) return join(home, 'Saved Games', 'Flat Over Crest'); const snap = join(home, 'snap/firefox/common');
  return existsSync(snap) ? join(snap, 'flat-over-crest') : join(process.env.XDG_DATA_HOME ?? join(home, '.local/share'), 'flat-over-crest');
}
