/** Measurements for the illustrations at the counter. All probes are private copies.
 * The driver is still free to take the part back. */
import { Surface, type Controls, type SimEvent } from '../contracts';
import type { PrivateCar } from '../shared/privateer/cars';
import { datan2 } from '../stage/dmath';
import { Aero } from './aero';
import { Motors } from './motors';
import { Powertrain } from './powertrain';
import type { Tuning } from './tuning';
import { rig } from './workshop';

const coast: Controls = { steer:0, throttle:0, brake:0, handbrake:0, shiftUp:false, shiftDown:false };

/** At the limiter in each gear, without slip. The drop is vertical since the road speed
 * does not change while drawing it. A motor with a single reduction has just one slope. */
export function gears(t: Tuning) {
  const { drive:d } = t, ends = t.electric ? [d.speeds[6]] : d.speeds.slice(1), points: number[][] = [];
  const box = t.electric?.rearBox;
  if (box) {
    const rpm = d.limit*box.up, up = box.up*d.speeds[6];
    return [[0,0],[up,rpm*box.low],[up,rpm],[d.speeds[6],d.limit]];
  }
  let start = 0;
  for (const end of ends) {
    const rpm = Math.max(t.electric ? 0 : d.idle,d.limit*start/end);
    points.push([rpm*end/d.limit,rpm],[end,d.limit]); start = end;
  }
  return points;
}

/** Load the driven axle(s) on split rollers. Open the throttle in second gear,
 * then let the right-hand driven wheel(s) run away by 4 rad/s as the inside tyres can in a bend.
 * The steady pull and both locks belong to the powertrain. */
export function shares(id: PrivateCar, t: Tuning, bend: boolean) {
  const { drive:d, chassis:b } = t, car = rig(id,t,Surface.Tarmac).state, events: SimEvent[] = [];
  const box = t.electric ? new Motors(t,t.electric) : new Powertrain(t);
  box.automatic = false; car.gear = t.electric ? 1 : 2;
  car.speed = d.speeds[t.electric ? 6 : 2]*.65/3.6;
  car.rpm = .65*d.limit;
  for (let i=0; i<4; i++) {
    const driven = i < 2 ? d.rearShare < 1 : d.rearShare > 0;
    car.wheels[i].spinRate = car.speed/b.radius+(bend && driven && i%2 ? 4 : 0);
  }
  for (let i=0; i<b.hz; i++) box.update(car,false,1,0,0,0,events);
  const torque = car.wheels.map((_,i) => box.torque(i,0)), total = torque.reduce((a,b) => a+b);
  return torque.map(x => total > 0 ? 100*x/total : 0);
}

/** Nose height above the front axle in mm. Subtract a second run on the flat so the
 * pitch from engine braking doesn't get counted as part of the bump. */
export function bump(id: PrivateCar, t: Tuning) {
  const points: number[][] = [], events: SimEvent[] = [], cars = [true,false].map(raised => {
    const car = rig(id,t,Surface.Tarmac,raised);
    car.place(0,0,true,10); car.state.gear = t.electric ? 1 : 2; // the lorry has only two
    return car;
  });
  const nose = (i:number) => {
    const { pos, quat:[x,y,z,w] } = cars[i].state;
    return pos[1]+t.chassis.wheelbase*(x*w-y*z);
  };
  for (let i=0; i<=120; i++) {
    points.push([i/60,(nose(0)-nose(1))*1000]);
    for (const car of cars) car.step(1/60,coast,events);
  }
  return points;
}

/** Biggest lean in the first second and a half of the same turn on dry tarmac.
 * Keep the height in the drawing as well as its effect on the lean. */
export function lean(id: PrivateCar, t: Tuning) {
  const car = rig(id,t,Surface.Tarmac), turn = { ...coast, steer:.48 }, events: SimEvent[] = [];
  car.place(0,0,true,14); car.state.gear = t.electric ? 1 : 2;
  let angle = 0;
  for (let i=0; i<90; i++) {
    car.step(1/60,turn,events);
    const [x,y,z,w] = car.state.quat;
    angle = Math.max(angle,Math.abs(datan2(2*(x*y+z*w),1-2*(x*x+z*z))));
  }
  return { degrees:angle*180/Math.PI, lift:t.chassis.lift };
}

/** Up the straight on smooth tarmac. Include the load from the fans and the blade that lifts
 * itself. The speed scale can go beyond what the engine can pull. */
export function wind(id: PrivateCar, t: Tuning, end: number) {
  const b = t.chassis, aero = t.aero && new Aero(t,t.aero), car = rig(id,t,Surface.Tarmac).state;
  return Array.from({length:81},(_,i) => {
    const speed = end*i/80, v = car.speed = speed/3.6;
    if (aero) aero.update(car,false,1/b.hz,0);
    const load = b.mass+(b.downforce*v*v+(aero?.press ?? 0))/b.gravity;
    return [speed,load,(b.drag+(aero?.drag ?? 0))*v*v];
  });
}
