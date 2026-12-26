import type { VehicleState } from '../contracts';
import type { Tuning } from './tuning';

/** a blade on the tail is up from here on, m/s (75 mph), and down again below (30 mph) */ export const UP = 33.5, DOWN = 13.4;
/** what a fan can be set to, in the order in which a tap goes through them */ export const SETTINGS = [.7, .8, .9, 1];
/** seconds: whoever holds the button for so long switches the fan off */ export const HOLD = .5;
/** a road as smooth as this lets a fan suck, metres of fine relief: tarmac, wet or dry */ const SMOOTH = .001;

export const smooth = (surfaces: Tuning['surfaces'], surface: number): boolean => surfaces[surface]![6]! < SMOOTH;

/**
 * What moves in the wind, and one button for it. A blade on the tail minds itself, and a press does whatever it does not do just now: down goes up, up goes down; raised by hand it stays up until
 * the next one, and above UP it is always up. Fans suck the car onto a smooth road: a tap goes from one strength to the next, holding the button switches them off, and the next tap brings them
 * back. A wing lies flat until somebody brakes or turns hard. All of it is part of the driving: it goes by the steps of the physics and knows no other clock.
 */
export class Aero {
  /** newtons more than the shape alone presses, and N per (m/s)^2 of drag more */ press = 0; drag = 0;
  /** watts the fans take from the motors */ watts = 0;
  /** 1: they suck with all they have. A wheel in the air lets the air in underneath, and then it takes a moment */ private seal = 1;
  private up = false; private hand = false; private still = 9;
  private set = 1; private last = 1; private spin = 1; private held = 0; private was = false;
  constructor(private readonly t: Tuning, private readonly m: NonNullable<Tuning['aero']>) {}

  /** a new start: the blade is down, and the fans run as hard as they can */
  clear() { this.up = this.hand = this.was = false; this.set = this.last = this.spin = this.seal = 1; this.held = 0; this.still = 9; }
  /** put down somewhere: the air is where it belongs at once, and everything stays as the driver has set it */
  settle() { this.seal = 1; this.spin = this.set; }

  /** `turning`: m/s^2 to the side */
  update(car: VehicleState, button: boolean, dt: number, turning: number) {
    const { m } = this, { chassis: b, surfaces } = this.t, v = Math.abs(car.speed), fresh = button && !this.was, over = !button && this.was; this.was = button;
    if (m.mode === 'blade') {
      if (fresh && v <= UP) this.up = this.hand = !this.up;
      car.blade = this.up = this.hand || v > UP || this.up && v > DOWN;
    } else if (m.mode === 'wing') {
      this.still = car.brake > .05 || Math.abs(turning) > m.turn ? 0 : this.still+dt;
      car.blade = this.up = this.still < m.lazy;
    } else {
      if (fresh) this.held = 0;
      if (button) { this.held += dt; if (this.held >= HOLD && this.set) { this.last = this.set; this.set = 0; } }
      if (over && this.held < HOLD) this.set = this.set ? SETTINGS[(SETTINGS.indexOf(this.set)+1)%SETTINGS.length]! : this.last;
      car.fan = this.set;
    }
    let suck = 0;
    if (m.fan || m.fanAir) {
      this.spin += (this.set-this.spin)*Math.min(1,dt*m.spool);
      let want = 0;
      for (const w of car.wheels) { if (!w.contact) { want = 0; break; } want += smooth(surfaces,w.surface) ? .25 : .25*m.leak; }
      this.seal += (want-this.seal)*Math.min(1,dt*(want < this.seal ? m.breaks : m.returns));
      suck = this.spin*this.seal; this.watts = m.watts*this.spin*Math.sqrt(this.spin);
    }
    const shape = b.downforce*v*v, raised = this.up ? 1 : 0;
    this.press = Math.min(shape+(raised*m.down+suck*m.fanAir)*v*v,m.most)-shape+suck*m.fan;
    this.drag = raised*m.drag;
  }
}
