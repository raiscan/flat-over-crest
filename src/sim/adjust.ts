/** The rolling road and the car get the same adjustments. Everything works on fresh copies from the workshop,
 * never on the maker's tables. A control does nothing if the part it came with has been sold. */
import { saturate } from '../shared/mathx';
import { EXTRA, offered, extraPrice, trade, type Extra, type Kit, type Dial, type Extras } from '../shared/privateer/specials';
import { lineOf, type PrivateCar } from '../shared/privateer/cars';
import type { Motor } from '../shared/privateer/motor';
import type { Parts } from '../shared/privateer/parts';
import { CHARGERS, turbine, type Drive } from './induction';
import type { Tuning } from './tuning';
import { ROAD } from './road';

export type Equipment = Extras & { parts: Parts; id?: PrivateCar };
export function adjustable({ id, parts, kit: k }: Equipment, key: Dial): boolean {
  switch (key) {
    case 'steps': case 'split': return id === 'dressrehearsal';
    case 'boost': return !!k?.controller;
    case 'map': return !!k?.switch && !!k.map;
    case 'bars': return !!k?.bars || parts.suspension === 3;
    case 'height': case 'damping': return (parts.suspension ?? 0) >= 2;
    case 'bias': return !!k?.bias || parts.brakes === 2;
    case 'wing': return parts.body === 3;
  }
}
export const dial = (m: Equipment, key: Dial) => adjustable(m,key) ? m.knobs?.[key] ?? 0 : 0;

// With an on-demand coupling the rear wheels only take torque when the fronts slip.
function layout(d: Drive) {
  return d.rearShare === 1 ? 'rear' : d.rearShare > 0 ? 'four' : d.centreLock ? 'coupled' : 'front';
}

/** Missing hardware. The part that needs it must come off before it can go back in the shed. */
export function missingKit(m: Motor, kit: Kit, base: Drive, fitting?: Extra): string {
  // Between the two measured curves even the first injectors get a fraction of the
  // works boost. That is not a turbine to bolt a wastegate to.
  const fitted = lineOf(m.id).diesel ? !!ROAD[m.id]?.turbo?.[0] || (m.parts.engine ?? 0) >= 2 : !!base.turboShare;
  const turbo = kit.charger ? turbine(kit.charger) : fitted;
  const charged = turbo || kit.charger || lineOf(m.id).blower;
  const drive = kit.drive ?? layout(base), rear = lineOf(m.id).rearEngine;
  const sameEnd = drive === (rear ? 'rear' : 'front');
  for (const x of Object.values(kit)) {
    const req = EXTRA[x].needs;
    const lacks = req === 'turbo' && !turbo ? 'a turbo' : req === 'boost' && !charged ? 'a compressor' : req === 'map' && !kit.map ? 'a map' : x === 'shaft' && sameEnd ? rear ? 'drive at the front' : 'drive at the back' : '';
    if (lacks) return x === fitting ? 'Fit '+lacks+' first.' : 'Take off the '+EXTRA[x].name.toLowerCase()+' first.';
  }
  return '';
}

/** A fitting can be exchanged or sold. Take pipes and valves off first so nobody silently loses them. */
export function deal(m: Motor, x: Extra, base: Drive) {
  const { socket } = EXTRA[x], was = m.kit?.[socket], remove = x === was, kit = { ...m.kit };
  if (remove) delete kit[socket]; else Object.assign(kit,{ [socket]: x });
  // Older vans could buy several boost parts on injectors alone.
  // Each must come off even while the others still lack their turbine.
  const loose = remove && (EXTRA[x].needs || x === 'shaft');
  const need = !offered(m.id,x) ? 'No room on this one.' :
    !remove && x === layout(base) ? 'It already drives that way.' : loose ? '' : missingKit(m,kit,base,x);
  const then = { ...m }; if (Object.keys(kit).length) then.kit = kit; else delete then.kit;
  return { then, remove, need, was, price: (remove ? 0 : extraPrice(m.id,x))-(was ? trade(m.id,was) : 0) };
}

