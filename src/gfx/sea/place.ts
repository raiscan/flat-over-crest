import type { LookId, SceneFrame, StageData } from '../../contracts.ts';
import { smoothstep } from '../../shared/mathx.ts';
import { coastOf } from '../../stage/coast.ts';
import { LANTERN } from '../../stage/coastprops.ts';
import type { IdList } from '../ids.ts';
import type { Extra } from '../place/index.ts';
import type { Drawable, Renderer } from '../renderer.ts';
import type { Veil } from '../veil.ts';
import { Afloat, afloatProgram } from './afloat.ts';
import { Beacon, beaconProgram, type BeaconLook } from './beacon.ts';
import { Sea, seaPrograms, type SeaLook } from './index.ts';
import { Spray, sprayProgram, type SprayLook } from './spray.ts';

export interface ShoreLook { sea: SeaLook; spray: SprayLook; beacon: BeaconLook }

/** Everything about a coast that moves and is not an animal: the sea, what it throws up, and the lamp that warns of the rocks. */
export class Seaside implements Extra {
  private sea: Sea | null = null; private spray: Spray | null = null; private beacon: Beacon | null = null; private afloat: Afloat | null = null;
  /** the surf: loud on the edge above the breakers, gone a field's width inland and high over the water */ loud = 0;
  readonly veils: Veil[] = [{ order: 12, draw: c => this.beacon?.draw(c) }, { order: 22, draw: c => this.spray?.draw(c) }];
  constructor(private r: Renderer, private looks: Partial<Record<LookId, ShoreLook>>) { seaPrograms(r.g); sprayProgram(r.g); beaconProgram(r.g); afloatProgram(r); }
  async load(stage: StageData) {
    this.unload(); const coast = coastOf(stage.spec), look = this.looks[stage.spec.look]!, r = this.r, light = stage.props.find(p => p.type === 'lighthouse');
    r.wind[0] = coast.windX; r.wind[1] = coast.windZ; this.sea = new Sea(r, stage, coast, look.sea); this.spray = new Spray(r, stage, this.sea, look.spray);
    this.afloat = new Afloat(r, this.sea); this.sea.wakes = this.afloat.wakes; await this.afloat.load(stage);
    if (light && look.beacon.power > 0) this.beacon = new Beacon(r.g, [light.x, light.y + LANTERN, light.z], look.beacon);
  }
  collect(kind: 'main' | 'shadow' | 'probe', index: number, view: Parameters<NonNullable<Drawable['collect']>>[2], ids: IdList) { this.sea?.collect(kind, index, view, ids); }
  draw(pass: 'g' | 'shadow' | 'probe', index: number, ids: IdList) { this.sea?.draw(pass, index, ids); if (pass === 'g') this.afloat?.draw(); }
  update(scene: SceneFrame) {
    if (!this.sea) return; this.afloat?.update(scene, this.r.time); const { coast, look } = this.sea, [x, y, z] = scene.camera.pos, away = Math.hypot(Math.max(0, coast.rough(x, z) - 6), (y - coast.level) * 0.8);
    this.loud = Math.min(1, 0.55 + 0.25 * look.swell) * smoothstep(170, 14, away);
  }
  unload() { this.loud = 0; this.sea?.dispose(); this.spray?.dispose(); this.afloat?.dispose(); this.sea = this.spray = this.beacon = this.afloat = null; }
}
