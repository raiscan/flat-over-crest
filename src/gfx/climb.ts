/** A line of upright measuring poles. All the signs on a hill share one sheet and one draw. */
import type { Ground, SceneFrame, StageData } from '../contracts.ts';
import { hillById, hillTarget, room, shelf, type Hill } from '../shared/climb.ts';
import { DUNE_GATES, GAP, PLANKS, SILL, SLAB_GATES, spine, STEP_BOARDS } from '../shared/ascent.ts';
import { Rng } from '../shared/rng.ts';
import { FOES } from '../shared/foes.ts';
import { ATTR, type Mesh, type Tex } from './gl.ts';
import type { Extra } from './place/index.ts';
import type { Renderer } from './renderer.ts';
import { bindShadow, compileSurface, type SurfacePrograms } from './surface.ts';

/** Follow the ground up to the mark. A line across the map would get every rib wrong.
 * The ledge is too narrow for a flag in the rider's tracks. Let it fly out over the drop. */
export function hillPost(hill: Hill, ground: Ground, x: number, y: number, flag: boolean, at?: number) {
  const rock = hill.hill === 'rock', hand = rock ? (flag ? 1 : -1) : Math.sign(x);
  if (rock) at = undefined;
  const nearEdge = (s: number) => rock ? shelf(s) + (flag ? room(s) - .14 : -room(s)) : x;
  let lo = at ?? 25, hi = at ?? (rock ? hill.length : hill.length + 1);
  for (let i = 0; i < 16; i++) {
    const m = (lo + hi) / 2;
    if (ground.height(nearEdge(m), -m) < y) lo = m; else hi = m;
  }
  const z = -(lo + hi) / 2; x = nearEdge(-z);
  if (at !== undefined) y = ground.height(x, z);
  if (Math.abs(ground.height(x, z) - y) > .08) return;
  return { x, y, z, hand };
}

/** Rows of boards pegged across the slope. From below, the paint shows where the front wheel is going to come up. Hard Cheese has no
 * step in the ground to tip them towards the rider, so it gets two more rows and stripes that run straight up. */
export function planks(hill: Hill, ground: Ground, v: number[], ix: number[]) {
  const rng = new Rng(hill.seed, 77), at = PLANKS[hill.hill], wide = .29, bit = .6, flat = hill.hill === 'cheese';
  const rock = hill.hill === 'rock', middle = rock ? shelf(at) : 0, half = rock ? room(at) + .1 : hill.width - .4;
  const side = (x: number, s: number) => {
    const dx = ground.height(x + .2, -s) - ground.height(x - .2, -s), ds = ground.height(x, -s - .2) - ground.height(x, -s + .2), l = Math.hypot(dx, ds, .4);
    return [-dx / l, .4 / l, ds / l];
  };
  for (let row = 0, rows = flat ? 6 : 4; row < rows; row++) {
    const s0 = at + .56 - (rows - row) * wide;
    let x = middle - half - rng.range(0, 1.8);
    while (x < middle + half) {
      const bits = 3 + Math.floor(rng.next() * 3), board = Math.floor(rng.next() * 90), low = rng.range(.035, .06), high = rng.range(.035, .06), slip = rng.range(-.025, .025);
      for (let i = 0; i < bits; i++) {
        const a = Math.max(middle - half, x + i * bit + (i ? 0 : .012)), b = Math.min(middle + half, x + (i + 1) * bit - (i === bits - 1 ? .012 : 0));
        if (b - a < .05) continue;
        // The lowest row also shows its edge.
        for (const lip of row ? [false] : [true, false]) {
          const base = v.length / 12;
          ix.push(base, base + 1, base + 2, base, base + 2, base + 3);
          for (const [px, top] of [[a, 0], [b, 0], [b, 1], [a, 1]]) {
            const up = row + (lip ? .02 : .02 + top * .96), s = s0 + slip + (lip ? 0 : top * (wide - .02)), lift = lip ? (top ? low : -.12) : top ? high : low, n = lip ? [0, .3, .95] : side(px, s);
            v.push(px, ground.height(px, -s) + lift, -s, board + .5, n[0], n[1], n[2], -3 - up, flat ? px - .3 * up : px, 0, -1e4, 0);
          }
        }
      }
      x += bits * bit;
    }
  }
}

