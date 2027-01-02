/** What the shed and the milk round have in common under the floorboards. */
import { copyFileSync, mkdirSync } from 'node:fs';
import { CAR_SPEC, type CarSpec } from '../../src/contracts.ts';
import { Press, type V, X, Y, Z, plus, mul, steps } from './press.ts';
import { cos, sin, tau, thread } from './flint.ts';
import { cockpit } from './fittings.ts';
import { lamp } from './open.ts';
import { body, black, chrome, dark, sides, tag } from './touring.ts';

export const finish = (base: V, roughness = .53, metallic = 0, clearcoat = 0) => ({ base, roughness, metallic, clearcoat });
export const roll = (a: number): V[] => [[cos(a), sin(a), 0], [-sin(a), cos(a), 0], Z];
export const pitch = (a: number): V[] => [X, [0, cos(a), sin(a)], [0, -sin(a), cos(a)]];
export const yaw = (a: number): V[] => [[cos(a), 0, -sin(a)], Y, [sin(a), 0, cos(a)]];
export const circle = (n: number) => steps(n, 0, tau).slice(1);

function running(p: Press, spec: CarSpec) {
  const { radius: r, tyre: w } = spec, half = spec.track / 2, base = spec.wheelbase / 2;
  const dairy = spec === CAR_SPEC.earlyriser;
  const n = p.count(68, 36, 18), h = p.count(36, 18, 10);
  for (const f of sides) for (const s of sides) {
    const name = 'wheel_' + (f < 0 ? 'F' : 'R') + tag(s), at: V = [s * half, r, f * base], axis = mul(X, s);
    p.node(name, at);
    // The wrinkles start at the bead and fade before the shoulder. The tread stays round.
    const rings = [[-1,.6],[-1,.82],[-.91,.929],[-.72,.991],[-.46,1],[.46,1],[.72,.991],[.91,.929],[1,.84],[1,.74],[.94,.65],[.9,.6]];
    p.skin(name, 'tyre', n, p.lod === 2 ? [0,1,4,5,8,11] : rings.map((_, i) => i), (u, i) => {
      const [x, y] = rings[i], a = u * tau, crease = !p.lod && i >= 8 && i <= 10 ? .005 * sin(17 * (a + y)) : 0;
      return plus(at, [s * (x * w + crease), r * y * cos(a), r * y * sin(a)]);
    }, (u, i) => [s * [-1,-.96,-.84,-.25,0,0,.25,.84,1,1,.94,1][i], cos(u*tau)*[0,.17,.54,.97,1,1,.97,.54,.17,0,-.22,-.26][i], sin(u*tau)*[0,.17,.54,.97,1,1,.97,.54,.17,0,-.22,-.26][i]], undefined, 1, true);
    p.lathe(name, chrome, at, axis, [[-w-.003,.16],[-w-.003,.19],[w,.19],[w+.003,.183],[w,.172],[.01,.155]], h);
    p.lathe(name, dark, at, axis, [[-.059,.16],[.008,.16],[.009,.002]], h);
    p.lathe(name, 'rim', at, axis, [[.01,.16],[w-.013,.154],[w-.009,.084],[w,.06],[w,.001]], h);
    p.lathe(name, chrome, at, axis, [[w-.002,.047],[w+.019,.043],[w+.025,.027],[w+.025,.001]], p.count(18,10,6));
    if (p.lod < 2) {
      const enamel = dairy ? 'blue' : 'spruce';
      p.lathe(name, enamel, at, axis, [[w-.002,.174],[w+.005,.168],[w+.004,.156],[w-.01,.151]], h);
      p.lathe(name, 'metal_brass', at, axis, [[w+.021,.033],[w+.029,.028],[w+.029,.001]], 8);
      // The nuts sit between the pressed vents. A rolled lip catches the light above each hole.
      for (const a of circle(8)) {
        const on = (y: number, t = a) => plus(at, [s*(w-.009), y*cos(t), y*sin(t)]);
        if (!p.lod) p.lathe(name, 'steel', on(.126), axis, [[-.006,.035],[.002,.032],[.002,.027]], 12);
        p.lathe(name, black, on(.126), axis, [[-.005,.031],[.001,.027],[.001,.001]], p.count(12,7,4));
        p.lathe(name, chrome, on(.065,a+tau/16), axis, [[-.006,.011],[.016,.011],[.016,.001]], 6);
      }
      if (dairy) p.lathe(name, 'milk', at, axis, [[w+.001,.204],[w+.006,.207],[w+.006,.215],[w+.001,.217]], n);
    }
    if (!p.lod) for (const radius of [.201,.276])
      p.lathe(name, 'tyre', at, axis, [[w-.005,radius-.004],[w+.003,radius],[w-.005,radius+.004]], n);
  }
  const span = half - .208, low = spec.radius + .016;
  for (const s of sides) {
    const x = s * span;
    for (const y of [low,.628]) p.tube(body, dark, [x,y,-base-.16], [x,y,base+.16], .037, 10, true);
    for (let j = 0; j < 6; j++) p.tube(body, 'steel', [x,j%2 ? low : .628,base*(j/3-1)], [x,j%2 ? .628 : low,base*((j+1)/3-1)], .024);
    for (const f of sides) {
      const z = f * base;
      p.tube(body, dark, [x,.628,z], [s*(half-.12),r,z], .034);
      if (p.lod < 2) thread(p, body, 'red', steps(p.count(64,30,0),0,1).map(t =>
        [x-s*.054+.046*cos(10*Math.PI*t),r+.014+.266*t,z+.046*sin(10*Math.PI*t)]), .009, Y);
      p.tube(body, chrome, [x-s*.054,r,z], [x-s*.054,.63,z], .019);
    }
    p.tube(s > 0 && spec === CAR_SPEC.earlyriser ? 'axle_R' : body, dark, [-half,r,s*base], [half,r,s*base], .06);
    p.tube(body, dark, [-span,.628,s*base], [span,.628,s*base], .032);
  }
}

