/** Reads the finished files with the game's own loader (no graphics card): bun art/car_l/tools/load.ts */
import { parseGLB } from '../../../src/gfx/glb.ts';
const D = `${import.meta.dir}/../out/`, T = await Bun.file(D + 'tris.json').json(), M = await Bun.file(D + 'tex/materials.json').json(); let bad = 0; const say = (ok: boolean, t: string) => { if (!ok) bad++; console.log(ok ? 'ok   ' : 'WRONG', t); };
for (const [f, k] of [['car', 'lod0'], ['car_lod1', 'lod1'], ['car_lod2', 'lod2'], ['car_proxy', 'proxy']] as const) {
  const N = parseGLB(await Bun.file(`${D}${f}.glb`).arrayBuffer()); for (const n of N) n.name = n.name.replace(/\.\d{3}$/, ''); /* as carmodel.ts does */ let tris = 0, far = 0, crooked = 0, noUv = 0; const mats = new Set<string>();
  for (const n of N) for (const p of n.parts) {
    tris += p.index.length / 3; mats.add(p.material); if (!p.uv) noUv++; const top = p.position.length / 3; for (const i of p.index) if (i >= top) crooked++;
    for (let i = 0; i < p.position.length; i++) if (!(Math.abs(p.position[i]!) < 4)) far++; for (let i = 0; i < p.normal.length; i += 3) { const l = Math.hypot(p.normal[i]!, p.normal[i + 1]!, p.normal[i + 2]!); if (!(l > .9 && l < 1.1)) crooked++; }
  }
  say(!far && !crooked, `${f}: ${N.length} nodes, ${tris} triangles, ${mats.size} materials, ${far} points out of place, ${crooked} bad indices or normals`); { const said = T[k === 'proxy' ? k : k + '_total']; say(Math.abs(tris - said) <= 20, `${f}: as many triangles as tris.json says (${said}; up to 20 flat ones may be dropped)`); }
  say([...mats].every(m => m in M), `${f}: every material is in materials.json`); if (noUv) console.log(`      ${noUv} parts without uv`);
  if (k !== 'proxy') { const have = new Set(N.map(n => n.name)), want = ['horse', ...Array.from({ length: 8 }, (_, i) => `rope_${i}`), 'fan', 'lid_L', 'lid_R', 'steering_wheel', 'hands', 'crew_driver', 'crew_codriver', 'wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR', 'bonnet', 'bumper_F', 'wing', 'mirror_R', 'needle_rpm', 'needle_speed']; say(want.every(w => have.has(w)), `${f}: all parts that move or come loose are there ${want.filter(w => !have.has(w)).join(' ')}`); }
  else say(!N.some(n => /horse|rope/.test(n.name)), 'the proxy has neither horse nor rope');
}
console.log(bad ? `RESULT ${bad} wrong` : 'RESULT all well'); process.exit(bad ? 1 : 0);
