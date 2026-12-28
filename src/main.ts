import type { CarId } from './contracts.ts';
import { startGame } from './game/index.ts';
import { startWorkbench } from './game/workbench.ts';

const asked = new URLSearchParams(location.search), stage = asked.get('stage');
if (asked.has('bench')) {
  document.querySelector('#boot-title')?.remove();
  void startWorkbench();
} else {
  startGame();
  // ?car=daft lends a car that nobody has yet, and saves nothing until the page is loaded again without it.
  // ?stage=island-1 goes straight to a stage, also one of a place that is still being built; &rival=Dusty puts somebody on the road (only here, not in the finished game)
  const car = asked.get('car');
  if (stage || car) { const wait = setInterval(() => { if (!window.game?.state.ready) return; clearInterval(wait); if (car) window.game.lend(car as CarId); if (stage) void window.game.start(stage, asked.get('rival') ?? undefined); }, 200); }
}
