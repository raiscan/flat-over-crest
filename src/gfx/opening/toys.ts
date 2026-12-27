import type { Guest, Renderer } from '../renderer.ts';
import type { Land } from './work.ts';
import { Works } from './works.ts';
import { type Casting, diecast, discard, Figure, tooling } from './diecast.ts';
import { drive, pip } from './drive.ts';

export class Toys {
  private models: Casting[] = [];
  private figures: Figure[] = [];
  private tools;
  constructor(private r: Renderer) { this.tools = tooling(r.g); }
  async build(scene: Guest, small: boolean, only?: Land) {
    const works = scene.things.filter((w): w is Works => w instanceof Works);
    const seat = (land: Land, name: string) => works.find(w => w.motion.works[0].land === land)?.seat(name);
    if (!only || only === 'village') {
      const m = await diecast(this.r.g,'pip',21,small);
      this.models.push(m);
      const figure = new Figure(this.r.g,this.tools,m,drive('pip',pip(seat('village','car lift'))));
      this.figures.push(figure); scene.things.push(figure); scene.veils.push(figure.glass);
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
