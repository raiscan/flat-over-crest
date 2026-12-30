/** Top hats, fancy dress, the trestles and the forwards in their old shirts. One mesh,
 * cut to fit the same crowd skeletons and following the same poses as their clothes. */
import type { StageData, Vec3 } from '../contracts.ts';
import { ATTR, type Device, type Mesh } from './gl.ts';
import type { Site } from './props/index.ts';
import { POSE_PREVIOUS } from './props/pose.ts';
import type { Renderer } from './renderer.ts';
import { bindShadow, compileSurface, type SurfacePrograms } from './surface.ts';

/** On the green, the two teams wear hoops. Up on the hill, waistcoats and a buttonhole.
 * The seed also tells the tailor whose shirt this is. Ordinary spectators have seeds below one. */
export const sundayClothes = `
    vec3 sunday(bool starter) {
      vec3 navy = vec3(.018,.039,.092), red = vec3(.66,.043,.018), cream = vec3(.91,.86,.68);
      bool dark = mod(floor(vSeed),2.) < .5;
      vec3 cloth = dark ? navy : red;
      if (vSeed >= 4.) {
        float band = sin((vLocal.y + .5 * max(abs(vLocal.x) - .22, 0.)) * 31.);
        float blur = max(.025, fwidth(band));
        cloth = mix(cloth, cream, smoothstep(-blur, blur, band));
      } else if (vLocal.z < -.035) {
        // Each side of the hill has a different cut. Measure down from the neck.
        float x = abs(vLocal.x), h = (starter ? 1.552 : dark ? 1.499 : 1.521) - vLocal.y;
        float px = max(.0008, fwidth(x) + .5 * fwidth(h));
        float flap = x - .32 * (vLocal.y - 1.18);
        float lapel = 1. - smoothstep(.023-px,.024+px,flap);
        cloth *= 1. - lapel * (.18 + .41 * smoothstep(.006,.024,flap));
        vec3 shirt = cream * (.59 + .31 * smoothstep(0.,.023,-flap));

        // Pointed collar, with a shadow under the turned edge and the small knot.
        float neck = h + .16*x;
        float wing = max(max(.022 + .49*h - x, x - .089 + .57*h), -neck);
        shirt *= .62 + .38 * smoothstep(-.003,.010,wing);
        shirt = mix(shirt,cream,1. - smoothstep(-px,px,wing));
        shirt *= .56 + .44 * smoothstep(0.,.006+px,abs(neck));
        float knot = max(x - .028 + .35*h, abs(h-.019) - .019);
        float tie = min(knot,max(x - .012 - .041*h,max(.033-h,h-.285)));
        shirt *= .67 + .33 * smoothstep(0.,.008+px,tie);
        vec3 silk = (dark ? red : navy) * (.75 + .62 * smoothstep(.0,.019,-tie));
        silk *= .57 + .43 * smoothstep(0.,.006+px,abs(h-.038));
        shirt = mix(shirt,silk,1. - smoothstep(-px,px,tie));
        cloth = mix(cloth,shirt,1. - smoothstep(-px,px,flap));
        float flower = length(vLocal.xy - vec2(-.119,1.39));
        if (flower < .030) cloth = flower < .013 ? vec3(.93,.38,.01) : cream;
      }
      return cloth;
    }`;

