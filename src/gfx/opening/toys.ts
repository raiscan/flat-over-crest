import { envelope } from './bulb.ts';
import { animal, flock, last, ride, sleigh } from './flock.ts';
import type { Guest, Renderer } from '../renderer.ts';
import type { Land } from './work.ts';
import { Works } from './works.ts';
import { type Casting, type Sample, diecast, discard, Figure, tooling } from './diecast.ts';
import { drive, pip } from './drive.ts';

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
    const harness = seat('noel','sleigh');
    if (harness) {
      const m = await animal(this.r.g,'reindeer',small);
      this.models.push(m);
      put(m,ride(harness,sleigh));
    }
    if (!only || only === 'village') {
      const m = await diecast(this.r.g,'pip',21,small);
      this.models.push(m);
      put(m,drive('pip',pip(seat('village','car lift'))));
      const deck = seat('village','ice lift');
      if (deck) {
        const van = await diecast(this.r.g,'dripper',99,small);
        this.models.push(van);
        put(van,drive('dripper',(t,a,prev) => t < 12 ? undefined : a.set(.56,.273,.54,Math.PI/2).follow(deck[prev]),true));
      }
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