/** Risks are rates of actual wear per mile. A big unit on stock internals is possible, and expensive. */
export function risks(m: Equipment) {
  const k = m.kit ?? {}, boost = dial(m,'boost'), demand = k.charger ? CHARGERS[k.charger][0] : 0;
  const high = Math.max(0,demand-.35)*2.7+Math.max(0,boost)*.7+(k.map === 'kev' ? 1.3 : k.map === 'works' ? .46 : 0);
  const load = (high+(k.bore ? .24 : 0)+(k.balance && !k.springs ? .68 : 0))*(k.forged ? .46 : 1)*(k.crank ? .77 : 1);
  const lean = (high+(k.blend ? .6 : 0))*(k.jets ? .45 : 1)*(k.pump ? .5 : 1);
  return {
    engine: (1+2.5*load+1.4*lean+(k.anti ? .65 : 0))*(k.oil ? .72 : 1)*(k.crank ? .91 : 1)*(k.forged ? .96 : 1),
    clutch: (1+.85*high+(k.launch ? .5 : 0))*(k.clutch ? .55 : 1),
    heat: .18*load+.095*lean+(k.anti ? .2 : 0)+(k.map === 'club' ? .05 : 0)+(k.cooler === 'large' ? .04 : 0),
  };
}

function breathe(d: Drive, m: Equipment & { id: PrivateCar }, k: Kit) {
  const kind = k.charger, turbo = kind ? turbine(kind) : !!d.turboShare;
  // One worklet parameter. Low four bits are the compressor in CHARGERS order, followed by the
  // dump valve, anti-lag, open pipe and silencer. A stock turbo with work on its plumbing is 11.
  d.note = (kind ? Object.keys(CHARGERS).indexOf(kind)+1 : turbo && (k.valve || k.anti) ? 11 : 0) |
    (k.valve ? 16 : 0) | (k.anti ? 32 : 0) | (k.tail === 'open' ? 64 : k.tail ? 128 : 0);
  let factor = 1;
  if (k.balance) {
    const step = Math.round(d.limit*.045/50)*50;
    d.speeds = d.speeds.map(x => x*(d.limit+step)/d.limit);
    d.limit += step; d.resume += step; d.shiftUp += step;
  }
  const beltShare = lineOf(m.id).blower, cooling = k.cooler === 'air' ? .62 : k.cooler === 'large' ? .38 : k.cooler === 'water' ? .32 : 1;
  const denser = (1-cooling)*.09+(k.mist ? .034 : 0);
  if (!kind && beltShare) {
    // The maker measured net torque with the belt turning. Only the cooler charge is extra.
    factor += beltShare*denser;
  } else if (kind || turbo && (k.cooler || k.mist || k.anti || k.gate || k.valve || k.controller || k.flat)) {
    const [gain,from,full,spool,fall,heat,belt] = kind ? CHARGERS[kind] : [0,0,0,d.spool,0,0,0]; // stock torque already includes the maker's hot charge
    const boost = (turbo ? dial(m,'boost')*.19+(k.gate ? .04 : 0)+(k.controller ? .03 : 0) : 0)+denser;
    if (kind) {
      // The torque table includes the maker's boost. Allow for the work already done at full flow,
      // but below threshold keep only the unblown engine.
      const stock = beltShare ?? d.turboShare;
      const off = (1-stock)*(kind === 'big' && stock ? .965 : 1);
      factor = (1-.57*stock)*(1+gain*(1+boost));
      d.turboShare = 1-off/factor;
      d.boostStart = from*d.limit; d.boostFull = full*d.limit;
    } else {
      factor = 1+d.turboShare*boost; d.turboShare = 1-(1-d.turboShare)/factor;
    }
    d.spool = spool*(k.cooler === 'large' ? .78 : k.cooler === 'air' ? .91 : 1)*(k.gate ? 1.04 : 1);
    d.charge = { kind, dump: k.valve && turbo ? d.dump*.51 : d.dump, fall, heat: heat*cooling*(k.mist ? .65 : 1), belt, anti: !!k.anti && turbo, flat: !!k.flat };
  }
  const map = dial(m,'map');
  d.response = (k.throttles ? .34 : 0)+(k.map === 'road' ? -.3 : k.map ? .11 : 0)+map*.32;
  if (k.light) { d.flywheel *= .64; d.revRise *= 1.32; d.revFall *= 1.27; }
  if (k.crank) d.revRise *= .94;
  if (k.throttles) d.revRise *= 1.13;
  if (k.launch) { d.launchCut = true; d.launch = Math.max(d.launch,d.limit*.62); }
  if (k.flat) { d.shiftTime *= .73; d.bangs = true; }
  const torque = d.torque.map((t,i) => {
    const r = saturate(i*1000/d.limit), mid = 1-Math.abs(r-.55)*1.6;
    let add = (k.bore ? .066 : 0)+(k.intake ? .018 : 0)+(k.ports ? .067*r-.016 : 0)+(k.cams ? .185*r-.094 : 0)+(k.springs ? .032*r-.012 : 0);
    add += (k.header ? .045*mid : 0)+(k.tail === 'open' ? .028*r : k.tail ? .022*r : 0)+(k.jets ? .019*r : 0)+(k.blend ? .057 : 0);
    add += (k.map === 'kev' ? .128 : k.map === 'club' ? .074*mid : k.map === 'works' ? .105*r : k.map ? .014 : 0)+(map < 0 ? -.105 : 0);
    return t*factor*(1+add);
  });
  while (torque.length < Math.floor(d.limit/1000)+2) torque.push(torque.at(-1)!*.84);
  d.torque = torque;
}

