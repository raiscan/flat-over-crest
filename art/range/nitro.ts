/** The two blown eights. Measurements in the frame of the car, in metres. */
import { copyFileSync, mkdirSync } from 'node:fs';
import { CAR_SPEC } from '../../src/contracts.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { Press, type V, X, Y, Z, mul, plus, steps } from './press.ts';
import { cos, sin, tau, thread } from './flint.ts';
import { sides, tag, body } from './touring.ts';

type Car = 'longstory' | 'flipflop';
export const finish = (base: V, roughness = .51, metallic = 0, clearcoat = 0) => ({ base, roughness, metallic, clearcoat });
export const bright = 'metal_bright', dark = 'metal_dark', gold = 'metal_brass', red = 'enamel', black = 'trim';
const kit = 'assets/car/flatpack/';
const colours = await Bun.file(kit + 'tex/materials.json').json();
const shared = {
  metal_bright: colours.metal_bright, metal_dark: colours.metal_dark, suit: colours.suit, interior: colours.interior,
  helmet: colours.helmet, visor: colours.visor, harness: colours.harness, trim: colours.trim, dash: { ...colours.dash, textures: { color: 'dial.webp' } }, needles: { needle_rpm: colours.needles.needle_rpm },
  metal_hot: finish([.43,.308,.27],.36,1), disc: colours.disc, ping: finish([.18,1,.11],.23),
  tyre: { ...finish([1,1,1],.69), textures: { color: 'slick.webp' } },
  metal_alloy: finish([.38,.404,.442],.31,1), metal_brass: finish([.91,.53,.16],.29,1), enamel: finish([.74,.026,.018],.32,0,.68),
};
function wheels(p: Press, id: Car) {
  const spec = CAR_SPEC[id], rail = id === 'longstory';
  for (const f of sides) for (const s of sides) {
    const back = f > 0, [r, w] = back ? spec.rear! : [spec.radius, spec.tyre];
    const at: V = [s * (rail && !back ? .42 : spec.track / 2), r, f * spec.wheelbase / 2];
    const name = 'wheel_' + (back ? 'R' : 'F') + tag(s), axis = mul(X,s), n = p.count(back ? 96 : 60,40,20), hub = back ? .209 : .196;
    p.node(name, at);
    // A folded sidewall between two round beads. The crown stays round when the wheel spins.
    const shoulder = back ? [[.82,hub],[.876,hub+.012],[.94,.265],[.995,.306],[1,.356],[.974,r-.048],[.945,r-.018],[.88,r-.005],[.76,r-.001]]
      : [[.69,hub],[.89,hub+.015],[1,(r+hub)/2],[.96,r-.026],[.86,r-.013],[.61,r-.004]];
    const rows = [...shoulder.map(([u,v])=>[-u,v]),[0,r],...shoulder.reverse()];
    const surface = (a: number,i: number): V => {
      const [u,v] = rows[i], fold = back && !p.lod && v < .39 ? .016 * sin((v-hub)*17.4)**2 * (.5+.5*cos(19*a+v*26))**2 : 0;
      return plus(at,[s*u*(w-fold),v*cos(a),v*sin(a)]);
    };
    p.skin(name,'tyre',steps(n,0,tau),rows.map((_,i)=>i),surface,(a,i)=>{
      const [,v] = rows[i], before = rows[Math.max(0,i-1)], after = rows[Math.min(i+1,rows.length-1)];
      const d = after[1]-before[1], spread = w*(after[0]-before[0]);
      const wave = back && !p.lod && v < .39 ? .017*sin(19*a+v*26)*sin((v-hub)*17.4)**2 : 0;
      return [-s*d,spread*cos(a)+wave*sin(a),spread*sin(a)-wave*cos(a)];
    },(_,a,i)=>{
      // Each wall takes half the strip. Read the lettering from outside on both sides of the car.
      const [u,v] = rows[i];
      return [.25-s*a/tau,.5+.48*Math.sign(u)*(r-v)/(r-hub)];
    },1,true);
    const rim = (m: string, profile: number[][]) => p.lathe(name,m,at,axis,profile,n);
    const l = w*.81;
    rim(bright,[[-l,hub-.017],[-l-.004,hub],[-l,hub+.007],[l,hub+.007],[l+.004,hub],[l,hub-.015]]);
    rim(dark,[[l,hub-.015],[-l,hub-.017]]);
    rim(gold,[[l+.004,hub],[l+.005,hub-.013]]);
    const point = (x: number,a: number,r: number) => plus(at,[s*x,r*cos(a),r*sin(a)]);
    const wire = !back && rail, spokes = wire ? p.count(36,24,16) : 6;
    for (let i=0;i<spokes;i++) {
      const a = i*tau/spokes;
      if (wire) p.tube(name,bright,point(i%2 ? -.029 : .029,a+(i%2 ? .58 : -.58),.027),point(0,a,hub-.009),.0029,4);
      else {
        const x = back ? .094 : .014;
        p.box(name,'metal_alloy',point(x,a,.122),[.044,.157,.054],p.lod ? 0 : .011,undefined,[X,[0,cos(a),sin(a)],[0,-sin(a),cos(a)]]);
        p.tube(name,dark,point(x+.021,a,.075),point(x+.021,a,.181),.009,5);
        if (p.lod < 2) p.tube(name,gold,point(x,a,.054),point(x+.058,a,.054),.012,6,true);
      }
    }
    const h = back ? .136 : .043, b = wire ? .035 : .071;
    p.lathe(name,dark,at,axis,[[-w-.025,.025],[-w,b],[h,b],[h,.001]],p.count(18,12,8));
    p.lathe(name,bright,at,axis,[[h,b*.71],[h+.009,b*.71],[h+.016,b*.42],[h+.016,.001]],12);
    if (back && p.lod < 2) {
      rim('metal_alloy',[[l,hub-.033],[l+.006,hub-.024],[l+.006,hub-.013]]);
      for (const a of steps(24,0,tau).slice(1))
        p.tube(name,bright,point(l,a,hub-.018),point(l+.012,a,hub-.018),.006,6,true);
    }
    if (!p.lod) {
      rim(bright,[[l-.006,hub+.007],[l+.007,hub+.004],[l+.006,hub]]);
      p.tube(name,gold,point(h+.015,0,0),point(h+.025,0,0),b*.26,6,true);
      const valve = point(l+.002,.25,hub-.009);
      p.tube(name,black,valve,plus(valve,axis,.022),.005,6,true);
    }
    if (!wire) p.lathe(name,'disc',at,axis,[[-w*.57,.062],[-w*.57,.152],[-w*.4,.15],[-w*.4,.062]],p.count(32,16,10));
    p.tube(body,dark,[0,r,at[2]],point(-w,0,0),back ? .057 : .022);
    if (!back) for (const t of sides) {
      const joint = point(-w-.036,0,0);
      p.tube(body,bright,joint,[s*(rail ? .082 : .333),rail ? .352 : .231,at[2]+.273*t],.016);
      p.tube(body,gold,plus(joint,Y,-.036),plus(joint,Y,.036),.028,8,true);
    }
  }
}

