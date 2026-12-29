/** A line of upright measuring poles. All the signs on a hill share one sheet and one draw. */
import type { Ground, StageData } from '../contracts.ts';
import { hillById, type Hill } from '../shared/climb.ts';
import { ATTR, type Mesh, type Tex } from './gl.ts';
import type { Extra } from './place/index.ts';
import type { Renderer } from './renderer.ts';
import { bindShadow, compileSurface, type SurfacePrograms } from './surface.ts';

export class HillPosts implements Extra {
  private readonly programs: SurfacePrograms;
  private boards?: Mesh;
  private words?: Tex;
  private hill!: Hill;
  private ground!: Ground;
  private feet = false;
  constructor(private r: Renderer, private imperial: () => boolean) {
    this.programs = compileSurface(r.g, {
      name: 'hill posts', twoSided: true, varyings: ['vec2 vUV', 'float vHeight'],
      vertexHead: 'layout(location=0) in vec4 aPosition; layout(location=1) in vec3 aNormal; layout(location=3) in vec2 aUV;',
      vertex: `rel = aPosition.xyz - uCam.xyz; prevRel = rel + uCamDelta.xyz;
        normal = aNormal; vUV = aUV; vHeight = aPosition.w;`,
      surfaceHead: 'uniform sampler2D uBoards;',
      surface: `if (dot(vRel, vRel) < 16.) discard;
        vec3 ink = texture(uBoards, vUV).rgb;
        vec3 pole = mod(vHeight, 0.5) < .24 ? vec3(.93, .16, .02) : vec3(.88);
        s.albedo = vUV.x < 0.0 ? pole : ink; s.rough = .67;`,
    });
  }

  async load(stage: StageData, ground: Ground) {
    this.hill = hillById(stage.spec.id)!; this.ground = ground;
    this.make();
  }
  update() { if (this.feet !== this.imperial()) this.make(); }

  private make() {
    this.unload();
    const { hill, ground, r: { g } } = this, feet = this.feet = this.imperial(), spacing = feet ? 30 * .3048 : 10;
    const page = new OffscreenCanvas(256, 2048), c = page.getContext('2d')!;
    const v: number[] = [], index: number[] = [];
    // Work up each line until the ground meets this mark. The flat line across a map would get every rib wrong.
    const post = (x: number, y: number, row: number) => {
      let lo = 25, hi = hill.length + 1;
      for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (ground.height(x, -m) < y) lo = m; else hi = m; }
      const z = -(lo + hi) / 2;
      if (Math.abs(ground.height(x, z) - y) > .08) return;
      const quad = () => { const i = v.length / 9; index.push(i, i + 1, i + 2, i, i + 2, i + 3); };
      for (let k = 0; k < 6; k++) {
        const a = Math.PI * k / 3, b = a + Math.PI / 3;
        quad();
        for (const [t, h] of [[a, -.15], [b, -.15], [b, 2.52], [a, 2.52]]) {
          const sx = Math.sin(t), sz = Math.cos(t);
          v.push(x + sx * .045, y + h, z + sz * .045, h, sx, 0, sz, -1, 0);
        }
      }
      const yaw = -.31 * Math.sign(x), sx = Math.sin(yaw), sz = Math.cos(yaw);
      quad();
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const out = .17 + .12 * b;
        v.push(x + a * .72 * sz + out * sx, y + 2.05 + b * .43, z - a * .72 * sx + out * sz, 0, sx, -.28, sz, .5 + a * .49, (row + .5 - b * .48) / 16);
      }
    };
    for (let i = 1; i * spacing < hill.rise - 1; i++) {
      const row = i - 1, y = 128 * row, side = i % 2 ? -1 : 1;
      c.fillStyle = '#15171a'; c.fillRect(0, y, 256, 128);
      c.fillStyle = '#ffbf00'; c.fillRect(0, y, 18, 128);
      c.fillStyle = '#fff8df'; c.font = '600 120px "FOC Cond", sans-serif'; c.textAlign = 'right'; c.fillText(String(i * (feet ? 30 : 10)), 174, y + 106, 137);
      c.font = '600 64px "FOC Cond", sans-serif'; c.textAlign = 'left'; c.fillText(feet ? 'ft' : 'm', 183, y + 105);
      post(side * 5.2, i * spacing, row);
      if (hill.width > 27) for (const edge of [-1, 1]) post(edge * 29 + side * 4, i * spacing, row);
    }
    const image = page.transferToImageBitmap();
    this.words = g.texture({ width: image.width, height: image.height, format: 'srgb8a', filter: 'mip', levels: 0 });
    g.upload(this.words, image); image.close(); g.mips(this.words);
    this.boards = g.mesh({ data: [{ bytes: new Float32Array(v), stride: 36, attributes: [
      { name: 'position', loc: ATTR.position, size: 4, type: 'f32', offset: 0 },
      { name: 'normal', loc: ATTR.normal, size: 3, type: 'f32', offset: 16 },
      { name: 'uv', loc: ATTR.uv, size: 2, type: 'f32', offset: 28 },
    ] }], index: new Uint16Array(index) });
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
