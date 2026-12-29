/** The two seats exchange owners on a hard knock. All coordinates belong to the outfit, including the targets for hands and feet. */
import type { Quat, Vec3 } from '../../contracts.ts';
import { lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import { Figure } from './crew.ts';
import type { Act, Place } from './index.ts';

const { sin, cos, PI } = Math, bike = .36, chair = -.392;
const place = (): Place => ({ at:[0,0,0], q:[0,0,0,1] });
function set(v: Vec3, x: number, y: number, z: number) { v[0] = x; v[1] = y; v[2] = z; }
function rotate(q: Quat, yaw: number, pitch: number, roll: number) {
  const a = sin(yaw*.5), b = cos(yaw*.5), c = sin(pitch*.5), d = cos(pitch*.5), e = sin(roll*.5), f = cos(roll*.5);
  q[0] = b*c*f+a*d*e; q[1] = a*d*f-b*c*e; q[2] = b*d*e-a*c*f; q[3] = b*d*f+a*c*e;
}

function follow(q: Quat, a: Quat) {
  const x = q[0], y = q[1], z = q[2], w = q[3];
  q[0] = a[3]*x+a[0]*w+a[1]*z-a[2]*y; q[1] = a[3]*y+a[1]*w+a[2]*x-a[0]*z;
  q[2] = a[3]*z+a[2]*w+a[0]*y-a[1]*x; q[3] = a[3]*w-a[0]*x-a[1]*y-a[2]*z;
}

function offset(out: Vec3, p: Place, x: number, y: number, z: number) {
  const q = p.q, a = 2*(q[1]*z-q[2]*y), b = 2*(q[2]*x-q[0]*z), c = 2*(q[0]*y-q[1]*x);
  set(out,p.at[0]+x+q[3]*a+q[1]*c-q[2]*b,p.at[1]+y+q[3]*b+q[2]*a-q[0]*c,p.at[2]+z+q[3]*c+q[0]*b-q[1]*a);
}

function scarf(p: Place, chest: Place, wind: number, beat: number) {
  offset(p.at,chest,0,.508,.112);
  rotate(p.q,.16*sin(beat*.72),.91-wind*(.99+.22*sin(beat)),.3*cos(beat));
}

export function act(): Act {
  const rider = new Figure('rider'), reader = new Figure('reader'), bars = place(), revs = place(), speed = place(), board = place();
  const headlamp = { at:[0,0,0] as Vec3, turn:0 };
  const fork = place(), wheel = place(), hand: Vec3 = [0,0,0];
  const silk = place(), woolly = place(), leaf = place(), roll: Quat = [0,0,0,1];
  let parked = false, flying = false, inside = false, driver = rider;
  return {
    headlamp,
    update(m) {
      parked = m.parked; inside = m.inside;
      const car = m.car, front = car.wheels[1], a = car.shed;
      const balance = a?.[1] ?? 0, h = a?.[2] ?? 0, push = a?.[3] ?? 0;
      const changed = h < -.5, jump = Math.max(0,h,-1-h), across = saturate(-h);
      const fast = push < 0, k = Math.abs(push), out = k > 0 && k < 1 && (a?.[0] ?? 1) < .55;
      const wind = saturate(Math.abs(car.speed)/16), beat = car.s*.63;
      const sheet = Math.floor((car.s+5)/96), d = car.s-sheet*96, delay = sheet%4 === 2 ? 17 : 0;
      const stuck = delay ? smoothstep(-1,2,d)-smoothstep(delay,delay+4,d) : 0;
      driver = changed ? reader : rider;
      const passenger = changed ? rider : reader;
      // The stanchions slide along the steering axis. Both halves of the hub, the bars and the clocks turn about it.
      const rake = Math.atan2(.247,.622), angle = .5*front.steer/cos(rake);
      set(bars.at,bike,.952,-.478);
      bars.q[1] = cos(rake)*sin(angle); bars.q[2] = sin(rake)*sin(angle); bars.q[3] = cos(angle);
      offset(headlamp.at,bars,0,-.05,-.237); headlamp.turn = front.steer;
      set(fork.at,bike,.33+front.travel,-.725+front.travel*(.247/.622));
      fork.q = bars.q; wheel.at = fork.at;
      rotate(wheel.q,0,-front.spin,0); follow(wheel.q,bars.q);
      for (let s = -1; s <= 1; s += 2) {
        const dial = s < 0 ? revs : speed, fraction = s < 0 ? car.rpm/8000 : Math.abs(car.speed)*3.6/160;
        offset(dial.at,bars,.066*s,.082,-.032);
        rotate(dial.q,0,-.842,PI*1.5*(.5-fraction)); follow(dial.q,bars.q);
      }

      // The rider ducks into a bend. On a knock they pass fore and aft of each other, with the notes hanging in the air between them.
      const exchange = sin(PI*across), changing = exchange > .0001, turn = smoothstep(.08,.92,across);
      // In the seat the passenger passes behind the camera. Keep their hands out beyond the left grip.
      const left = Math.max(0,balance), right = Math.max(0,-balance)*(inside ? .24 : 1), reach = left+right;
      let x = chair-.286*left+.483*right, y = .484+.341*left+.435*right+jump, z = .14+.12*left+.406*right;
      // At full stretch keep the notes out beyond the goggles and let the left elbow pass under the chin.
      let bx = x-.405*left+.052*right, by = y+.406+.074*left+.087*right+.058*jump, bz = z-.356+.02*left+.08*right;
      const wave = .021*sin(.32*car.s)*wind;
      let bow = -.52+.22*reach+wave, twist = .38*left-.76*right, bank = -.46*left+.44*right+wave;
      if (changing) {
        x = chair; y = .484; z = .14; bx = x+.226*exchange; by = .89+1.33*exchange; bz = -.216;
        bow = -.52; twist = 2*PI*turn; bank = 0;
      }

      if (!changing) {
        driver.pegs(bike,.902,.227,jump*.37,-balance*.27);
        driver.look = balance*.24;
        if (inside) driver.seated(bike,.593,.224);
        for (let s = -1; s <= 1; s += 2) {
          offset(hand,bars,s*.316,.092,.206);
          driver.hand(s,hand[0],hand[1],hand[2]).foot(s,bike+s*.2,.267,.068);
          if (inside) driver.elbow(s,s*.35,-1,1);
        }
        driver.solve(m);
      } else for (let i=0; i<2; i++) {
        const who = i ? reader : rider, t = i ? turn : 1-turn;
        const xx = lerp(chair,bike,t), yy = lerp(.484,.902,t)+exchange*(inside ? 2.1 : i ? 1.22 : 1), zz = lerp(.14,.227,t)+exchange*(i ? -.42 : .41);
        who.seated(xx,yy,zz);
        who.lean = .31*t; who.bank = (i ? -.48 : .48)*exchange; who.look = (i ? -.72 : .72)*exchange;
        for (let s = -1; s <= 1; s += 2) {
          who.hand(s,xx+s*lerp(.126,.316,t)+s*.266*exchange,lerp(.89,1.044,t)+1.51*exchange,zz-.356-.143*t);
          who.foot(s,xx+s*(.115+.085*t+.08*exchange),yy-.187-.448*t-.12*exchange,zz-.751+.592*t+.512*exchange);
        }
        who.solve(m,who === driver);
      }

      if (out && !changing) {
        // Vault the spare, get both hands against it, then tumble back. At speed there is just time for two steps.
        const start = fast ? .217 : .179, end = fast ? .55 : .626;
        const away = smoothstep(0,start,k), home = smoothstep(end,1,k), running = away-home;
        const up = sin(PI*saturate(k/start)), back = sin(PI*saturate((k-end)/(1-end)));
        const stride = (fast ? 1 : 2.5)*PI*2*saturate((k-start)/(end-start));
        const tuck = up+back;
        x = lerp(x,chair-.054,running); y = lerp(y,.838+.07*Math.abs(cos(stride)),running)+up*1.01+back*1.26;
        z = lerp(z,1.584,running);
        passenger.seated(x,y,z); passenger.lean = .72*running+.31*tuck; passenger.nod = -.24*running;
        // The clipboard catches on the windscreen until the owner returns.
        const clip = smoothstep(0,.1,k)-smoothstep(.87,1,k);
        bx = lerp(bx,chair,clip); by = lerp(by,.944,clip); bz = lerp(bz,-.303,clip); bow = lerp(bow,-.11,clip);
        for (let s = -1; s <= 1; s += 2) {
          const lift = Math.max(0,s*sin(stride)), sweep = s*cos(stride);
          const fy = lerp(.297,.006+.47*lift+(fast ? .071 : 0),running), fz = lerp(-.611,z+.073+.39*sweep,running);
          passenger.foot(s,x+s*(.119+.066*tuck),lerp(fy,y-.254,tuck),lerp(fz,z-.36,tuck));
          passenger.knee(s,.15*s,.55,-1);
          passenger.hand(s,lerp(bx+s*.126,x+s*.154,running),lerp(lerp(by,.781,running),y+.23,tuck),lerp(lerp(bz,.929,running),z-.411,tuck));
        }
        passenger.solve(m,false);
        if (back) { rotate(roll,0,-home*2*PI,0); passenger.turn(roll); }
      }
      set(board.at,bx,by,bz); rotate(board.q,twist,bow,bank);
      if (!changing && !out) {
        passenger.seated(x,y,z);
        passenger.bank = 1.09*left-.934*right; passenger.lean = .044+.23*right;
        const shake = stuck*(smoothstep(2,6,d)-smoothstep(15,18,d));
        passenger.twist = -.46*right; passenger.nod = .384-.321*reach-shake*(.49+.176*sin(2.41*d));
        passenger.look = .34*left-.42*right-shake*(1.36+.32*sin(1.75*d));
        for (let s = -1; s <= 1; s += 2) {
          passenger.foot(s,chair+s*.115+.237*right,.297+.18*reach+.118*jump,-.611+.458*left+.703*right);
          offset(hand,board,s*.126,0,0);
          passenger.hand(s,hand[0],hand[1],hand[2]);
          if (s < 0) passenger.elbow(s,-.32+.63*left,-1,.42);
        }
        passenger.solve(m,false);
      }
      if (!parked) {
        scarf(silk,rider.pose('crew_rider_chest')!,wind,beat);
        scarf(woolly,reader.pose('crew_reader_chest')!,wind,beat+.9);
      }
      // A sheet starts to lift before the distance mark, then peels off and flutters past the camera.
      flying = !parked && sheet > 0 && d < delay+18;
      if (flying) {
        const t = Math.max(0,d-delay)/18, lift = smoothstep(-5,0,d), s = inside || sheet%2 ? -1 : 1;
        set(leaf.at,bx+s*t*(1.51+.39*sin(d)),by+.22*lift+1.22*sin(t*3.42),bz+.06*lift+t*t*8.4);
        rotate(leaf.q,twist+s*t*9,bow+.85*lift+sin(d)*t*2,bank+s*t*6);
        // Every fourth sheet takes a detour by way of the passenger's goggles.
        if (stuck && !changing) {
          const head = passenger.pose(changed ? 'crew_rider_head' : 'crew_reader_head')!;
          offset(hand,head,0,.021,-.223);
          for (let i=0; i<3; i++) leaf.at[i] = lerp(leaf.at[i],hand[i],stuck);
          const q = leaf.q, h = head.q;
          const sign = q[0]*h[0]+q[1]*h[1]+q[2]*h[2]+q[3]*h[3] < 0 ? -1 : 1;
          for (let i=0; i<4; i++) q[i] = lerp(q[i],sign*h[i],stuck);
          const inv = 1/Math.hypot(q[0],q[1],q[2],q[3]);
          for (let i=0; i<4; i++) q[i] *= inv;
        }
      }
    },
    pose(name) {
      if (name === 'bars') return bars;
      if (name === 'caliper_FR') return fork;
      if (name === 'wheel_FL' || name === 'wheel_FR') return wheel;
      if (name === 'revs') return revs;
      if (name === 'speed') return speed;
      if (name === 'board') return parked ? null : board;
      if (name === 'leaf') return parked || !flying ? null : leaf;
      if (name === 'silk') return parked || inside && driver === rider ? null : silk;
      if (name === 'woolly') return parked || inside && driver === reader ? null : woolly;
      if (inside && (name.endsWith('_chest') || name.endsWith('_arm_L') || name.endsWith('_arm_R')) && driver.pose(name)) return null;
      const own = rider.pose(name);
      return own === undefined ? reader.pose(name) : own;
    },
  };
}
