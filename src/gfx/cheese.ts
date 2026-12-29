/** The whole row, with crumbs and flies, in one draw. */
import type { Ground, Quat, SceneFrame, StageData, Vec3 } from '../contracts.ts';
import { CHEESES, presentation, RACK } from '../shared/cheese.ts';
import type { Car } from './car.ts';
import { LOWER, offset } from './shed/crew.ts';
import { lerp, smoothstep } from '../shared/mathx.ts';
import { ATTR, type Device, type Mesh, type Tex } from './gl.ts';
import type { Extra } from './place/index.ts';
import type { Site } from './props/index.ts';
import { Sunday } from './sunday.ts';
import type { Renderer } from './renderer.ts';
import { bindShadow, compileSurface, type SurfacePrograms } from './surface.ts';

/** A brass die leaves the same mark on every cut face. */
function imprint(g: Device) {
  const canvas = new OffscreenCanvas(512, 512), c = canvas.getContext('2d')!;
  c.fillStyle = 'black'; c.fillRect(0, 0, 512, 512);
  c.translate(256, 256); c.strokeStyle = c.fillStyle = 'white';
  for (const r of [133, 143, 196]) {
    c.beginPath(); c.arc(0, 0, r, 0, 2 * Math.PI); c.lineWidth = r === 196 ? 7 : 3; c.stroke();
  }
  c.font = 'bold 37px "FOC Cond", sans-serif'; c.textAlign = 'center';
  const legend = 'H A R D   C H E E S E';
  for (let i = 0; i < legend.length; i++) {
    c.save(); c.rotate((i - 10) * .165); c.fillText(legend[i], 0, -151); c.restore();
  }
  for (let i = -6; i <= 6; i++) {
    c.save(); c.rotate(i * .19); c.fillRect(-4, 159, 8, i % 2 ? 9 : 21); c.restore();
  }
  c.lineWidth = 13; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-106, 52); c.lineTo(-52, -36); c.lineTo(-27, -6); c.lineTo(15, -76); c.lineTo(90, 52); c.closePath(); c.stroke();
  c.beginPath(); c.arc(80, -58, 20, 0, 2 * Math.PI); c.fill();
  c.font = 'bold 34px "FOC Cond", sans-serif'; c.fillText('M A Y', 0, 104);
  const map = g.texture({ width: 512, height: 512, format: 'rgba8', filter: 'mip', levels: 0 });
  const face = canvas.transferToImageBitmap(); g.upload(map, face); face.close(); g.mips(map); return map;
}

const SLOTS = RACK + 28;

function mould(g: Device) {
  const v: number[] = [], ix: number[] = [], n = 32;
  // Rounded shoulders. The outer cloth leaves two proud seams where it folds over.
  for (const [x, r, a, b] of [[-1, .0001, -1, 0], [-1, .88, -1, 0], [-.935, .97, -.74, .67], [-.8, 1, 0, 1],
    [-.57, .98, 0, 1], [0, 1, 0, 1], [.57, .98, 0, 1], [.8, 1, 0, 1], [.935, .97, .74, .67], [1, .88, 1, 0], [1, .0001, 1, 0], [1, .0001, 0, -1], [-1, .0001, 0, -1]]) {
    const start = v.length / 6;
    for (let i = 0; i < n; i++) {
      const t = i * Math.PI * 2 / n, y = Math.cos(t), z = Math.sin(t);
      v.push(x, y * r, z * r, a, b * y, b * z);
      const j = start + i, k = start + (i + 1) % n;
      if (start) ix.push(j - n, k - n, j, k - n, k, j);
    }
  }
  return g.mesh({ data: [{ bytes: new Float32Array(v), stride: 24, attributes: [
    { name: 'position', loc: ATTR.position, size: 3, type: 'f32', offset: 0 },
    { name: 'normal', loc: ATTR.normal, size: 3, type: 'f32', offset: 12 },
  ] }], index: new Uint16Array(ix) });
}

export class Cheeses implements Extra {
  private readonly programs: SurfacePrograms;
  private mesh?: Mesh;
  private seal?: Tex;
  private ground!: Ground;
  private count = 0;
  private wheels = new Float32Array(SLOTS * 16);
  private last = new Float32Array(SLOTS * 8);
  private ids = new Int32Array(SLOTS).fill(-1);

