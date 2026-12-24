import { startGame } from './game/index.ts';
import { startWorkbench } from './game/workbench.ts';

if (new URLSearchParams(location.search).has('bench')) {
  document.querySelector('#boot-title')?.remove();
  void startWorkbench();
} else startGame();
