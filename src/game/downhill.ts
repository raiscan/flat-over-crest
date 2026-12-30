/** The way back is a different event. Only the latch is shared with the climb, even for a bike borrowed from the shed. */
import type { Bike } from '../shared/bikes.ts';
import { RUNNERS } from '../shared/cheese.ts';
import { solo, type Hill } from '../shared/climb.ts';
import { inGarage } from '../shared/shed.ts';
import type { Medal } from '../ui/types.ts';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const KEY = 'foc.v1.cheese';
interface Fastest { bike: Bike; time: number; ghost?: string }
export interface DownResult {
  hill: Hill;
  bike: Bike;
  down: true;
  time: number | null;
  place: number;
  fallen: boolean;
  record: boolean;
  /** in the grown-up career: which of three */ tries?: number;
}

export const rosette = (place: number): Medal => place === 1 ? 'gold' : place <= (RUNNERS.length + 1) / 2 ? 'silver' : 'bronze';
const valid = (place: number) => Number.isInteger(place) && place >= 1 && place <= RUNNERS.length + 1;
const clocked = (id: Bike, time: number) => inGarage(id) && solo(id) && Number.isFinite(time) && time > 0 && time < 59;

export class DownBook {
  open = false;
  /** Beating the giant and beating your own time can be two quite different rides. */
  place = 0;
  fastest: Fastest | null = null;
  constructor(private store: () => Store) { this.read(); }

  private read() {
    try {
      const data = JSON.parse(this.store().getItem(KEY) ?? 'null');
      if (data?.open !== true) return;
      this.open = true;
      if (valid(data.place) && (!this.place || data.place < this.place)) this.place = data.place;
      const r = data.fastest;
      if (r && clocked(r.bike, r.time) && (!this.fastest || r.time < this.fastest.time)) {
        this.fastest = { bike: r.bike, time: r.time, ghost: typeof r.ghost === 'string' && r.ghost.length < 110000 ? r.ghost : undefined };
      }
    } catch { /* The book is still good in this window. */ }
  }
  private write() {
    const data = { open: this.open, place: this.place, fastest: this.fastest };
    try { this.store().setItem(KEY, JSON.stringify(data)); }
    catch {
      try { this.store().setItem(KEY, JSON.stringify(data, (k, v) => k === 'ghost' ? undefined : v)); }
      catch { /* Keep the race open in memory. */ }
    }
  }

  unlock(save = true) {
    if (this.open) return;
    this.read(); this.open = true;
    if (save) this.write();
  }

  keep(bike: Bike, time: number, place: number, pack: () => string | null) {
    if (!valid(place) || !clocked(bike, time)) return false;
    this.read();
    if (!this.open) return false;
    const quicker = !this.fastest || time < this.fastest.time;
    const higher = !this.place || place < this.place;
    if (quicker) this.fastest = { bike, time, ghost: pack() ?? undefined };
    if (higher) this.place = place;
    if (quicker || higher) this.write();
    return quicker;
  }

  reset() {
    this.open = false; this.place = 0; this.fastest = null;
    try { this.store().removeItem(KEY); } catch { /* memory only */ }
  }
}
