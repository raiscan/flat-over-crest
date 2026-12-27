/** Only cars with work beyond the works specification have these. Pressure is a fraction of the
 * compressor's rated rise. The torque table, as elsewhere, is at full pressure. */
import { lerp, saturate } from '../shared/mathx';
import type { Kit } from '../shared/privateer/specials';
import type { Tuning } from './tuning';

type Charger = NonNullable<Kit['charger']>;
/** Net gain over an unblown engine, fraction of limit at threshold and full boost, response per second,
 * fall at the top, heat, share of crank power spent driving the belt. */
export const CHARGERS: Record<Charger, readonly [number, number, number, number, number, number, number]> = {
  small:       [.42, .17, .35, 8.5, .43, .76, 0],
  big:         [.79, .39, .69, 2.2, 0, 1.15, 0],
  scroll:      [.55, .21, .41, 6.2, .12, .82, 0],
  parallel:    [.68, .26, .50, 4.9, .07, .96, 0],
  sequential:  [.70, .16, .34, 7.7, .02, 1, 0],
  roots:       [.49, 0, .20, 0, .2, 1.3, .12],
  screw:       [.55, 0, .21, 0, .09, .91, .09],
  centrifugal: [.68, 0, 1, 0, 0, .87, .08],
  compound:    [.74, .32, .63, 3.3, .03, 1.28, .1],
  electric:    [.26, 0, .12, 22, .85, .56, 0],
};
export const turbine = (x: Charger) => CHARGERS[x][3] > 0 && x !== 'electric';
export interface Charge {
  kind?: Charger; fall: number; heat: number; belt: number; anti: boolean; flat: boolean;
}
export type Drive = Tuning['drive'] & {
  charge?: Charge; lock?: Kit['diff']; response?: number; launchCut?: boolean;
  note?: number; restrict?: number;
};

/** The second rotor has its own inertia. Parallel wheels see the same flow and have the same speed.
 * The little blower is bypassed as the big wheel comes up. Heat soak takes seconds, and goes away on a lift. */
export class Pressure {
  first = 0; second = 0; hot = 0; boost = 0;
  reset() { this.first = this.second = this.hot = this.boost = 0; }
  tick(d: Drive, rpm: number, gas: number, shift: boolean, dt: number, speed: number) {
    const p = d.charge!, r = rpm/d.limit, lift = p.anti && r > .38 ? .61 : 0;
    const demand = Math.max(gas, lift, shift && p.flat ? .73 : 0);
    let want = demand*saturate((rpm-d.boostStart)/(d.boostFull-d.boostStart));
    if (p.kind === 'centrifugal') want = r*r*gas;
    const up = d.spool;
    this.first += (want-this.first)*(up ? Math.min(1,dt*(want > this.first ? up : d.dump)) : 1);
    let air = this.first, belt = p.belt;
    if (p.kind === 'sequential') {
      const next = demand*saturate((r-.43)*4.8), share = saturate((r-.44)*6);
      this.second += (next-this.second)*Math.min(1,dt*(next > this.second ? up*.51 : d.dump));
      air = this.first*(.64-.19*share)+.55*this.second;
    } else if (p.kind === 'compound') {
      const bypass = saturate(air*1.4);
      air += .58*gas*(1-bypass); belt *= 1-bypass;
    }
    this.boost = air*(1-p.fall*saturate((r-(p.kind === 'electric' ? .35 : .72))/(p.kind === 'electric' ? .65 : .28)));
    this.hot += (this.boost*gas*p.heat-this.hot*(.72+.65*saturate(speed/35)))*dt*.21;
    return (1-d.turboShare*(1-this.boost))*(1-belt*gas*(.45+.55*r))*(1-.105*saturate(this.hot));
  }
}

/** The same crankshaft on the rollers. A cold full-load pull at each speed, with time for the wheels to spin up. */
export function pull(d: Drive, rpm: number, pressure: Pressure): number {
  const i = Math.floor(rpm/1000), torque = lerp(d.torque[i],d.torque[i+1] ?? d.torque[i],rpm/1000-i);
  if (!d.charge) return torque*(1-d.turboShare*(1-saturate((rpm-d.boostStart)/(d.boostFull-d.boostStart))));
  pressure.reset();
  return torque*pressure.tick(d,rpm,1,false,1,30);
}
