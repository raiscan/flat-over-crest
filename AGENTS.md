# For coding agents

Flat Over Crest is a realistic rally game in the browser: TypeScript, bun, its own WebGL2 renderer, no runtime dependencies.
Start with `README.md`, `src/contracts.ts`, `docs/CONVENTIONS.md` (house rules, axes, units), `docs/ARCHITECTURE.md`, and the
`NOTES.txt` of the folder you are in. For a new car: `docs/CARS.md`.

- `bun run dev` serves the live source at http://127.0.0.1:5199. `bun run check` must be clean.
- `bun run test test/ui test/game` is quick. `bun run test` alone runs everything: minutes, and up to 5 GB of memory, because `test/stage` and `test/sim` build whole stages.
  `bun test` is only for a single file: several of them in one process get in each other's way, and every stage stays in memory.
- After changing a shader: `bun tools/shaders.ts`. After changing physics or stages: `bun tools/medals.ts --check`.
- **Look at what you made.** `tools/tour.ts`, `tools/screens.ts` and `tools/toggle.ts` photograph the real game without a window. Compare before and after.
- Never leave out-of-place names behind: no real makers, badges, sponsors or drivers. Outside material only if CC0, noted in the folder's `SOURCES.md`.
- No `Math.random` and no clock in `src/sim` and `src/stage`. No allocation per frame. No new dependencies.
- Saved games live in `localStorage` under `foc.v1.*`: whatever you change, medals, times and settings people already have must survive.
- Words on screen are short and plain. Somebody who is just learning to read plays this.
- Keep it lean: change what is there rather than adding beside it. Models, sounds and pictures count towards the download.
