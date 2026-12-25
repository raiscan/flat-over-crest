/** up from here on, m/s (70 km/h), and down again below (40 km/h) */ export const UP = 19.4, DOWN = 11.1;
/** how quickly it answers and how soon it comes to rest: three quarters of a second, a touch too far, then still */ const PULL = 5.6, REST = 0.72;

/** The blade on the tail that comes up with speed and goes down again. One of these for every car on the screen that has one. */
export class Popup {
  /** 0: flush with the tail, 1: up. On its way it goes a little too far */ out = 0;
  private rate = 0; private up = false; private fresh = true; private x = 0; private y = 0; private z = 0;

  /** what its little motor is doing: 1 it drives the blade up, -1 down, 0 it rests */ get way(): number { return this.up ? this.out < 0.97 ? 1 : 0 : this.out > 0.03 ? -1 : 0; }

  /**
   * `speed`, m/s: null when nobody knows it (a ghost), then the way it goes tells. `revved`: somebody plays with the pedal in the garage.
   * A car that has been put somewhere else has its blade where it belongs at that speed, at once; nobody sees it jump, as the picture has jumped too.
   */
  update(dt: number, at: ArrayLike<number>, speed: number | null, revved = false) {
    const way = Math.hypot(at[0] - this.x, at[1] - this.y, at[2] - this.z); this.x = at[0]; this.y = at[1]; this.z = at[2];
    if (way > 3 && way > dt * 110) this.fresh = true; if (dt <= 0) return;
    const v = speed ?? way / dt; if (this.fresh && speed === null && way > dt * 110) return; // a ghost that has just jumped: wait for the next picture
    this.up = revved || v > UP || this.up && v > DOWN && !this.fresh; const goal = this.up ? 1 : 0;
    if (this.fresh) { this.fresh = false; this.out = goal; this.rate = 0; return; }
    const n = Math.max(1, Math.ceil(dt / 0.01)), h = Math.min(dt, 0.1) / n; for (let i = 0; i < n; i++) { this.rate += ((goal - this.out) * PULL * PULL - 2 * REST * PULL * this.rate) * h; this.out += this.rate * h; }
    if (this.out < 0) { this.out = 0; this.rate = 0; } // the tail is in the way
  }
}
