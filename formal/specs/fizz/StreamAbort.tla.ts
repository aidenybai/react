// The data of a boundary fails or an abort comes at any point after the shell.
// The fallback of a boundary waits for nothing here: repros/bugs/fizz-abort-suspended-fallback.ts.
// The destination takes every write: repros/bugs/fizz-error-after-queued-segment.ts.
// The shell is ready first, since what Fizz does without one isn't in Stream.tla.
// @mutant react-server/src/ReactFizzServer.js :: const clientRenderedBoundaries = request.clientRenderedBoundaries; => const clientRenderedBoundaries = [];
import {Render, world} from './Fizz.ts';
import {countInstructions, Page, type Part, parts} from './Page.ts';

const page = new Page();
page.render = Render.start(page.element);

export const settle = (part: Part, result: 'ready' | 'failed') => {
  // The shell comes first, and it doesn't fail.
  const isShell = page.data.shell === 'waiting';
  if (isShell !== (part === 'shell') || (isShell && result === 'failed')) return;
  // One failure at most, to keep the number of states down.
  if (result === 'failed' && parts.some(other => page.data[other] === 'failed')) return;
  // `Failures` has more of them, and a sibling is like an outer one with nothing in it.
  if (result === 'failed' && part === 'sibling') return;
  // Data that comes too late does the same for each of them.
  if (page.isAborted && part !== 'outer') return;
  if (page.settle(part, result)) page.look();
};

export const abort = () => {
  if (page.isAborted || !page.render.count('onShellReady')) return;
  // `Failures` has an abort after a failure.
  if (parts.some(part => page.data[part] === 'failed')) return;
  page.isAborted = true;
  page.render.abort(new Error('stop'));
  page.look();
};

export const run = () => {
  world.runTask();
  page.look();
};

export const pull = () => {
  if (page.render.isFlowing || page.render.ended !== 'open') return;
  page.render.flow();
  page.look();
};

export const callsBackOnce = () => page.isCalledRight;

export const writesWell = () => page.problems.length === 0 && page.render.problems.length === 0;

export const completesOnce = () => countInstructions(page.render.output) === 0;

/** `onError` gets each failure of the data that rendered, and the abort once for each boundary. */
export const reportsEachError = () =>
  parts.every(part => page.render.count(`onError ${part}`) <= 1) &&
  page.render.count('onError stop') <= 3 &&
  (page.isAborted || page.render.count('onError stop') === 0);

/** With all data there, or after an abort, a stream that is idle and being read has ended. */
export const nothingIsStuck = () =>
  !(world.idle && page.render.isFlowing) ||
  (!page.isAborted && parts.some(part => page.data[part] === 'waiting'));

/** @refines ./Stream.tla */
export const refinesStream = () => page.stream;