  private dress: Sunday;
  private at: Vec3 = [0, 0, 0];
  private q: Quat = [0, 0, 0, 1];
  constructor(private r: Renderer, site?: Site | null, private rider?: Car) {
    this.dress = new Sunday(r, site);
    this.programs = compileSurface(r.g, {
      name: 'cheeses', varyings: ['vec3 vLocal', 'flat int vKind'],
      vertexHead: `layout(location=0) in vec3 aPosition; layout(location=1) in vec3 aNormal;
        uniform vec4 uCheese[${SLOTS * 4}];
        mat2 turn(float t) { float a = cos(t), b = sin(t); return mat2(a,b,-b,a); }
        vec3 orient(vec3 p, vec4 k) { p.yz = turn(k.x) * p.yz; p.xy = turn(k.y) * p.xy; p.xz = turn(-k.z) * p.xz; return p; }
        vec3 place(vec4 centre, vec4 k, vec3 p) { return centre.xyz - uCam.xyz + orient(p * vec3(fract(k.w), centre.ww), k); }`,
      vertex: `int i = gl_InstanceID * 4; vec4 k = uCheese[i + 1];
        vKind = int(k.w); vLocal = aPosition;
        if (vKind == 5 && length(vLocal.yz) < .33) vLocal.yz = normalize(vLocal.yz) * .49;
        if (vKind == 6) {
          // A broken corner, narrower at one end.
          vec2 a = vLocal.yz;
          float edge = max(.01, max(.84*abs(a.x) + .48*abs(a.y), 1.4*abs(a.y) + .47*a.x));
          vLocal.yz = (1. - .28*vLocal.x) * a * length(a)/edge + vec2(.26,-.13)*vLocal.x;
        }
        if (vKind == 7) {
          // Two pale wings on a dark body. Fold them against the body between beats.
          float wing = smoothstep(.16,.56,vLocal.y) * smoothstep(.16,.52,abs(vLocal.z)) * (1. - smoothstep(.05,.81,abs(vLocal.x)));
          float beat = .86 + .52*sin(76.*k.x + k.z);
          vLocal.yz *= .69 - .44*vLocal.x*vLocal.x + wing*vec2(beat, 2.2 - beat*.61);
        }
        vec4 now = uCheese[i], prior = uCheese[i + 2], before = uCheese[i + 3];
        rel = place(now, k, vLocal); prevRel = place(prior, before, vLocal) + uCamDelta.xyz;
        normal = orient(aNormal, k);`,
      surfaceHead: 'uniform sampler2D uSeal;',
      surface: `float waist = abs(vLocal.x), rim = length(vLocal.yz), wax = smoothstep(.76,.83,rim);
        vec3 curd = vec3(.97,.70,.14), rind = vec3(1.,.41,.007), band = vec3(.65,.025,.003);
        float fleck = vnoise3(13. * vLocal);
        if (vKind == 1) { rind = vec3(.89,.014,.013); curd = vec3(1.,.6,.09); band = vec3(.98,.73,.42); }
        if (vKind == 2) { rind = vec3(1.,.92,.66); curd = vec3(.94,.72,.49); band = vec3(.16,.43,.038); }
        if (vKind == 3) {
          rind = vec3(.012,.13,.6); band = vec3(.048,.56,.81);
          float vein = vnoise3(vLocal * 7.6 + .7 * fleck);
          curd = mix(vec3(.024,.16,.29),vec3(.68,.84,.76),smoothstep(.02,.089,abs(vein-.42)));
        }
        if (vKind == 4) { rind = vec3(1.,.18,.006); curd = vec3(.98,.60,.033); band = vec3(.38,.004,.012); }
        vec2 uv = vec2(-vLocal.z * sign(vLocal.x), -vLocal.y) * .5 + .5;
        float stamp = texture(uSeal, uv).r * step(.989, waist);
        float cut = smoothstep(.01,.032, vLocal.y - abs(vLocal.z + .13) * 3.7) * smoothstep(.42,.77,waist) * step(0., vLocal.x);
        vec3 colour = mix(curd * (.91 + .13 * fleck), rind, wax * (1. - cut));
        float wrap = 1. - smoothstep(.083, .092, waist);
        if (vKind == 4) wrap = max(wrap, 1. - smoothstep(.04,.061,abs(waist-.35)));
        colour = mix(colour, band, wrap * wax);
        vec2 cloth = vec2(vLocal.x, atan(vLocal.z, vLocal.y + .001)) * vec2(143.,219.);
        float weave = (sin(cloth.x) * .07 + cos(cloth.y) * .06) * (1. - smoothstep(1.,3.,fwidth(cloth.x)+fwidth(cloth.y)));
        float holes = smoothstep(.66,.8,vnoise3(vLocal * 19.7)) * (1.-wax + wax * cut);
        s.albedo = mix(colour, vec3(.18,.029,.003), stamp * .88) * (1. + weave - holes * .62);
        if (vKind == 6) s.albedo = vec3(1.,.72,.22);
        if (vKind == 7) s.albedo = mix(vec3(.006,.004,.002), vec3(.72,.85,.97), smoothstep(.66,.83,rim));
        s.rough = mix(.71, .27 + weave + .14 * fleck, wax * (1. - cut));`,
    });
  }
  async load(stage: StageData, ground: Ground) { this.ground = ground; this.seal = imprint(this.r.g); this.dress.load(stage); this.mesh = mould(this.r.g); }
  private put(scene: SceneFrame, slot: number, id: number, kind: number, x: number, y: number, z: number, r: number, spin: number, tilt: number, yaw: number, width: number) {
    const start = this.count++ * 16, d = this.wheels;
    d[start] = x; d[start + 1] = y; d[start + 2] = z; d[start + 3] = r;
    d[start + 4] = spin; d[start + 5] = tilt; d[start + 6] = yaw; d[start + 7] = kind + width;
    const cut = this.ids[slot] !== id || scene.camera.cut || !scene.dt || !scene.cheese?.tick;
    for (let j = 0; j < 8; j++) {
      d[start + j + 8] = cut ? d[start + j] : this.last[slot * 8 + j];
      this.last[slot * 8 + j] = d[start + j];
    }
    this.ids[slot] = id;
  }