async function seat(p: Press, id: Car, suffix: string) {
  const eye = CAR_SPEC[id].eye, at = (x:number,y:number,z:number) => plus(eye,[x,y,z]);
  for (const n of parseGLB(await Bun.file(kit+'car'+suffix+'.glb').arrayBuffer())) {
    const name = n.name.split('.')[0];
    if (!/^(crew_driver|hands|steering_wheel|needle_rpm)$/.test(name)) continue;
    const clock = name === 'needle_rpm';
    if (clock) for (const part of n.parts) {
      part.material = red; part.uv = null;
      for (let i=0;i<part.position.length;i++) part.position[i] *= 1.52;
    }
    // The hub carries the sleeves. Keep it just low enough to read over the rim.
    p.nodes.set(name, { ...n, name, translation: clock ? at(0,-.258,-.567) : plus(eye,plus(n.translation,[-.36,-1.13,-.12])) });
  }
  p.box(body,black,at(0,-.32,.366),[.5,.76,.105],p.lod ? 0 : .045);
  p.box(body,black,at(0,-.696,.04),[.52,.13,.6],p.lod ? 0 : .043);
  const shade = 'interior', out: V = [0,sin(.384),cos(.384)], dial = p.node('needle_rpm').translation, n = p.count(48,24,12);
  p.lathe(shade,black,dial,out,[[-.12,.001],[-.105,.089],[.012,.089],[.015,.081]],n);
  p.lathe(shade,bright,dial,out,[[.01,.091],[.016,.089],[.016,.08],[0,.078]],n);
  p.lathe(shade,'dash',dial,out,[[.001,.083],[.001,.0001]],n,([x,y,z])=>[
    .5+x/.167,.5-((y-dial[1])*out[2]-(z-dial[2])*out[1])/.167]);
  const lamp = at(.124,-.219,-.55);
  p.tube(shade,black,plus(lamp,out,-.116),lamp,.033,n,true);
  p.lathe(shade,bright,lamp,out,[[0,.033],[.009,.031],[.009,.025],[0,.025]],n);
  p.tube('change','ping',lamp,plus(lamp,out,.01),.025,16,true);
  p.tube(shade,dark,at(0,-.245,-.335),at(0,-.375,-.715),.031);
  for (const s of sides) {
    const foot = at(s*.321,-.725,.37), crown = at(s*.176,.221,.224);
    thread(p,body,red,[foot,at(s*.321,-.15,.36),at(s*.248,.16,.24),crown,at(0,.245,.224)],.026,Z);
    p.tube(body,red,crown,at(s*.315,-.426,-.647),.023);
    p.tube(body,dark,at(s*.314,-.43,-.647),at(0,-.225,-.611),.024);
    p.tube(body,dark,at(s*.32,-.612,.35),at(s*.314,-.43,-.647),.021);
    if (p.lod === 2) continue;
    p.box(body,black,at(s*.212,-.37,.216),[.094,.402,.226],.043);
    p.tube(body,black,at(s*.2657,.085,.269),at(s*.3135,-.118,.3476),.037);
    p.tube(shade,bright,at(s*.186,-.286,-.623),at(s*.186,-.342,-.632),.013);
    p.box(shade,dark,at(s*.192,-.298,-.617),[.18,.076,.044],.014);
    if (!p.lod) p.skin(shade,'dash',1,1,(u,v)=>at(s*.194+.15*(u-.5),-.274+.019*(.5-v),-.593),Z,
      (_,u,v)=>[((s<0?4:408)+99*u)/512,(478+23*v)/512]);
    for (let j=0;j<3;j++) {
      const button = at(s*(.143+j*.051),-.298,-.584);
      p.tube(shade,bright,plus(button,Z,-.028),button,.014,8,true);
      p.tube(shade,j===0 ? red : gold,button,plus(button,out,.013),.009,7,true);
    }
  }
}

