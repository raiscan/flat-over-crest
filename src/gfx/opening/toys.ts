import { envelope } from './bulb.ts';
import { cars, callTime } from './calls.ts';
import { animal, flock, last, ride, sleigh } from './flock.ts';
import type { Guest, Renderer } from '../renderer.ts';
import { beasts, pin } from './stands.ts';
import type { Land } from './work.ts';
import { Works } from './works.ts';
import { type Casting, type Pace, type Sample, diecast, discard, Figure, tooling } from './diecast.ts';

interface Delivery { at: number; load(): Promise<Casting>; roles: Sample[] }

export class Toys {
  private models: Casting[] = [];
  private figures: Figure[] = [];
  private tools; private bulb;
  private waiting: Delivery[] = [];
  private loading = false;
  private stop = new AbortController();
  private scene!: Guest;
  private live = false;
  private pace: Pace = { rows: 0, turn: async () => {
    if (this.live) await new Promise(requestAnimationFrame);
    this.stop.signal.throwIfAborted();
  } };
  constructor(private r: Renderer) { this.tools = tooling(r.g); this.bulb = envelope(r); }

  private async mount({load,roles}: Delivery) {
    const {g} = this.r, m = await load();
    if (this.stop.signal.aborted) { discard(g,m); return; }
    this.models.push(m);
    for (const sample of roles) {
      const f = new Figure(g,this.tools,m,sample);
      this.figures.push(f); this.scene.things.push(f);
      if (m.glass) this.scene.veils.push(f.glass);
    }
    if (this.loading && m.glass) this.scene.veils.sort((a,b)=>a.order-b.order);
  }

  async build(scene: Guest, small: boolean, only?: Land, live=false) {
    this.scene = scene; this.live = live;
    if (!only || only === 'lamp') scene.veils.push(this.bulb);
    const works = scene.things.filter((w): w is Works => w instanceof Works);
    const seat = (land: Land, name: string) => works.find(w => w.motion.works[0].land === land)?.seat(name);
    const sheep: Sample[] = [];
    if (!only || only === 'lamp') sheep.push(last);
    for (const spot of flock) {
      const base = seat(spot[0],spot[1]);
      if (base) sheep.push(ride(base,spot));
    }
    const {g} = this.r;
    if (sheep.length) await this.mount({at:0,load:()=>animal(g,'sheep',small,0,this.stop.signal),roles:sheep});
    if (this.stop.signal.aborted) return;
    const harness = seat('noel','sleigh');
    if (harness) this.waiting.push({at:24,load:()=>animal(g,'reindeer',small,0,this.stop.signal),roles:[ride(harness,sleigh)]});
    for (const b of beasts) {
      const base = seat(b.land,b.piece);
      if (base) this.waiting.push({at:b.land==='village'?4:46,
        load:()=>animal(g,b.name,small,b.radius,this.stop.signal),roles:[pin(base,b)]});
    }
    for (const {id,number,roles} of cars(only,seat,live).values()) {
      this.waiting.push({at:callTime[id] ?? 0,load:()=>diecast(g,id,number,small,this.pace),roles});
    }
    if (live && !only) {
      this.waiting.sort((a,b)=>a.at-b.at);
    } else {
      // The recorder can seek straight to the finish, so bring the whole cast in first.
      while (this.waiting.length) await this.mount(this.waiting.shift()!);
    }
  }

  /** One model at a time. Skipping cancels the remaining calls. A slow or
   * missing optional actor must never stop the music clock. */
  private async bring(job: Delivery) {
    this.loading = true;
    try { await this.mount(job); }
    catch (e) { if (!this.stop.signal.aborted) console.warn('Could not load an opening model',e); }
    finally { this.loading = false; }
  }
  move(t: number, previous: number) {
    if (!this.loading && this.waiting.length && t>=this.waiting[0].at) void this.bring(this.waiting.shift()!);
    for (let i=0; i<this.figures.length; i++) this.figures[i].move(t,previous);
  }
  dispose() {
    this.stop.abort();
    this.waiting.length = 0;
    for (const f of this.figures) f.dispose();
    for (const m of this.models) discard(this.r.g,m);
    this.figures.length = this.models.length = 0;
  }
}