export class HillPosts implements Extra {
  private readonly programs: SurfacePrograms;
  private boards?: Mesh;
  private words?: Tex;
  private hill!: Hill;
  private ground!: Ground;
  private feet = false;
  private down = false;
  private best: SceneFrame['hillMark'];
  constructor(private r: Renderer, private imperial: () => boolean) {
    this.programs = compileSurface(r.g, {
      name: 'hill posts', twoSided: true, varyings: ['vec2 vUV', 'float vHeight', 'flat float vSight'],
      vertexHead: 'layout(location=0) in vec4 aPosition; layout(location=1) in vec3 aNormal; layout(location=3) in vec2 aUV; layout(location=5) in vec3 aPost;',
      vertex: `rel = aPosition.xyz - uCam.xyz; prevRel = rel + uCamDelta.xyz;
        normal = aNormal; vUV = aUV; vHeight = aPosition.w;
        // A flag can fill the picture six metres from a long lens. Fade it and its pole together.
        vSight = smoothstep(1.98, 2.48, distance(aPost, uCam.xyz) * length(uRay2.xyz));
        if (aPosition.w < -.5) {
          float reach = -aPosition.w - 1., phase = aPosition.z + 7.5 * reach - 6.8 * uTime.x;
          float wave = .15 * reach * sin(phase);
          rel.z += wave; prevRel.z += .15 * reach * sin(phase + 6.8 * uTime.y);
          normal.x -= .45 * reach * cos(phase);
        }
#ifndef PASS_SHADOW
        // Coarser ground further off would swallow the planks. Bring them a hair nearer along the same line of sight.
        if (aUV.x < -2.) { rel *= .992; prevRel *= .992; }
#endif
        `,
      surfaceHead: 'uniform sampler2D uBoards;',
      surface: `if (vSight <= ign(gl_FragCoord.xy)) discard;
        vec3 ink = texture(uBoards, vec2(s.front ? vUV.x : 1.0 - vUV.x, vUV.y)).rgb;
        vec3 pole = mod(vHeight, 0.5) < .24 ? vec3(.93, .16, .02) : vec3(.88);
        s.albedo = vUV.x < 0.0 ? pole : ink; s.rough = .67;
        if (vUV.x < -2.) {
          float up = -3. - vUV.x, row = floor(up), along = vUV.y, board = floor(vHeight);
          float grain = fbm2(vec2(along * 1.6 + 13. * board, up * 8.)), fine = vnoise(vec2(along * 5., up * 47. + 9. * board));
          vec3 wood = mix(vec3(.17, .11, .062), vec3(.42, .31, .2), saturate(1.3 * grain - .16)) * (.8 + .34 * fine);
          vec3 coat = fract(along * .8 + up * .24) < .5 ? vec3(.92, .57, .012) : vec3(.026, .027, .03);
          float worn = smoothstep(.56, .7, .74 * grain + .3 * fine + .07 * hash21(vec2(board, row)));
          s.albedo = row < .5 && up > .03 ? wood : mix(coat, wood, worn);
          s.rough = mix(.62, .86, worn);
        }`,
    });
  }

  async load(stage: StageData, ground: Ground) {
    this.hill = hillById(stage.spec.id)!; this.ground = ground;
    this.make();
  }
  update(scene: SceneFrame) {
    const down = !!scene.cheese?.down;
    if (this.feet !== this.imperial() || this.best !== scene.hillMark || this.down !== down) {
      this.best = scene.hillMark; this.down = down; this.make();
    }
  }

