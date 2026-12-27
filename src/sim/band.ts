import type { RoadData, StageData } from '../contracts';
import { clamp, smoothstep } from '../shared/mathx';
import { dcos, dsin } from '../stage/dmath';

/** metres that are looked ahead, and from one look to the next; seconds that go by before a car begins to turn; m/s that everybody may always go */
const AHEAD = 220, STEP = 10, SLOW = .35, CRAWL = 11, /** how much of what the tyres hold a turn back may take */ HOLD = .72;
/** a band no wider than the first is a road like any other, one as wide as the second is open country */
const NARROW = 14, OPEN = 40;

/** from a metre of the road to a place, squared. This runs at every step of the physics, so nothing here may leave anything behind */
const far = (r: RoadData, i: number, x: number, z: number) => (x-r.x[i])*(x-r.x[i])+(z-r.z[i])*(z-r.z[i]);

/**
 * Open country (`wide` in RoadData), for the help with speed. There the plan of the track says nothing about somebody who drives straight on beside it. What counts is where the car
 * is really going: if it goes on like that, after how many metres is it over the edge of the band, and at what angle? The widest turn that still fits in says how fast it may be.
 */
export class Band {
  /** the nearest metre of each road, where the last look was */ private readonly at = [0, 0]; private readonly roads: RoadData[];
  constructor({ road, joker }: StageData) { this.roads = joker ? [road, joker] : [road]; }

  /** 0: here the band is as narrow as a road, and the plan of the track holds .. 1: open country */
  open(i: number): number { const w = this.roads[0].wide!; return smoothstep(NARROW, OPEN, Math.min(w[0][i], w[1][i])); }

  /** metres over the edge of the band, below zero in it; the two ways of a fork share one band */
  private over(x: number, z: number): number {
    let least = Infinity; this.near = 0;
    for (let n = 0; n < this.roads.length; n++) {
      const r = this.roads[n]; let i = this.at[n], best = far(r,i,x,z);
      for (let q = 0; q < 40; q++) { const up = i+1 < r.count ? far(r,i+1,x,z) : Infinity, down = i > 0 ? far(r,i-1,x,z) : Infinity; if (up < best && up <= down) { i++; best = up; } else if (down < best) { i--; best = down; } else break; }
      this.at[n] = i; const side = (x-r.x[i])*dcos(r.psi[i])-(z-r.z[i])*dsin(r.psi[i]), out = Math.sqrt(best)-r.wide![side < 0 ? 0 : 1][i]; if (out < least) { least = out; this.near = n; }
    }
    return least;
  }
  private near = 0;

  /** The speed at which a turn back into the band still fits before its edge; Infinity: nothing is in the way. `from`: the metre of the road beside the car, `grip`: m/s2 that its tyres hold */
  limit(from: number, x: number, z: number, vx: number, vz: number, grip: number): number {
    const v = Math.sqrt(vx*vx+vz*vz); if (v < CRAWL) return Infinity; const ux = vx/v, uz = vz/v; this.at[0] = this.at[1] = clamp(from,0,this.roads[0].count-1);
    let was = this.over(x,z);
    for (let on = STEP; on <= AHEAD; on += STEP) {
      const out = this.over(x+ux*on,z+uz*on);
      if (out > 0 && out > was) {
        const r = this.roads[this.near], psi = r.psi[this.at[this.near]], room = was >= 0 ? 0 : on-STEP*out/(out-was); // metres to the edge
        const along = -(ux*dsin(psi)+uz*dcos(psi)), across = Math.abs(ux*dcos(psi)-uz*dsin(psi)); // the edge runs along the road
        return Math.max(CRAWL,Math.sqrt(HOLD*grip*Math.max(0,room-v*SLOW)*(1+along)/Math.max(1e-3,across)));
      }
      was = out;
    }
    return Infinity;
  }
}
