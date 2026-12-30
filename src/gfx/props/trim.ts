import { Cut, Panel, Piece, samples, sole, stitch, tau } from '../people/cut.ts';
import { coat } from '../people/body.ts';
import { wrap } from '../people/scarf.ts';

const { abs, max, sin, cos, PI, sign } = Math;

// Cut both pieces on the same circle. The riding sleeve goes much further
// under the arm than over it, so a straight cuff alone would cut through.
export const HEM = .16;
const RIM = .066;
export function cuff(s: number, a: number, d = HEM, width = RIM): [number,number,number] {
  const r = width + .002*sin(3*a+.23) + .001*sin(4*a-2);
  return [s*(.19+r*sin(a)),.45-d,-.005-r*cos(a)];
}

/** Street clothes. A collar which turns up against the rain, not the one under a crash helmet.
 * The two cuffs turn back into the sleeve round the wrist, even when the palm is towards the camera. */
export function outside(level: number) {
  const k = new Cut(level), near = level === 1;
  const collar = near ? [[.44,.124,.11], [.465,.145,.133], [.501,.14,.128], [.517,.131,.117],
    [.536,.12,.107], [.566,.113,.103], [.581,.112,.103], [.588,.102,.098], [.579,.082,.079], [.543,.071,.063]] :
    [[.437,.133,.12],[.519,.14,.123],[.581,.11,.102],[.57,.06,.067]];
  k.sew(Piece.Coat, Panel.Neck, samples(near ? 18 : 10, -PI, PI), collar.map((_,i)=>i), (a,i) => {
    const [h,w,r] = collar[i], front = max(0,cos(a)), pleat = .004*sin(4*a+29*h)+.006*sin(3*a-34*h);
    const y = h - .042*front**4 + .008*sin(a+.9) + .52*pleat;
    return stitch([(w+pleat)*sin(a),y,-.012-(r+pleat)*cos(a)],a*.125,y,0,0,0,
      i === 0 || i === collar.length-1 ? .53 : .93 + 9*pleat);
  },true);
  // A ribbed neck lies flat on the shirt. Its last row goes back inside.
  const binding = near ? [[.543,-.003],[.546,.005],[.559,.006],[.566,.003],[.565,-.019]] : [[.54,.003],[.565,.008],[.561,-.019]];
  k.sew(Piece.Belly, Panel.Collar, samples(near ? 16 : 10,-PI,PI), binding.map((_,i)=>i), (a,i) => {
    const p = coat(a,binding[i][0],binding[i][1]);
    p.u = a*.093; p.shade = i === binding.length-1 ? .47 : .9;
    return p;
  },true);
  // Turn in the last ring of the open shirt. The lapels alone leave a
  // small sight of the background between the back of the collar and the neck.
  k.sew(Piece.Upper, Panel.ShirtEdge, samples(near ? 24 : 12, -PI, PI), [0,1], (a,t) => {
    const p = coat(a,.565,-.056*t);
    p.p[1] -= .012*t; p.u = a*.13; p.v = .10+.046*t; p.shade = .70-.31*t;
    return p;
  },true);
  // Without a helmet you can see the inside of the last turn of wool.
  k.sew(Piece.Tails, Panel.Scarf, samples(near ? 20 : 10,-PI,PI), near ? [0,.2,.61,1] : [0,1], (u,t) => {
    const p = wrap(u,1);
    p.p[0] *= 1-.48*t; p.p[2] *= 1-.48*t;
    p.p[1] -= .041*t*t;
    p.v += .059*t; p.shade = .74-.22*t;
    return p;
  },true);
  const bag = near ? [[.064,.088,.039], [.087,.151,.071], [.131,.158,.081], [.336,.144,.078], [.40,.143,.077], [.451,.116,.065], [.471,.076,.042]] :
    [[.08,.122,.061], [.15,.159,.075], [.361,.147,.076], [.456,.111,.061]];
  k.sew(Piece.Harness, Panel.Hump, samples(near ? 10 : 6,-PI,PI), bag.map((_,i)=>i), (a,i) => {
    const [y,w,d] = bag[i], round = (s: number) => sign(s)*abs(s)**.68;
    return stitch([w*round(sin(a)),y,.16-d*round(cos(a))],.125*a,y,0,0,0,.84-.14*cos(a));
  },true);
  for (const s of [-1,1]) {
    // The open jacket has two turned points. Cut them on the chest itself so
    // that the lower edge clears the shirt from the throat to the shoulder.
    const lapel = near ? [[0,.004], [0,.016], [.11,.018], [.65,.014], [.94,.014], [1,.009], [1,-.009]] :
      [[0,.007], [.04,.027], [.88,.021], [1,-.006]];
    const turns = near ? [0,.023,.054,.10,.165,.24,.33,.44,.56,.68,.81,1] : [0,.06,.15,.32,.51,.75,1];
    k.sew(Piece.Upper, Panel.ShirtEdge, turns, lapel.map((_,i)=>i), (u,i) => {
      const [t,lift] = lapel[i], throat = .447-.221*t;
      const a = s*(throat + u*(PI-throat));
      const lower = .542 - .096/(1+12*u);
      const h = lower + (.561-lower)*t;
      const p = coat(a,h,lift);
      p.u = a*.13; p.v = t*.10; p.shade = i === 0 ? .52 : .88+.085*t;
      return p;
    },s>0,false);
    const strap = near ? [.147,.20,.269,.34,.392,.44,.465,.486,.5,.513,.518,.486,.45,.404] : [.14,.277,.401,.47,.511,.512,.426];
    k.sew(Piece.Harness, Panel.Webbing, samples(near ? 2 : 1,-1,1), strap.map((_,i)=>i), (u,i) => {
      const h = strap[i], back = i >= strap.length - (near ? 4 : 2);
      const a = (h < .269 && !back ? .794+4.04*(.269-h) : .794) + .138*u;
      const p = coat((back ? PI-a : a)*s,h,.021 + (h >= .26 && h <= .443 && !back ? .008 : 0) - .004*u*u);
      if (h>.48) { p.p[0] = (.129+.019*u)*s; p.p[2] *= .78; }
      p.shade = .88-.147*u*u; p.v = back ? 1.03-h : h; p.u = .026*u;
      return p;
    },s>0,false);
    // Finish both open ends of a summer suit. The forearm and the calf
    // run inside the turn-up so a lifted hand shows the inside of the hem.
    const arm = s<0 ? 1 : 6, shin = arm+3;
    const short = near ? [[HEM,RIM],[.162,.071],[.166,.072],[.185,.071],[.189,.061],[.178,.037]] :
      [[HEM,RIM],[.19,.071],[.184,.036]];
    k.sew(Piece.Tweed, Panel.Piping, samples(near ? 12 : 8,-PI/2,1.5*PI), short.map((_,i)=>i), (a,i) => {
      const [d,r] = short[i];
      return stitch(cuff(s,a,d,r), a/tau, d, arm, arm, 0, i === short.length-1 ? .46 : i ? .94 : .75);
    },s<0);
    const turn = near ? [[.539,.059],[.551,.081],[.564,.083],[.604,.08],[.608,.074],[.603,.038]] :
      [[.541,.081],[.606,.084],[.602,.043]];
    k.sew(Piece.Calf, Panel.Stripe, samples(near ? 10 : 6,-PI,PI), turn.map((_,i)=>i), (a,i) => {
      const [d,r] = turn[i];
      return stitch([s*(.097+r*sin(a)),-d-.009*sin(2*a),.009-r*cos(a)], a/tau, d, shin, shin, 0,
        i === turn.length-1 ? .51 : .9);
    },s<0);
    const boot = near ? [[.045,.044,.058], [.107,.063,.083], [.157,.066,.076], [.273,.081,.086], [.335,.087,.089], [.341,.089,.092], [.349,.052,.056]] :
      [[.059,.058,.067],[.129,.066,.073],[.339,.08,.091]];
    k.sew(Piece.Riding, Panel.Boot, samples(near ? 8 : 6,-PI,PI), boot.map((_,i)=>i), (a,i) => {
      const [h,w,d] = boot[i];
      return stitch([.092*s+w*sin(a),sole+h,.003-d*cos(a)],.076*a,h,shin,shin,0,i === 0 ? .67 : .95);
    },true);
  }
  if (near) {
    for (const s of [-1,1]) {
      const arm = s < 0 ? 2 : 7;
      const cuff = [[.533,.047],[.549,.061],[.589,.054],[.593,.035],[.584,.007]];
      k.sew(Piece.Arms, Panel.Facing, samples(8,-PI,PI), cuff.map((_,i)=>i), (a,i) => {
        const [d,r] = cuff[i];
        return stitch([s*(.19+r*sin(a)),.45-d,-r*cos(a)],a/tau,d,arm,arm,0,i===4?.51:i===3?.75:.94);
      },s<0);
      // Slanted slash pockets with the ends turned under.
      const patch = [[-.017,-.004],[-.014,.009],[-.011,.014],[.012,.013],[.014,.005],[.02,-.003]];
      k.sew(Piece.Runner, Panel.Pocket, patch.map((_,i)=>i), samples(5), (i,v) => {
        const [x,d] = patch[i], y = .071+.113*v, u = (.68+.466*v + x*6)*s;
        const p = coat(u,y,d-.006*(2*v-1)**6);
        p.shade = i===0 || i===5 ? .51 : .93; p.u = x; p.v = y;
        return p;
      },s>0,false);
    }
    // The exposed end of the scarf follows the chest, away from the zip.
    k.sew(Piece.Tails, Panel.Tail, samples(4,-1,1), samples(7), (u,v) => {
      const a = -.38+.29*u+.07*sin(5*v), h = .247+.272*v-.01*u;
      const p = coat(a,h,.021+.013*sin(v*PI)+.007*sin(5*u+4*v));
      p.shade = .89+.08*sin(4*u+6*v); p.u = u*.055; p.v = h;
      return p;
    },true,false);
    for (const h of [.138,.229,.32,.411]) k.oval(Piece.Chef, Panel.Button, 0, coat(0,h,.009).p, [.008,.008,.005],5);
    // The slider and its pull sit proud of the teeth.
    for (const [h,w,r] of [[.423,.008,.011],[.406,.005,.017]]) {
      k.oval(Piece.Wax, Panel.Buckle, 0, coat(0,h,.017).p, [w,r,.005],6);
    }
  }
  return k.finish();
}
/** About forty pixels from hat to boot. The same jacket tapers at the waist. Keep the knee
 * and elbow, but a four-sided cuff is enough for this view and for the soft shadows. */
