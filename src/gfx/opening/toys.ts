import { Showroom } from '../../game/showroom.ts';
import { Car } from '../car.ts';
import type { Guest, Renderer } from '../renderer.ts';
import type { Land } from './work.ts';
import { SCALE } from './score.ts';

/** The first die-cast model is also our scale check on the green. */
export class Toys {
  private car?: Car;
  constructor(private r: Renderer) {}
  async build(scene: Guest, _small: boolean, only?: Land) {
    if (only && only !== 'village') return;
    const car = this.car = new Car(this.r);
    await car.choose('pip'); await car.ready(true); await car.model!.dry();
    const frame = new Showroom().scene, pip = frame.car!, a = -Math.PI/2 + Math.atan(.19/.83);
    for (const wheel of pip.wheels) wheel.steer = 0;
    pip.pos = [-1.08*SCALE, .233*SCALE, .1016*SCALE]; pip.quat = [0, Math.sin(a/2), 0, Math.cos(a/2)];
    car.asNew(() => car.update(frame));
    scene.things.push(car); scene.veils.push(car.glass);
  }
  move(_t: number, _previous: number) {}
  dispose() { this.car?.adopt(null); }
}