  private make() {
    this.unload();
    const { hill, ground, r: { g } } = this, feet = this.feet = this.imperial(), spacing = feet ? 30 * .3048 : 10;
    const page = new OffscreenCanvas(256, 2048), c = page.getContext('2d')!;
    const v: number[] = [], index: number[] = [];
    const rock = hill.hill === 'rock', sand = hill.hill === 'sand';
    let above = 0;
    const post = (line: number, height: number, row: number, flag = false, at?: number, fly = 1) => {
      const mark = rock && at !== undefined && row < 11 ? { x: line, y: ground.height(line, -at), z: -at, hand: fly } :
        hillPost(hill, ground, line, height, flag, at);
      if (!mark) return;
      const { x, y, z, hand } = mark;
      // If the two flags are at the same height, fly ours above the rival's.
      if (rock && flag && at === undefined && this.best && Math.abs(y - this.best.height) < 1.2) above = 1.2 + Math.max(0, y - this.best.height);
      const warn = !flag && at !== undefined, pennant = flag && row < 11;
      const striped = pennant && hill.hill === 'grass', big = striped || (pennant && rock);
      const extra = striped ? .7 : big ? .52 : at === undefined || warn ? 0 : above;
      const centre = flag ? x + fly : x;
      const quad = () => { const i = v.length / 12; index.push(i, i + 1, i + 2, i, i + 2, i + 3); };
      for (let k = 0; k < 6; k++) {
        const a = Math.PI * k / 3, b = a + Math.PI / 3, top = flag ? (big ? 2.69 : 2.52) + extra : 1.66;
        quad();
        for (const [t, h] of [[a, -.15], [b, -.15], [b, top], [a, top]]) {
          const sx = Math.sin(t), sz = Math.cos(t);
          v.push(x + sx * .045, y + h, z + sz * .045, h, sx, 0, sz, -1, 0, centre, y + 1.5, z);
        }
      }
      const yaw = -.31 * hand, sx = Math.sin(yaw), sz = Math.cos(yaw);
      if (flag) {
        for (let part = 0; part < 12; part++) {
          quad();
          for (const [k, b] of [[0, -1], [1, -1], [1, 1], [0, 1]]) {
            const u = (part + (fly < 0 ? 1 - k : k)) / 12, reach = .04 + (big ? 2.03 : pennant ? 1.53 : rock ? 1.6 : 2.3) * u;
            const height = (big ? .66 : .47) * (pennant ? 1 - u : 1);
            v.push(x + fly * reach * sz, y + 2.03 + extra + b * height - u * .09, z - fly * reach * sx, -1 - u, sx, 0, sz, .01 + u * (striped ? .33 : .98), (row + .5 - b * .48) / 16, centre, y + 1.5, z);
          }
        }
        return;
      }
      quad();
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const out = .12 * (1 + b), side = a * (warn ? 1.1 : rock ? .61 : .72);
        v.push(x + side * sz + out * sx, y + 2.05 + b * .43, z - side * sx + out * sz, 0, sx, -.28, sz, .5 + a * .49, (row + .5 - b * .48) / 16, centre, y + 1.5, z);
      }
    };
    for (let i = 1; i * spacing < hill.rise - 1; i++) {
      const row = i - 1, y = 128 * row, side = i % 2 ? -1 : 1;
      c.fillStyle = '#15171a'; c.fillRect(0, y, 256, 128);
      c.fillStyle = '#ffbf00'; c.fillRect(0, y, 18, 128);
      c.fillStyle = '#fff8df'; c.font = '600 120px "FOC Cond", sans-serif'; c.textAlign = 'right'; c.fillText(String(i * (feet ? 30 : 10)), 174, y + 106, 137);
      c.font = '600 64px "FOC Cond", sans-serif'; c.textAlign = 'left'; c.fillText(feet ? 'ft' : 'm', 183, y + 105);
      post(side * (hill.hill === 'cheese' ? 15 : sand ? 9.3 : 9), i * spacing, row);
      if (hill.hill === 'grass') post(-side * 15, i * spacing, row);
      if (hill.width > 27) for (const edge of [-1, 1]) post(edge * 29 + side * 4, i * spacing, row);
    }
    const flag = (name: string, colour: string, row: number, x: number, height: number, at?: number) => {
      const y = row * 128;
      c.fillStyle = colour; c.fillRect(0, y, 256, 128);
      c.fillStyle = '#fff7dd'; c.fillRect(0, y + 5, 256, 5); c.fillRect(0, y + 118, 256, 5);
      c.textAlign = 'center'; c.font = '600 61px "FOC Cond", sans-serif';
      c.fillText(name, 128, y + 65, 226);
      c.font = '600 46px "FOC Cond", sans-serif';
      c.fillText(at === undefined || height === hill.rise ? hillTarget(height, feet) : Math.floor(height / (feet ? .3048 : 1)) + (feet ? ' ft' : ' m'), 128, y + 109, 196);
      post(hill.hill === 'cheese' && at === undefined ? Math.sign(x) * 13.8 : x, height, row, true, at);
    };
    const across = Math.min(1, hill.width / 28);
    flag(FOES[0].name, '#895326', 11, hill.hill === 'grass' ? -11 : -3.2, hill.bronze);
    flag(FOES[2].name, '#9d2346', 12, 8 * across, (hill.bronze + hill.silver) / 2);
    flag(FOES[3].name, '#345c81', 13, -10 * across, hill.silver);
    flag(FOES[6].name, '#005e50', 14, sand ? -6.6 : 3, Math.floor(hill.rise * .84));
    if (this.best) flag('Your best', '#bf4214', 15, this.best.x, this.best.height, this.best.s);
    if (!this.down) {
      const y = (hill.hill === 'grass' ? 7 : 8) * 128;
      c.fillStyle = '#ffb000'; c.fillRect(0, y, 256, 128);
      c.fillStyle = '#17181b'; c.font = '600 78px "FOC Cond", sans-serif'; c.textAlign = 'center'; c.fillText('EASE OFF', 128, y + 92, 236);
      for (let i = 0; i < 256; i += 32) for (const dy of [0, 116]) c.fillRect(i, y + dy, 16, 12);
    }
    if (hill.hill === 'cheese' && !this.down) {
      for (const x of [-12.8, -4.8, 4.8, 12.8]) post(x, 0, 8, false, SILL - 1.4);
    }
    if (sand || rock) {
      const y = 8 * 128;
      c.fillStyle = '#007bbf'; c.fillRect(0, y + 128, 256, 128);
      c.fillStyle = '#fffbea'; c.fillRect(38, y + 128, 32, 128);
    }
    if (rock) {
      SLAB_GATES.forEach((s, i) => {
        for (const side of [-1, 1]) post(shelf(s) + side * (room(s) - .12), 0, i === 1 ? 8 : 9, i !== 1, s, side);
      });
    }
    if (sand) {
      DUNE_GATES.forEach(([s, width], i) => {
        for (const lane of [-1, 0, 1]) for (const side of [-1, 1]) post(spine(s, lane) + side * width, 0, i === 1 ? 8 : 9, i !== 1, s);
      });
    }
    if (hill.hill === 'grass') {
      this.tea(c, v, index);
      // Fly the same strip of red and cream as the awning on the tea van.
      const [s, x, w] = STEP_BOARDS;
      for (const side of [-1, 1]) {
        post(x + side * w, 0, 7, false, s);
        for (const [at, centre, width] of GAP) post(centre + side * width, 0, 10, true, at, side);
      }
    }
    if (!this.down) planks(hill, this.ground, v, index);
    const image = page.transferToImageBitmap();
    this.words = g.texture({ width: image.width, height: image.height, format: 'srgb8a', filter: 'mip', levels: 0 });
    g.upload(this.words, image); image.close(); g.mips(this.words);
    this.boards = g.mesh({ data: [{ bytes: new Float32Array(v), stride: 48, attributes: [
      { name: 'position', loc: ATTR.position, size: 4, type: 'f32', offset: 0 },
      { name: 'normal', loc: ATTR.normal, size: 3, type: 'f32', offset: 16 },
      { name: 'uv', loc: ATTR.uv, size: 2, type: 'f32', offset: 28 },
      { name: 'post', loc: ATTR.extra, size: 3, type: 'f32', offset: 36 },
    ] }], index: new Uint16Array(index) });
  }
  /** The side of the service van opens into a little tea bar. Three strips spare on the sheet of flags. */
  private tea(c: OffscreenCanvasRenderingContext2D, v: number[], ix: number[]) {
    const stripe = (row: number, col: string) => { c.fillStyle = col; c.fillRect(0, row * 128, 256, 128); };
    stripe(8, '#064942'); c.fillStyle = '#ffdfa5'; c.fillRect(0, 1028, 256, 8); c.fillRect(0, 1140, 256, 8);
    c.font = '600 112px "FOC Cond", sans-serif'; c.textAlign = 'center'; c.fillText('TEA', 128, 1125);
    stripe(9, '#383535'); c.fillStyle = '#f4c28c'; c.fillRect(8, 1160, 240, 9);
    c.fillStyle = '#856045'; c.fillRect(30, 1214, 196, 6);
    for (let i = 0; i < 10; i++) {
      c.fillStyle = ['#ebca86', '#eae2ce', '#ab4034', '#dcf3f1'][i % 4];
      c.fillRect(35 + i * 19, 1191 + 4 * (i % 3), 14, 23 - 4 * (i % 3));
    }
    stripe(10, '#f2deb1'); c.fillStyle = '#ad2b26'; for (let j = 0; j < 15; j += 2) c.fillRect(17 * j, 1280, 17, 128);
    const cs = Math.cos(-.81), sn = Math.sin(-.81);
    const panel = (row: number, w: number, x0: number, x1: number, y0: number, y1: number) => {
      const base = v.length / 12;
      ix.push(base, base + 1, base + 2, base, base + 2, base + 3);
      for (const [u, h] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const z = .7 + w * (.5 - u), x = h ? x1 : x0;
        v.push(-12.9 + cs * x + sn * z, h ? y1 : y0, -16 - sn * x + cs * z, 1, cs, 0, -sn, .01 + .98 * u, (row + .99 - h * .98) / 16, -12.9, 1.6, -16);
      }
    };
    panel(8, 2.38, .61, .61, 1.96, 2.67);
    panel(9, 2.3, .964, .964, 1.02, 1.9);
    panel(10, 2.55, 1.78, .8, 1.85, 1.96);
    panel(10, 2.55, 1.78, 1.78, 1.71, 1.85);
    panel(10, 2.4, 1.35, .89, 1.02, 1.025);
  }
  draw(pass: 'g' | 'shadow' | 'probe') {
    const g = this.r.g, p = this.programs[pass].use();
    if (pass !== 'shadow') p.t('uBoards', this.words!);
    if (pass === 'probe') bindShadow(g, p, this.r.shadows.target.depth);
    g.cull('none'); g.draw(this.boards!);
  }
  unload() {
    const g = this.r.g; g.freeTexture(this.words); this.words = undefined; g.freeMesh(this.boards); this.boards = undefined;
  }
}