function engine(p: Press, id: Car) {
  const rail = id === 'longstory', z = rail ? 2.43 : -1.2, y = rail ? .42 : .31;
  const at = (x:number,h:number,b:number): V => [x,h+y,b+z], n = p.count(20,12,7);
  const box = (m:string,c:V,size:V,r=.012) => p.box(body,m,c,size,p.lod ? 0 : r);
  box(dark,at(0,0,0),[.42,.391,.81],.04);
  box(black,at(0,-.169,0),[.352,.117,.774]);
  box(bright,at(0,.305,0),[.386,.083,.74]);
  box(dark,at(0,.435,0),[.338,.206,.694],.061);
  for (const s of sides) {
    const bank: V[] = [[.8,-s*.6,0],[s*.6,.8,0],Z];
    p.box(body,dark,at(s*.216,.156,0),[.259,.323,.79],.021,undefined,bank);
    p.box(body,bright,at(s*.306,.272,0),[.273,.133,.827],p.lod ? 0 : .032,undefined,bank);
    p.box(body,red,at(s*.35,.33,0),[.22,.063,.81],p.lod ? 0 : .028,undefined,bank);
    for (const t of sides) {
      p.tube(body,bright,at(s*.074,.435,t*.351),at(s*.074,.435,t*.377),.096,n,true);
      p.tube(body,gold,at(s*.074,.435,t*.377),at(s*.074,.435,t*.391),.047,n,true);
    }
    if (p.lod === 2) continue;
    for (let k=-2;k<=2;k++) {
      const x = s*(.365+.027*k), h = .356-.02*k;
      p.tube(body,bright,at(x,h,-.325),at(x,h,.325),.006,5);
      p.tube(body,bright,at(s*.168,.435+.032*k,-.327),at(s*.168,.435+.032*k,.327),.007,5);
    }
    for (let j=0;j<4;j++) {
      const b = -.294+j*.196;
      p.tube(body,gold,at(s*.267,.4,b),at(s*.294,.434,b),.017,6,true);
      thread(p,body,black,[at(s*.283,.423,b),at(s*.257,.484,b),at(s*.219,.49,b+.08),at(s*.195,.358,.38-j*.027)],.011,X);
      if (!p.lod) for (const t of sides) {
        const pos = at(s*(.35+.086*t),.34-.065*t,b);
        p.tube(body,bright,pos,plus(pos,bank[1],.04),.012,6,true);
      }
    }
    thread(p,body,red,[at(s*.175,.521,-.209),at(s*.205,.552,-.27),at(s*.232,.518,-.354),at(s*.238,.226,-.46),at(s*.176,.088,-.453)],.014,X);
    thread(p,body,black,[at(s*.283,.22,.358),at(s*.279,.143,.446),at(s*.192,.08,.484),at(s*.147,-.089,.376)],.026,X);
  }
  // A toothed belt from the crank to the blower. The two pulleys share a front cover.
  for (const h of [0,.435]) {
    const c = at(0,h,-.397);
    p.lathe(body,bright,c,mul(Z,-1),[[0,.097],[.095,.097],[.095,.078],[.08,.067],[.08,.001]],n);
    p.tube(body,gold,plus(c,Z,-.08),plus(c,Z,-.104),.023,6,true);
    if (p.lod < 2) for (const a of steps(8,0,tau).slice(1)) {
      const bolt = plus(c,[.057*cos(a),.057*sin(a),-.081]);
      p.tube(body,dark,bolt,plus(bolt,Z,-.008),.009,6,true);
    }
  }
  for (const s of sides) box(black,at(s*.098,.218,-.436),[.013,.45,.074],.004);
  box(bright,at(0,.566,0),[.362,.08,.49]);
  box(red,at(0,.674,-.044),[.468,.214,.587],.065);
  // Polished ribs on the intake hat, with a maker's plate just clear of the foam on the sandal.
  if (p.lod < 2) {
    for (let i=-2;i<=2;i++) {
      const x = i*.063, reach = .201-i*i*.012;
      p.tube(body,bright,at(x,.781,-.044-reach),at(x,.781,-.044+reach),.009,6,true);
    }
    for (const s of sides) {
      box(bright,at(s*.235,.68,-.044),[.009,.079,.409],.004);
      const sheet = rail ? 1024 : 512;
      p.skin(body,rail?'story':'ticket',1,1,(u,v)=>at(s*.241,.68+.066*(.5-v),-.044+s*.35*(.5-u)),mul(X,s),
        (_,u,v)=>[(8+496*u)/sheet,1-(102-88*v)/sheet]);
      if (!p.lod) for (const t of sides)
        p.tube(body,dark,at(s*.239,.68,-.044+t*.19),at(s*.245,.68,-.044+t*.19),.008,6,true);
    }
  }
  for (const i of [-1,0,1]) {
    const c = at(i*.146,.675,-.339), front = mul(Z,-1);
    p.lathe(body,bright,c,front,[[0,.066],[.024,.072],[.03,.07],[.03,.062],[.008,.059]],n);
    p.tube(body,black,c,plus(c,front,.009),.062,n,true);
    p.tube(body,gold,plus(c,front,.009),plus(c,front,.014),.051,n,true);
    p.tube(body,bright,plus(c,[-.069,0,-.017]),plus(c,[.069,0,-.017]),.006,5);
    if (!p.lod) for (const s of sides)
      p.tube(body,dark,plus(c,[s*.029,0,-.019]),plus(c,[s*.029,0,-.025]),.006,6,true);
  }
  for (const [i,[x,h,b]] of CAR_SPEC[id].pipes.entries()) {
    const s = Math.sign(x), start = at(s*.318,.11,-.27+.18*(i%4)), end: V = [x,h,b];
    const bend: V = [x-s*.122,y-.035,b], next: V = [x,y+.097,b];
    const line: V[] = [start,[s*.41,y+.001,start[2]+(rail ? 0 : .182)],bend,
      [x-s*.055,y-.023,b],[x-s*.013,y+.024,b],next,end];
    thread(p,body,bright,line,.055,Z,p.count(16,10,6));
    p.lathe(body,'metal_hot',end,Y,[[-.136,.0553],[-.028,.0556],[0,.057],[0,.049]],n);
    p.lathe(body,black,end,Y,[[0,.049],[-.104,.049],[-.104,.001]],n);
    if (!p.lod) for (const k of [-.128,-.117,-.023]) p.lathe(body,gold,end,Y,[[k,.056],[k+.004,.057],[k+.006,.056]],16);
  }
}

