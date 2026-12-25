import { startGame } from './game/index.ts';
import { startWorkbench } from './game/workbench.ts';

const asked = new URLSearchParams(location.search), stage = asked.get('stage');
if (asked.has('bench')) {
  document.querySelector('#boot-title')?.remove();
  void startWorkbench();
} else {
  startGame();
  // ?stage=island-1 goes straight to a stage, also one of a place that is still being built (only here, not in the finished game)
  if (stage) { const wait = setInterval(() => { if (!window.game?.state.ready) return; clearInterval(wait); void window.game.start(stage); }, 200); }
}