function sewing(g: Device, site: Site, top: number, high: number) {
  const v: number[] = [], ix: number[] = [];
  let id = -1, joint = 0, scale = 1;
  function panel(a: Vec3, b: Vec3, c: Vec3, d: Vec3, colour: number) {
    const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], u = c[0] - a[0], w = c[1] - a[1], t = c[2] - a[2];
    const nx = y * t - z * w, ny = z * u - x * t, nz = x * w - y * u;
    const inv = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1), i = v.length / 12;
    for (const p of [a, b, c, d]) v.push(...p, nx * inv, ny * inv, nz * inv, (colour >> 16) / 255, (colour >> 8 & 255) / 255, (colour & 255) / 255, id, joint, scale);
    ix.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, colour: number) => {
    const corner = (i: number): Vec3 => [x + (i & 1 ? w : -w), y + (i & 2 ? h : -h), z + (i & 4 ? d : -d)];
    for (const [a, b, c, e] of [[4, 5, 7, 6], [1, 0, 2, 3], [2, 6, 7, 3], [0, 1, 5, 4], [5, 1, 3, 7], [0, 4, 6, 2]]) panel(corner(a), corner(b), corner(c), corner(e), colour);
  };
  const ring = (x: number, y: number, z: number, a: number, b: number, h: number, colour: number, flat = 1, cap = false) => {
    const point = (i: number, up: number): Vec3 => {
      const t = i * Math.PI / 7, r = up ? b : a;
      return [x + r * Math.sin(t), y + up * h, z + flat * r * Math.cos(t)];
    };
    for (let i = 0; i < 14; i++) {
      panel(point(i, 0), point(i + 1, 0), point(i + 1, 1), point(i, 1), colour);
      if (cap) panel(point(i, 1), point(i + 1, 1), [x, y + h, z], [x, y + h, z], colour);
    }
  };
  const scarlet = 0xb90804, milk = 0xffedcb, navy = 0x041228, gold = 0xffa00a, oak = 0x70380c;
  for (const side of [-1, 1]) {
    const x = side * 17.7, y = high, z = -top - 1.95;
    for (const i of [-1, 1]) for (const j of [-1, 1]) box(x + i * 1.22, y + .45, z + j * .33, .064, .45, .059, oak);
    box(x, y + .88, z, 1.56, .065, .51, milk);
    box(x, y + .74, z + .51, 1.57, .18, .01, milk);
    for (let i = -8; i <= 8; i += 2) box(x + i * .18, y + .74, z + .52, .09, .18, .009, scarlet);
    for (let i = -2; i <= 2; i++) {
      const r = i & 1 ? .24 : .295, h = i & 1 ? .38 : .24;
      ring(x + i * .58, y + .945, z, r, r * .97, h, i & 1 ? scarlet : gold, 1, true);
      ring(x + i * .58, y + 1.04, z, r + .005, r + .005, .04, milk);
    }
  }
  for (let i = 0; i < site.people.length; i++) {
    const p = site.people[i], job = p.duty;
    if (!job) continue;
    id = i; scale = p.scale; joint = 0;
    if (job.role !== 'roller' && job.role !== 'heaver') continue;
    const hat = job.side < 0, brim = p.style === 2 ? 1.704 : 1.745;
    joint = 1;
    if (job.station % 2 && !hat) {
      // A whole slice for a hat, with three holes and a red rind.
      box(0, brim + .077, -.04, .244, .095, .194, gold);
      box(0, brim + .077, .144, .248, .097, .027, scarlet);
      for (const x of [-.145, .008, .17]) {
        ring(x, brim + .173, -.04 + x * .55, .039, .031, .003, oak, 1, true);
        box(x, brim + .094 - x * .24, -.235, .028, .033, .002, oak);
      }
    } else {
      const colour = hat ? 0x060509 : 0xcf8b30, h = hat ? .242 : .109;
      ring(0, brim, -.055, .213, .213, .015, colour, 1, true);
      ring(0, brim, -.055, .123, hat ? .142 : .111, h, colour, 1.1, true);
      ring(0, brim + .021, -.055, .128, .131, .042, hat ? scarlet : navy, 1.1);
    }
  }
  return g.mesh({ data: [{ bytes: new Float32Array(v), stride: 48, attributes: [
    { name: 'position', loc: ATTR.position, size: 3, type: 'f32', offset: 0 },
    { name: 'normal', loc: ATTR.normal, size: 3, type: 'f32', offset: 12 },
    { name: 'color', loc: ATTR.color, size: 3, type: 'f32', offset: 24 },
    { name: 'extra', loc: ATTR.extra, size: 3, type: 'f32', offset: 36 },
  ] }], index: new Uint16Array(ix) });
}

export class Sunday {
  private readonly programs: SurfacePrograms;
  private kit?: Mesh;
  constructor(private r: Renderer, private site?: Site | null) {
    this.programs = compileSurface(r.g, {
      name: 'sunday best', twoSided: true, varyings: ['vec3 vColour'],
      vertexHead: `layout(location=0) in vec3 aPosition; layout(location=1) in vec3 aNormal;
        layout(location=4) in vec3 aColour; layout(location=5) in vec3 aJoint;
        uniform sampler2D uPoses;
        vec3 face(vec3 v, float t) {
          float c = cos(t), s = sin(t);
          return vec3(v.x*c + v.z*s, v.y, v.z*c - v.x*s);
        }
        vec3 dressed(int offset, out vec3 n) {
          int row = int(aJoint.x);
          if (row < 0) { n = aNormal; return aPosition - uCam.xyz; }
          int j = offset + 1 + 2 * int(aJoint.y);
          vec4 at = texelFetch(uPoses,ivec2(offset,row),0);
          vec4 q = texelFetch(uPoses,ivec2(j,row),0);
          vec3 t = texelFetch(uPoses,ivec2(j+1,row),0).xyz;
          n = face(qrot(q,aNormal),at.w);
          return at.xyz - uCam.xyz + face((qrot(q,aPosition)+t)*aJoint.z,at.w);
        }`,
      vertex: `vec3 n; rel = dressed(0,normal); prevRel = dressed(${POSE_PREVIOUS},n) + uCamDelta.xyz;
        vColour = aColour;`,
      surface: 's.albedo = vColour; s.rough = .73;',
    });
  }
  load(stage: StageData) {
    if (this.site) this.kit = sewing(this.r.g, this.site, stage.road.length, stage.road.y[stage.road.length - stage.road.s0]);
  }
  draw(pass: 'g' | 'shadow' | 'probe', index: number) {
    if (!this.kit || !this.site?.joints || pass === 'shadow' && index > 1) return;
    const g = this.r.g, p = this.programs[pass].use().t('uPoses', this.site.joints);
    if (pass === 'probe') bindShadow(g, p, this.r.shadows.target.depth);
    g.cull('none'); g.draw(this.kit);
  }
  unload() { this.r.g.freeMesh(this.kit); this.kit = undefined; }
}
