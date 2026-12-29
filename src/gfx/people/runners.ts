/** Two short sleeves, hide straps crossed over the shoulder blades, and a pair of very busy legs.
 * The bare feet, nails, extra exposures and little wheel of toes still ride on the car. */
import { LOWER, SHIN, THIGH, UPPER } from '../shed/crew.ts';
import { Cut, Panel, Piece, hill, samples, stitch, tau, unit } from './cut.ts';
import { facing } from './body.ts';

const { PI, cos, sin, max } = Math;
const run = Piece.Runner;

function arms(k: Cut, s: number) {
  const arm = s < 0 ? 1 : 6, around = samples(k.pick(16, 10, 6), -PI/2, 1.5*PI);
  const limb = (a: number, d: number, lift = 0) => {
    const x = sin(a), f = cos(a), outer = max(0, x), inner = max(0, -x);
    const biceps = hill((d-.207)*17), triceps = hill((d-.187)*13), elbow = hill((d-UPPER)*31);
    const forearm = hill((d-.394)*13), wrist = hill((d-.554)*18), tendon = hill((x-.24)*6);
    const r = .046 + lift + .009*triceps + .007*biceps + .007*forearm + .009*elbow - .009*wrist;
    const w = r + forearm*(outer*.009 + inner*.003) - .004*elbow;
    const z = r + max(0,f)*(.011*biceps - .013*elbow + .009*forearm) + max(0,-f)*(.009*triceps + .014*elbow);
    const shade = .98 - .17*elbow*max(0,f) - .083*tendon*forearm - hill((d-.14)*42)*.34;
    return stitch([s*(.19+x*w), .45-d, -f*z + .006*elbow], a*.05, d, arm, arm+1, unit(.5+(d-UPPER)/.16), shade);
  };
  const ds = k.level === 2 ? [.078,.21,UPPER,.418,.58] : k.level ? [.08,.148,.211,.256,.289,UPPER,.336,.362,.405,.451,.5,.569,.582] :
    [.077,.11,.134,.16,.186,.211,.233,.259,.275,.292,.305,UPPER,.326,.335,.348,.366,.391,.417,.442,.47,.504,.531,UPPER+LOWER-.076];
  k.sew(run, Panel.Skin, around, ds, limb, s < 0);
  if (k.level === 2) return;
  k.sew(run, Panel.Tape, around, [.488,.499,.507,.539,.55,.573,.587], (a,d) => limb(a,d,.01 + .003*cos(113*d)), s < 0);
  for (const y of [.499, .562]) k.sew(run, Panel.Buckle, around, [y,y+.004,y+.013,y+.017],
    (a,d) => limb(a,d,.012 + .006*sin(PI*(d-y)/.017)), s < 0);
}

function legs(k: Cut, s: number) {
  const hip = s < 0 ? 3 : 8, arc = samples(k.pick(18, 12, 8), -PI/2, 1.5*PI);
  const leg = (a: number, d: number, lift = 0) => {
    const f = cos(a), x = sin(a), front = max(f,0), calf = hill((d-.576+.029*x)*11);
    const knee = hill((d-THIGH)*23), thigh = hill((d-.259)*9), ankle = hill((d-.85)*26);
    const r = .047 + .014*hill((d-.402)*6) + .029*thigh + .008*knee + .018*calf - .007*ankle + lift;
    const w = r + .008*thigh*x - .004*knee + .005*calf;
    const edge = hill((x-.097)*7), z = r + .011*knee*front**4 + .012*thigh*front + .008*edge*calf*front;
    const shade = .99 - .15*knee*(1-front) - .23*hill((d-.216)*39) - .066*hill((x+.31)*7)*calf;
    return stitch([s*(.092 + x*w), -d, .017*calf - .006*thigh - f*z], a*.065, d, hip, hip+1, unit(.5+(d-THIGH)/.184), shade);
  };
  k.sew(run, Panel.Trouser, arc, k.level === 2 ? [-.066,.048,.22] : [-.071,-.021,.044,.091,.126,.158,.192,.211,.223], (a,d) => {
    const w = .092 + .011*hill((d-.101)*11) - .027*hill((d+.082)*21) + .004*cos(6*a+35*d);
    return stitch([s*(.092+w*sin(a)), -d, .005-(w+.012)*cos(a)], a/tau, d, hip, hip, 0, .9 + .1*sin(a), .25);
  }, s < 0);
  const rows = k.level === 2 ? [.16,.27,.35,THIGH,.56,.69,.93] : k.level ?
    [.165,.209,.252,.31,.371,.407,THIGH,.472,.516,.572,.646,.705,.797,.861,.945] :
    [.161,.199,.22,.245,.27,.299,.326,.347,.365,.383,.399,.414,.424,THIGH,.45,.462,.476,.493,.518,.543,.574,.6,.631,.66,.706,.758,.796,.82,.85,.89,.918,SHIN+THIGH+.023];
  k.sew(d => d > THIGH ? Piece.Calf : run, Panel.Skin, arc, rows, leg, s < 0);
  if (k.level === 2) return;
  k.sew(run, Panel.Buckle, arc, [.178,.182,.193,.196], (a,d) =>
    stitch([s*(.092+.111*sin(a)), -d, .005-.121*cos(a)], a*.108, d, hip), s < 0);
  // Leather at the ankle, then the narrow anklet which catches the light on every other step.
  k.sew(Piece.Calf, Panel.Tape, arc, [.798,.804,.832,.847], (a,d) => leg(a,d,.011), s < 0);
  k.sew(Piece.Calf, Panel.Buckle, arc, [.815,.819,.83,.834], (a,d) => leg(a,d,.015), s < 0);
}

export function runners(k: Cut) {
  const flap = facing(k);
  for (const s of [-1, 1]) {
    arms(k,s); legs(k,s);
    if (k.level === 2) continue;
    const path = (angle: number, y: number, w: number) => [y, angle-w, angle+w];
    const strap = (p: number[][]) => flap(run, Panel.Tape, p, .012, k.level ? 2 : 5, .003);
    strap([.158,.198,.216,.24,.283,.321,.363,.392,.424,.454,.48,.506].map(y => path(s*(.9-.45*(y-.321)), y, .097)));
    const back = [.154,.19,.217,.25,.286,.314,.337,.364,.397,.427,.454,.476,.5];
    strap(back.map(y => path(PI + s*(.296-y)*4.13, y, .109)));
    if (!k.level) for (const y of [.236,.281,.336,.391]) {
      const x = .141 - (y-.3)*.019;
      k.oval(run, Panel.Piping, 0, [x*s,y,-.094], [.009,.008,.007], 6);
    }
  }
  if (k.level === 2) return;
  k.oval(run, Panel.Heel, 0, [0,.297,.142], [.049,.043,.021], k.pick(16, 8, 4));
  k.oval(run, Panel.Buckle, 0, [0,.297,.16], [.026,.024,.009], 8);
  for (const s of [-1,1]) {
    const a = s < 0 ? -PI : 0;
    flap(run, Panel.Team, [[.469,a-.77,a+.77], [.488,a-.77,a+.77], [.512,a-.77,a+.77]], .006, k.pick(20, 10, 4));
  }
}
