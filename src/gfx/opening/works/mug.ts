import { MUG } from '../score.ts';
import { ease } from '../motion.ts';
import type { Work } from '../work.ts';
import { enamel, glass, steel, tau, type Bench } from './bench.ts';
import { turned } from './carving.ts';

const { sin, cos } = Math;
const [x,,z] = MUG, wall = .77, brim = 1.49, level = 1.315;
const milk = enamel(0xfff3d1), blue = enamel(0x113858), club = enamel(0x145257);
const red = enamel(0xad291e), honey = enamel(0xebad48), iron = steel(0x412b20);

/** Roll the blue edge over the inside of the cup. A few knocks have taken the enamel off. */
function shell(k: Bench) {
  const n = k.small ? 44 : 104;
  function strip(paint: number, ...profile: [number,number][]) {
    for (let j=1; j<profile.length; j++) for (let i=0; i<=n; i++) {
      const a = tau*i/n, u = sin(a), v = cos(a);
      const p = k.vertex(u*profile[j-1][1], profile[j-1][0], v*profile[j-1][1], paint);
      k.vertex(u*profile[j][1],profile[j][0],v*profile[j][1],paint);
      if (i) k.face(p-2,p-1,p+1,p);
    }
  }
  strip(blue,[0,.735],[.021,.756],[.049,.756]);
  strip(milk,[.049,.756],[.067,wall],[1.453,wall]);
  strip(blue,[1.453,wall],[1.472,.792],[brim,.801],[1.515,.789],[1.523,.765],[1.511,.741],[1.47,.737]);
  strip(milk,[1.47,.737],[1.438,.739],[1.19,.739]);
  for (const h of [.112,1.346]) {
    strip(red,[h,.772],[h+.026,.772]);
    strip(blue,[h+.041,.772],[h+.053,.772]);
  }
  if (!k.small) for (const [a,y,s] of [[-.53,1.449,.067],[-.45,1.426,.027],[.673,.181,.049],[.73,.211,.018],[-.946,.513,.029]]) {
    k.at(0,y,0,'y',a,()=>{
      for (let i=0; i<9; i++) {
        const t = tau*i/9, b = i*3.31;
        k.disc(.64*s*sin(t),s*.41*cos(t),.772,s*(.37+.16*sin(b)),.011,i%3?iron:0x693a25,6);
      }
    });
  }
  // A strip of bent steel with the edges turned under.
  const count = k.small ? 12 : 34;
  for (let i=0; i<=count; i++) {
    const a = Math.PI*i/count, u = .745+.588*sin(a), v = .793+.498*cos(a);
    const b = k.vertex(u-.044*sin(a),v-.044*cos(a),-.132,milk);
    for (const [r,d] of [[-.044,.132],[-.022,.151],[.032,.151],[.044,.122],[.044,-.122],[.032,-.151],[-.022,-.151]])
      k.vertex(u+r*sin(a),v+r*cos(a),d,Math.abs(d)>.14?blue:milk);
    if (i) for (let j=0; j<8; j++) {
      const p = b+j, q = b+(j+1)%8;
      k.face(p,q,q-8,p-8);
    }
  }
}

/** Print the club's chequered seal on the cylinder, following its curve down to the last tooth. */
function transfer(k: Bench) {
  function dot(u: number, v: number, r: number, colour: number) {
    return k.vertex(r*sin(u/wall),.763+v,r*cos(u/wall),colour);
  }
  const n = 22*4;
  for (let i=0; i<n; i++) {
    const a = tau*i/n, b = tau*(i+1)/n;
    const row = [0,.086,.172,.258,.343,.374,.407,i%4<2 ? .48 : .43];
    for (let j=0; j<row.length-1; j++) {
      const p = row[j], q = row[j+1], ink = j===4 ? honey : j===6 ? blue : club;
      const l = dot(p*sin(a),p*cos(a),.773,ink);
      dot(q*sin(a),q*cos(a),.773,ink);
      dot(q*sin(b),q*cos(b),.773,ink);
      dot(p*sin(b),p*cos(b),.773,ink);
      k.face(l,l+1,l+2,l+3);
    }
  }
  function box(u: number, v: number, w: number, h: number) {
    const l = dot(u,v,.776,honey);
    dot(u+w,v,.776,honey); dot(u+w,v+h,.776,honey); dot(u,v+h,.776,honey);
    k.face(l,l+1,l+2,l+3);
  }
  for (const y of [-.247,.205]) for (let i=-2; i<2; i++) box(.11*i,y,.11,.042);
  for (let i=0; i<4; i++) for (let j=0; j<3; j++) if ((i+j)%2===0) box((i-2)*.102,(j-1.5)*.102,.102,.102);
}

export function mug(): Work {
  let tea: number, spoon: number;
  const silver = steel(0xd3d4cb);
  return {
    land:'mug', length:12,
    sounds:[{at:9.75,kind:'click',weight:.23,pos:[x,brim,z]}],
    build(k) {
      k.at(x,0,z,'y',1.021,()=>{ shell(k); transfer(k); });
      tea = k.piece('tea',()=>{
        turned(k,x,level,z,glass(0x924617),[[-.12,.747],[.023,.747],[.006,.715],[0,.65]],k.small?36:84);
        if (!k.small) for (let i=0; i<32; i++) {
          const a = 1.75+.054*i+sin(i)*.036, r = .68+.015*cos(i*2), b = .009+.008*sin(i*7);
          k.puff(x+r*sin(a),level+.009,z+r*cos(a),b,b*.51,glass(0xde9d59));
        }
      });
      spoon = k.piece('spoon',()=>k.at(x-.46,level,z-.474,'z',.38,()=>{
        k.board(0,-.26,0,.078,.916,.026,silver,.012);
        k.at(0,.647,0,'y',.61,()=>turned(k,0,0,0,silver,[[-.09,.038,.016],[.095,.075,.023],[.133,.069,.021],[.169,.026,.013]],16));
      }));
    },
    move(t,put) {
      const u = t-9.75, swing = .046*Math.exp(-Math.max(0,u)*2);
      put(tea).turn('x',swing*cos(u*8),x,level,z).turn('z',swing*sin(u*8),x,level,z);
      put(spoon).turn('z',.12*(ease(t,9,9.75)-.21*ease(t,9.75,9.93)-1),x-.46,level,z-.474);
    },
  };
}