/** Changes to the works build. Every scalar and array touched here belongs to this car. */
export function modify(t: Tuning, m: Equipment & { id: PrivateCar }): Tuning {
  if (!m.kit && !m.knobs) return t;
  const k = m.kit ?? {}, d: Drive = t.drive, b = t.chassis, s = t.steering, a = t.tyres;
  let kg = 0;
  for (const x of Object.values(k)) kg += EXTRA[x].kg;
  if (k.drive) {
    const from = layout(d), four = from === 'four' || from === 'coupled';
    kg -= EXTRA[k.drive].kg; kg += k.drive === 'four' ? (four ? 0 : 72) : four ? -28 : 16;
    d.rearShare = k.drive === 'four' ? .55 : k.drive === 'rear' ? 1 : 0;
    d.centreLock = k.drive === 'four' ? 14 : 0;
    d.efficiency *= k.drive === 'four' ? .96 : four ? 1.025 : .99;
  }
  if (k.diff) {
    d.lock = k.diff; d.axleLock = { viscous: 7, plate: 15, helical: 14, active: 19 }[k.diff];
    a.traction *= 1+.056*(1-((m.parts.diffs ?? 0)*.5));
  }
  const mass = (b.mass+kg)/b.mass;
  b.mass += kg; b.yawInertia *= mass; b.pitchInertia *= mass; b.rollInertia *= mass;
  if (t.electric) {
    d.torque = d.torque.map((x,i) => x*(1+(k.pack ? .12 : 0)+(k.cold ? .088*saturate(i*1000/d.limit) : 0)));
    if (m.id === 'dressrehearsal') {
      const split = dial(m,'split');
      if (split) d.rearShare = split < 0 ? .32 : .83;
      t.electric.steps = dial(m,'steps');
    }
    if (k.regen) { t.electric.coast *= 1.35; t.electric.chargePower *= 1.15; }
  } else breathe(d,m,k);
  if (k.launch) d.flywheel = Math.max(.1,d.flywheel);
  if (k.shaft) { d.inertia *= .965; d.revRise *= 1.05; }
  if (k.rims) d.inertia *= .87;
  if (k.bush) s.rate *= 1.09;
  if (k.rack) { s.rate *= 1.21; s.ratio *= .8; }
  if (k.camber) a.frontGrip *= 1.034;
  if (k.pads) d.brake *= 1.09;
  if (k.ducts) b.drag += .012;
  if (k.seam) { s.rate *= 1.05; b.rollInertia *= .975; }
  if (k.lip) { b.downforce += .104; b.balance += .073; b.drag += .019; }
  if (k.floor) { b.downforce += .176; b.drag -= .012; b.belly -= .012; }
  const height = dial(m,'height')*.025, damper = 1+.18*dial(m,'damping'), bars = dial(m,'bars'), wing = dial(m,'wing');
  b.cg += height; b.lift += height; b.bump += Math.min(0,height); b.belly += height;
  b.rebound *= damper; b.compression *= damper;
  b.antiRollFront *= (k.bars ? 1.24 : 1)-bars*.27; b.antiRollRear *= (k.bars ? 1.24 : 1)+bars*.27;
  d.frontBias += (k.bias ? -.02 : 0)+.045*dial(m,'bias');
  b.downforce *= 1+.24*wing; b.drag += .034*wing; b.balance -= .044*wing;
  return t;
}