async function driver(p: Press, suffix: string, eye: V, standing: boolean) {
  const k = new Press(p.lod), inside = 'interior', shift = plus(eye,[.335,1.075,.13],-1);
  await cockpit(k, suffix);
  for (const [name, n] of k.nodes) if (/^(crew_driver|hands|steering_wheel|needle_rpm)$/.test(name)) {
    n.translation = plus(n.translation, shift);
    // Leave a sight line over the rim with the front wheels a metre up. The float has a shorter footwell.
    if (standing && (name === 'hands' || name === 'steering_wheel')) n.translation[1] -= .105;
    if (standing && name === 'crew_driver') for (const part of n.parts)
      for (let i=2; i<part.position.length; i+=3) if (part.position[i]<-.44) part.position[i] = -.44+.753*(part.position[i]+.44);
    p.nodes.set(name,n);
  }
  const at = (x: number, y: number, z: number) => plus(eye,[x,y,z]);
  const edge = p.lod ? 0 : .025, drop = standing ? .116 : 0;
  p.box(inside,black,at(0,-.704,-.063),[.465,.136,.503],edge);
  p.box(inside,black,at(0,-.282,.256),[.45,.81,.117],edge,undefined,pitch(.19));
  for (const s of sides) {
    p.box(inside,black,at(s*.216,-.366,.17),[.069,.597,.163],edge,undefined,pitch(.19));
    p.tube(inside,dark,at(s*.152,-.725,.061),[eye[0]+s*.152,.69,eye[2]+.061],.033);
    p.tube(inside,'steel',[eye[0]+s*.303,.685,eye[2]+.32],at(s*.303,.19,.32),.024);
    p.tube(inside,'steel',at(s*.303,.19,.32),at(0,.204,.32),.024);
  }
  p.box(inside,black,at(0,-.366-drop,-.665),[.644,.244,.19],edge);
  if (!p.lod) for (const s of sides) {
    p.box(inside,'steel',at(.214*s,-.339-drop,-.563),[.167,.122,.013],.004);
    p.skin(inside,'dash',1,1,(u,v)=>at(.214*s+.154*(u-.5),-.302-drop+.03*(.5-v),-.555),Z,
      (_,u,v)=>[(432+482*u)/1024,((s<0?16:124)+91*v)/1024]);
    for (let j=-1; j<=1; j++) {
      const q = at(.214*s+.051*j,-.344-drop,-.551);
      p.tube(inside,black,plus(q,Z,-.009),q,.019,10,true);
      p.tube(inside,chrome,q,plus(q,[0,.019,.035]),.005,6,true);
      p.tube(inside,j===s?'red':black,plus(q,[0,.012,.021]),plus(q,[0,.023,.044]),.008,7,true);
    }
  }
  const hub = p.node('steering_wheel').translation, axis: V = [0,sin(.384),cos(.384)];
  p.tube(inside,dark,hub,plus(hub,axis,-.382),.031);
  const needle = p.node('needle_rpm'), c = needle.translation = at(standing ? -.249 : 0,-.219,-.567), r = .083, n = p.count(48,24,12);
  for (const part of needle.parts) for (let i=0; i<part.position.length; i++) if (i%3 !== 1) part.position[i] *= r/.052;
  p.lathe(inside,black,c,axis,[[-.1,.094],[.003,.094],[.004,.081]],n);
  p.lathe(inside,chrome,c,axis,[[.002,.091],[.007,.089],[.006,.083]],n);
  p.lathe(inside,'dash',c,axis,[[.001,r],[.001,.0001]],n,([x,y,z]) => [
    .1875*(1+(x-c[0])/r), .1875*(1-((y-c[1])*axis[2]-(z-c[2])*axis[1])/r)]);
  if (standing) p.tube(inside,black,plus(c,axis,-.061),plus(c,[-.016,-.213,-.056]),.036);
  const light = plus(c,[0,.169,0]);
  p.tube(inside,dark,plus(c,axis,-.05),plus(light,axis,-.05),.019);
  p.lathe(inside,black,light,axis,[[-.074,.001],[-.073,.03],[.004,.03],[.005,.023]],16);
  p.lathe(inside,'metal_dark',light,axis,[[.004,.023],[.008,.001]],16);
  p.node('shift',light);
  p.lathe('shift','ping',light,axis,[[.006,.021],[.015,.018],[.018,.001]],16);
}