  update(scene: SceneFrame) {
    const race = scene.cheese, car = scene.car;
    this.count = 0;
    if (!race) return;
    const tick = race.tick;
    for (let i = 0; i < RACK; i++) {
      const w = race.wheels[i]; if (w.number < 0) continue;
      const k = CHEESES[w.kind], squish = w.split < 0 ? 0 : smoothstep(0, 48, tick - w.split);
      // Turn the winning face to the crowd while it is being carried forward.
      const show = w.number === race.winner && w.caught >= 0 ? smoothstep(94, 261, Math.min(tick - race.finish, w.caught + 33)) : 0;
      const spin = show ? w.spin - show * Math.atan2(Math.sin(w.spin), Math.cos(w.spin)) : w.spin;
      const yaw = Math.atan2(w.vx, Math.max(.3, w.vz)) - 1.08 * race.side * show;
      this.put(scene, i, w.number, k.mark, w.x, w.y, w.z, k.radius + .41 * squish, spin, w.lean, yaw, k.width * (1 - .84 * squish));
    }
    const since = Math.max(race.when, race.smell), t = (tick - since) / 120;
    if (since >= 0 && t < .93) {
      for (let i = 0; i < 16; i++) {
        const a = i * 2.399, u = t * (1.9 + i % 4), size = (.039 + .009 * (i % 5)) * (1 - smoothstep(.41, .92, t));
        const x = race.x + Math.sin(a) * u, z = race.z + (.62 + Math.cos(a)) * u;
        const y = race.y + t * (i % 7 - 5.4 * t);
        if (y > this.ground.height(x, z)) this.put(scene, RACK + i, since, 6, x, y, z, size, a + 7 * t, 19 * t, a, size * .65);
      }
    }
    if (!car) return;
    // The middle has come out. The rider wears the bit with the rind on it home.
    if (race.when > 0 && !race.down && car.shed && car.shed[1] > 0 && this.rider?.joint('crew_rider_chest', this.at, this.q)) {
      // Cut the hole along the rider's spine. Follow the bow and the laugh right through the film.
      const on = smoothstep(0, .52, car.shed[1]), a = this.at, q = this.q;
      offset(a, a, q, 0, .531, -.024);
      const dx = 2 * (q[0] * q[1] - q[2] * q[3]), dy = 1 - 2 * (q[0] * q[0] + q[2] * q[2]), dz = 2 * (q[1] * q[2] + q[0] * q[3]);
      this.put(scene, RACK + 16, race.hit, 5, lerp(race.x, a[0], on), lerp(race.y, a[1], on), lerp(race.z, a[2], on),
        .432, 1.7 * car.shed[1], on * Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dz, dx), .106);
    }
    const prize = race.down && race.winner < 0 ? presentation(race) : -1;
    if (prize > 30 &&
        this.rider?.joint(race.side > 0 ? 'crew_rider_sleeve_R' : 'crew_rider_sleeve_L', this.at, this.q)) {
      const move = smoothstep(0, 125, prize), high = smoothstep(84, 147, prize);
      const a = this.at, from = lerp(race.keeper * 2.35, car.pos[0] - race.side * .88, move);
      offset(a, a, this.q, 0, -LOWER, 0);
      this.put(scene, RACK + 16, -2, 0, lerp(from, a[0], high), lerp(1.17, a[1] + .17, high),
        lerp(lerp(12.18, car.pos[2] + .22, move), a[2], high), .265, 1.72 * (1 - high), .13, 1.64, .16);
    }
    if (race.smell >= 0) {
      const t = (tick - race.smell) / 120, fade = 1 - smoothstep(5, 7, t);
      if (fade > 0) for (let i = 0; i < 11; i++) {
        const a = i * 15.1 + t * (6 + i * .33);
        const x = car.pos[0] + Math.sin(a) * .57, y = car.pos[1] + 1.26 + Math.sin(1.77 * a) * .33;
        const z = car.pos[2] + Math.cos(a) * .63 + (race.down ? -.2 : .32);
        this.put(scene, RACK + 17 + i, race.smell, 7, x, y, z, .023 * fade, .37 * t, .36 * Math.sin(a * 20), a, .033 * fade);
      }
    }
  }
  draw(pass: 'g' | 'shadow' | 'probe', index: number) {
    this.dress.draw(pass, index);
    if (!this.count || pass === 'shadow' && index > 1) return;
    const g = this.r.g, p = this.programs[pass].use().v('uCheese', this.wheels);
    if (pass !== 'shadow') p.t('uSeal', this.seal!);
    if (pass === 'probe') bindShadow(g, p, this.r.shadows.target.depth);
    g.cull('back'); g.draw(this.mesh!, this.count);
  }
  unload() { this.dress.unload(); this.r.g.freeTexture(this.seal); this.seal = undefined; this.r.g.freeMesh(this.mesh); this.mesh = undefined; }
}
