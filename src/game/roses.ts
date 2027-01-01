import type { Controls, VehicleState } from '../contracts.ts';
import { STEP } from './rules.ts';

/** Room for the crowd's shouted word if ever we have it. */
export function say(_word: 'OLÉ!' | 'Ooh!'): void {}

/** The crowd watches the real trick, not the horn button. */
export class Flight {
  private readonly delayed: Controls = { steer: 0, brake: 0, throttle: 0, handbrake: 0, shiftUp: false, shiftDown: false };
  private down = false;
  private held = false;
  private lift = 0;
  private approach = 0;
  private performed = false;
  private after = 0;

  reset(): void { this.down = this.held = this.performed = false; this.lift = this.approach = this.after = 0; }

  hands(car: VehicleState, controls: Controls): Controls {
    const held = this.button(car, !!controls.aero);
    if (held === !!controls.aero) return controls;
    Object.assign(this.delayed, controls);
    this.delayed.rear = controls.rear; this.delayed.aero = held;
    return this.delayed;
  }

  // If the front axle goes light first, save the tap until the back comes up.
  // Firing the jack straight away could turn a kerb into a jump of its own.
  button(car: VehicleState, pressed: boolean): boolean {
    const front = !car.wheels[0].contact && !car.wheels[1].contact;
    if (pressed && !this.down && front && !car.airTime && (!car.shed || car.shed[0] === 1)) this.held = true;
    this.down = pressed;
    if (!this.held) return pressed;
    if (front && !car.airTime) return false;
    this.held = false;
    return true;
  }

  // The trick fires at the start of a tick. The tyres may be down by its end.
  trick(beforeAir: number): void { if (beforeAir > 0) this.performed = true; }

  step(car: VehicleState, beforeAir: number, metres: number, speed: number, pogo = false): boolean {
    if (car.upsideDown) { this.performed = false; this.after = 0; }
    if (this.after && !--this.after && !car.airTime && speed > 1) {
      const w = car.wheels;
      if ((w[0].contact || w[2].contact) && (w[1].contact || w[3].contact)) return true;
    }
    // The wheelie pushes Pogo's rear axle down early. Measure from the front
    // lifting, but still insist on a real trick with all four wheels clear.
    if (!car.airTime) {
      if (this.performed && beforeAir + this.lift >= .2 - 1e-8 && metres + this.approach >= 6) this.after = Math.round(1 / STEP);
      this.performed = false;
      if (pogo && !beforeAir && !car.upsideDown && !car.shed?.[1] && !car.wheels[0].contact && !car.wheels[1].contact) {
        this.lift += STEP; this.approach += speed * STEP;
      } else this.lift = this.approach = 0;
    }
    return false;
  }
}
