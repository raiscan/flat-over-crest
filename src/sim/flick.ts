import type { FlickReading, VehicleState } from '../contracts.ts';
import type { Tuning } from './tuning.ts';

/** The instructor's pencil. The car alone decides whether the swing began and whether it counted.
 * The handbrake can help the tail come round. The examiner doesn't require it. */
export class FlickGauge implements FlickReading {
  serial = 0; reason: FlickReading['reason'] = null; speed = 0; angle = 0;
  private early = false; private hand = 0;
  private side = 0; private full = false; private since = 0; private weak = 0;
  constructor(private readonly lock: Tuning['steering']) {}

  reset() { this.reason = null; this.side = this.since = this.weak = 0; this.full = false; }
  private report(why: FlickReading['reason']) { this.reason = why; this.serial++; this.weak = 0; }
  missed(car: VehicleState, jab: number, gap: number, pedal: number) {
    if (gap > 2) return; // two separate corners
    this.speed = car.speed;
    this.report(car.speed <= this.lock.flickSpeed ? 'slow' : car.airTime ? 'air' : pedal >= this.lock.flickPedal ? 'power'
      : jab >= this.lock.flickSwing ? 'long' : gap >= this.lock.flickGap ? 'gap' : 'weak');
  }
  swing(hand: number) { this.angle = this.hand = 0; this.early = hand > .1; this.report('swing'); }
  counted() { this.report('count'); }

  step(dt: number, stick: number, hand: number, angle: number, loose: number) {
    if (this.reason === 'swing') {
      if (!loose) this.report(this.early ? 'early' : this.hand > 0 && this.hand < .8 ? 'short' : 'angle');
      else { this.angle = Math.max(this.angle, Math.abs(angle)); if (hand > .1) { this.hand += dt; if (this.lock.flickTime - loose < .08) this.early = true; } }
    }
    // A thumb may have changed sides without reaching full lock on one of them. Give the other side time to get there.
    this.since += dt;
    if (Math.abs(stick) > .24) {
      const side = Math.sign(stick);
      if (side !== this.side) {
        if (this.side && this.since < .7) this.weak = this.full ? .22 : -.22;
        this.full = false; this.side = side;
      }
      if (Math.abs(stick) >= this.lock.flickStick) { this.full = true; if (this.weak > 0) this.weak = 0; }
      this.since = 0;
    }
    if (this.weak) {
      this.weak = Math.sign(this.weak) * Math.max(0, Math.abs(this.weak) - dt);
      if (!this.weak && !loose) this.report('weak');
    }
  }
}