export function outline() {
  const k = new Cut(2), ring = samples(4,-PI*.25,PI*1.75);
  k.sew(Piece.Coat, Panel.Back, samples(8,-PI,PI), [.027,.188,.42,.482,.562],
    (a,y) => coat(a,y),true);
  for (const s of [-1,1]) {
    const arm = s < 0 ? 1 : 6, thigh = arm+2;
    const rows = [[-.018,.057],[.087,.081],[.311,.068],[.59,.045]];
    k.sew(Piece.Upper, Panel.Sleeve, ring, [0,1,2,3], (a,i) => {
      const [d,r] = rows[i], end = i === 3;
      return stitch([s*((i ? .19 : .156)+r*sin(a)),.45-d,-r*cos(a)],a/tau,d,i ? arm : 0,i ? arm+1 : arm,end ? 1 : i === 2 ? .5 : 0,.94);
    },s<0);
    const legs = [[-.045,.116],[.259,.111],[.44,.083],[.824,.063]];
    k.sew(Piece.Legs, Panel.Trouser, ring, [0,1,2,3], (a,i) => {
      const [d,r] = legs[i];
      return stitch([s*(.092+r*sin(a)),-d,-r*cos(a)],a/tau,d,thigh,thigh+1,i===3?1:i===2?.5:0,.91);
    },s<0);
    k.sew(Piece.Shoes, Panel.Boot, ring,[0,1], (a,i) =>
      stitch([s*.092+.071*sin(a),sole+.004+i*.116,-.038-.146*cos(a)],a*.1,i*.1,thigh+2),true);
  }
  return k.finish();
}
