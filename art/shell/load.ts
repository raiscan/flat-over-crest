/** Reads the finished files of a car with a smooth skin with the game's own loader (no graphics card): bun art/shell/load.ts car_r */
import { parseGLB } from '../../src/gfx/glb.ts';
const D = `${import.meta.dir}/../${process.argv[2]}/out/`, M = await Bun.file(D + 'tex/materials.json').json(), LIMIT = { car: 200000, car_lod1: 55000, car_lod2: 14000, car_proxy: 600 } as const; let bad = 0, want = new Set<string>(); const say = (ok: boolean, t: string) => { if (!ok) bad++; console.log(ok ? 'ok   ' : 'WRONG', t); };
for (const f of ['car', 'car_lod1', 'car_lod2', 'car_proxy'] as const) {
  const N = parseGLB(await Bun.file(`${D}${f}.glb`).arrayBuffer()); let tris = 0, far = 0, crooked = 0; const mats = new Set<string>(), have = new Set(N.map(n => n.name.replace(/\.\d{3}$/, '')));
  for (const n of N) for (const p of n.parts) {
    tris += p.index.length / 3; mats.add(p.material); const top = p.position.length / 3; for (const i of p.index) if (i >= top) crooked++;
    for (let i = 0; i < p.position.length; i++) if (!(Math.abs(p.position[i]!) < 4)) far++; for (let i = 0; i < p.normal.length; i += 3) { const l = Math.hypot(p.normal[i]!, p.normal[i + 1]!, p.normal[i + 2]!); if (!(l > .9 && l < 1.1)) crooked++; }
  }
  say(tris <= LIMIT[f] && !far && !crooked, `${f}: ${tris} triangles (at most ${LIMIT[f]}), ${N.length} nodes, ${mats.size} materials, ${far} points out of place, ${crooked} bad indices or normals, ${Math.round(Bun.file(`${D}${f}.glb`).size / 1024)} KiB`);
  const no = [...mats].filter(m => !(m in M)); say(!no.length, `${f}: every material is in materials.json ${no.join(' ')}`); if (f === 'car') want = have; else if (f !== 'car_proxy') { const gone = [...want].filter(n => !have.has(n)); say(!gone.length, `${f}: has all the parts ${gone.join(' ')}`); }
}
console.log(bad ? `RESULT ${bad} wrong` : 'RESULT all well'); process.exit(bad ? 1 : 0);
