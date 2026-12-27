import { beasts, pin } from './stands.ts';
import { envelope } from './bulb.ts';
import { animal, flock, last, ride, sleigh } from './flock.ts';
import type { Guest, Renderer } from '../renderer.ts';
import type { Land } from './work.ts';
import { Works } from './works.ts';
import { type Casting, type Sample, diecast, discard, Figure, tooling } from './diecast.ts';
import { cars } from './calls.ts';

export class Toys {
  private models: Casting[] = [];
  private figures: Figure[] = [];
  private tools; private bulb;
  constructor(private r: Renderer) { this.tools = tooling(r.g); this.bulb = envelope(r); }
  async build(scene: Guest, small: boolean, only?: Land) {
    if (!only || only === 'lamp') scene.veils.push(this.bulb);
    const works = scene.things.filter((w): w is Works => w instanceof Works);
    const seat = (land: Land, name: string) => works.find(w => w.motion.works[0].land === land)?.seat(name);
    const put = (m: Casting, sample: Sample) => {
      const figure = new Figure(this.r.g,this.tools,m,sample);
      this.figures.push(figure); scene.things.push(figure); if (m.glass) scene.veils.push(figure.glass);
    };
    const sheep = flock.filter(([land,name]) => (!only || only === land) && seat(land,name));
    if (!only || only === 'lamp' || sheep.length) {
      const m = await animal(this.r.g,'sheep',small);
      this.models.push(m);
      if (!only || only === 'lamp') put(m,last);
      for (const spot of sheep) put(m,ride(seat(spot[0],spot[1]),spot));
    }
    for (const beast of beasts) {
      const base = seat(beast.land,beast.piece);
      if (!base) continue;
      const m = await animal(this.r.g,beast.name,small,beast.radius);
      this.models.push(m);
      put(m,pin(base,beast));
    }
    const harness = seat('noel','sleigh');
    if (harness) {
      const m = await animal(this.r.g,'reindeer',small);
      this.models.push(m);
      put(m,ride(harness,sleigh));
    }
    for (const call of cars(only,seat).values()) {
      const m = await diecast(this.r.g,call.id,call.number,small);
      this.models.push(m);
      for (const role of call.roles) put(m,role);
    }
  }
  move(t: number, previous: number) {
    for (let i = 0; i < this.figures.length; i++) this.figures[i].move(t,previous);
  }
  dispose() {
    for (const f of this.figures) f.dispose();
    for (const m of this.models) discard(this.r.g,m);
  }
}