class Chassis extends Press {
  override box(...args: Parameters<Press['box']>) {
    if (this.lod) args[4] = 0;
    super.box(...args);
  }
  override lathe(...args: Parameters<Press['lathe']>) {
    if (this.lod === 2) args[5] = Math.min(args[5], args[5] >= 16 ? 10 : 6);
    super.lathe(...args);
  }
}

interface Drawing {
  id: 'shedload' | 'earlyriser'; head: V; brake: V; colours: Record<string,unknown>;
  build(p: Press): void; shadow(p: Press): void;
}
export async function draw({id, head, brake, colours, build, shadow}: Drawing) {
  const spec = CAR_SPEC[id], dir = 'assets/car/'+id+'/', tex = dir+'tex/', kit = 'assets/car/flatpack/tex/';
  mkdirSync(tex,{ recursive: true });
  const paired = ([x,y,z]: V): V[] => sides.map(s => [s*x,y,z]);
  const used = new Set<string>();
  for (const lod of [0,1,2]) {
    const p = new Chassis(lod), suffix = lod ? '_lod'+lod : '';
    running(p,spec);
    build(p);
    for (const c of paired(head)) lamp(p,'lamps',c,.083,'lamp_head');
    for (const c of paired(brake)) lamp(p,'lamps',c,.062,'lamp_brake',1);
    await driver(p,suffix,spec.eye,id==='earlyriser');
    let count = 0;
    for (const n of p.nodes.values()) for (const part of n.parts) { used.add(part.material); count += part.index.length/3; }
    console.log(id,lod,count,'triangles',p.nodes.size,'parts',used.size,'materials');
    if (p.nodes.size > 57 || used.size > 40) throw new Error('Too many parts or materials');
    p.write(dir+'car'+suffix+'.glb');
  }
  const proxy = new Press(2);
  shadow(proxy);
  proxy.write(dir+'car_proxy.glb');
  await Bun.write(dir+'car.json',JSON.stringify({ eye: spec.eye, lamps: { head: paired(head), drive: [] }, brake: paired(brake), exhaust: spec.pipes },null,1));
  const stock = await Bun.file(kit+'materials.json').json();
  Object.assign(stock,{ tyre: finish([.019,.018,.022],.76), steel: finish([.28,.312,.356],.33,.7), red: finish([.76,.038,.019],.38,0,.42),
    ping: finish([.048,1,.18],.19), rim: id==='earlyriser' ? finish([.94,.87,.694],.34,.09,.59) : finish([.264,.288,.278],.32,.72), ...colours });
  const table: Record<string,unknown> = { needles: { needle_rpm: stock.needles.needle_rpm } };
  for (const key of used) {
    if (!stock[key]) throw new Error(key);
    table[key] = stock[key];
    if (stock[key].textures) for (const file of Object.values(stock[key].textures) as string[])
      if (file !== 'print.webp' && file !== 'dash_col.webp') copyFileSync(kit+file,tex+file);
  }
  copyFileSync(kit+'digits.png',tex+'digits.png');
  await Bun.write(tex+'number.json','[]');
  await Bun.write(tex+'materials.json', JSON.stringify(table,null,1));
  if (Bun.spawnSync(['python3','art/range/dairy.py',id],{ stderr: 'inherit' }).exitCode) throw new Error('paint');
}
