// Data that fails, and a signal that aborts, at any point of a prerender and of what goes on from it:
// a request (`resume`) or another prerender (`resumeAndPrerender`) before the request.
// One component of the shell waits, and no boundary has a part that is ready next to one that
// waits: ../../repros/bugs/fizz-resume-error.ts and ../../repros/bugs/fizz-resume-failed-boundary.ts.
// @mutant react-server/src/ReactFizzServer.js :: onFatalError(error); => onFatalError(error); onShellError(error);
import {Render, world} from './Fizz.ts';
import {countInstructions, Page, parts} from './Page.ts';

const page = new Page();
page.settle('sibling', 'ready');
page.render = Render.prerender(page.element);
type Phase = 'prerender' | 'prelude' | 'prerender again' | 'resume';
let phase: Phase = 'prerender';
let isPostponed = true;
let isAborted = false;
let preludes = 0;
/** What each render before this one called, without the errors. */
const problems: Array<string> = [];

const isPrerender = (): boolean => phase === 'prerender' || phase === 'prerender again';
const count = (name: string): number => page.render.count(name);
const isFatal = (): boolean => count('onFatalError') > 0;

export const settle = (part: 'shell' | 'outer' | 'inner', result: 'ready' | 'failed') => {
  // Nobody listens between two renders, and nothing more happens after a broken shell.
  if (phase === 'prelude' || isFatal()) return;
  // Data that comes after the abort of a request is for `StreamAbort`.
  if (phase === 'resume' && isAborted) return;
  // One part fails at most, to keep the number of states down.
  if (result === 'failed' && parts.some(other => page.data[other] === 'failed')) return;
  if (page.settle(part, result)) page.look();
};

/** The tasks run, and the stream is there for a reader once the shell is. */
export const run = () => {
  world.settle();
  if (phase === 'resume' && count('onShellReady') > 0 && !page.render.isFlowing) {
    if (page.render.ended === 'open') page.render.flow();
  }
  page.look();
};

/** The signal of the render that runs. */
export const abort = () => {
  // A render that is all ready has nothing left to stop.
  if (phase === 'prelude' || isAborted || isFatal() || count('onAllReady') > 0) return;
  isAborted = true;
  page.render.abort(new Error('stop'));
  page.look();
};

/** The promise of a prerender gives its prelude once `onAllReady` ran. */
export const take = () => {
  if (!isPrerender() || count('onAllReady') === 0) return;
  isPostponed = page.render.postponed !== null;
  page.render.flow();
  page.look();
  if (page.render.ended !== 'closed') problems.push('a prelude is open');
  phase = 'prelude';
  preludes++;
};

export const goOn = (next: 'resume' | 'prerender again') => {
  if (phase !== 'prelude' || !isPostponed || (next === 'prerender again' && preludes > 1)) return;
  phase = next;
  isAborted = false;
  page.sent += page.render.output;
  page.render = Render.resume(page.element, page.render.postponed, next === 'prerender again');
  page.look();
};

export const writesWell = () =>
  problems.length === 0 && page.problems.length === 0 && page.render.problems.length === 0;

export const instructsOnce = () => countInstructions(page.sent + page.render.output) === 0;

/** "neither onShellReady nor onAllReady will get called" after an error in the shell. */
export const shellIsReadyOrBroken = () =>
  count('onShellReady') + count('onShellError') <= 1 &&
  count('onAllReady') <= count('onShellReady') &&
  count('onFatalError') === count('onShellError');

/** Each error is reported once, before the callback that says that the shell is broken. */
export const reportsErrors = () => {
  const {calls} = page.render;
  return (
    parts.every(part => count(`onError ${part}`) <= (page.data[part] === 'failed' ? 1 : 0)) &&
    (!isFatal() || calls.findIndex(call => call.startsWith('onError ')) === 0)
  );
};

/** With an abort, or with all data settled, each render comes to its end. */
export const alwaysEnds = () => {
  if (!world.idle || phase === 'prelude') return true;
  if (!isAborted && parts.some(part => page.data[part] === 'waiting')) return true;
  if (isFatal()) return true;
  return count('onAllReady') === 1 && (!page.render.isFlowing || page.render.ended === 'closed');
};

/** @refines ./Resume.tla */
export const refinesResume = () => ({
  parent: page.stream.parent,
  data: page.stream.data,
  stage: isPrerender() ? 'prerender' : phase === 'resume' ? 'request' : phase,
  aborted: isAborted,
  broken: isFatal(),
  shown: page.stream.shown,
  ended:
    (phase === 'prelude' && !isPostponed) || (phase === 'resume' && page.render.ended === 'closed'),
});