export async function build(id: Car, materials: object, draw: (p: Press) => void, proxy: (p: Press) => void) {
  const spec = CAR_SPEC[id], dir = 'assets/car/'+id+'/', tex = dir+'tex/', clay = process.argv.includes('--clay');
  mkdirSync(tex, { recursive: true });
  for (const name of ['metal','suit','interior']) for (const file of Object.values(colours[name === 'metal' ? 'metal_bright' : name].textures) as string[])
    copyFileSync(kit+'tex/'+file,tex+file);
  for (const file of ['digits.png','livery_mask.png','livery_decals.webp'])
    copyFileSync('assets/car/soletrader/tex/'+file,tex+file);
  await Bun.write(tex+'number.json','[]');
  if (Bun.spawnSync(['python3','art/range/nitro.py',id],{stderr:'inherit'}).exitCode) throw new Error('print');
  const table = { ...shared, ...materials };
  for (const lod of [0,1,2]) {
    const p = new Press(lod), suffix = lod ? '_lod'+lod : '';
    wheels(p,id); await seat(p,id,suffix); engine(p,id); draw(p);
    // Transfer the kit's wheel boss from its lower-right quarter to the corner of the rev counter.
    for (const part of p.node('steering_wheel').parts) if (part.material === 'dash' && part.uv)
      for (let i=0;i<part.uv.length;i++) part.uv[i] = (part.uv[i]-.75)*.5+4/512;
    const parts = [...p.nodes.values()].flatMap(n => n.parts), used = new Set(parts.map(q => q.material));
    console.log(lod, parts.reduce((a,q) => a+q.index.length/3,0),'triangles',p.nodes.size,'nodes',used.size,'materials');
    if (used.size > 40 || p.nodes.size > 57) throw new Error('too many materials or nodes');
    for (const name of used) if (!(name in table)) throw new Error(name);
    p.write(dir+'car'+suffix+'.glb');
  }
  const hull = new Press(2);
  proxy(hull); hull.write(dir+'car_proxy.glb');
  await Bun.write(dir+'car.json',JSON.stringify({ eye:spec.eye, lamps:{head:[], drive:[]}, exhaust:spec.pipes, brake:[] },null,1));
  await Bun.write(tex+'materials.json',JSON.stringify(clay ? Object.fromEntries(Object.keys(table).map(key=>[key,finish([.36,.36,.36])])) : table,null,1));
}
