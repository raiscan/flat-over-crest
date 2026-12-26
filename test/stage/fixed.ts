import { generateStage, stageById } from '../../src/stage/index.ts';
import { makePlan } from '../../src/stage/plan.ts';
import { checkNotes, checkRoad, checkThings, checkTiles } from './checks.ts';

/** `bun test/stage/fixed.ts glen-1` builds one of the fixed stages without helpers and prints what is wrong with it; its time is that of the processor, so that a busy machine does not count */
const spec = stageById(process.argv[2])!, t = performance.now(), busy = process.cpuUsage(), st = await generateStage(spec), used = process.cpuUsage(busy), ms = Math.min(performance.now() - t, (used.user + used.system) / 1000), bad = [...checkRoad(makePlan(spec)), ...checkTiles(st), ...checkThings(st), ...checkNotes(st)];
/* four to twelve seconds here, and the lap of the island is as long as seven other roads; more on a busy or older computer: only a builder that has become several times slower is wrong */ if (ms > 40000 * Math.max(1, spec.length / 8000)) bad.push(`took ${(ms / 1000).toFixed(1)} s`); console.log(JSON.stringify({ made: 1, ms: Math.round(ms), bad: bad.map(b => `${spec.id}: ${b}`) }));
