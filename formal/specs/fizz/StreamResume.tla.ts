// A prerender that stops at any point, and a request that goes on from what it postponed.
// Nothing aborts the second render: https://github.com/react/react/issues/37907.
// @mutant react-server/src/ReactFizzServer.js :: segment.status = POSTPONED; => segment.status = COMPLETED;
import {Browser, show} from './Browser.ts';
import {Render, world} from './Fizz.ts';
import {countInstructions, Page, type Part, parts} from './Page.ts';

const page = new Page();
page.render = Render.prerender(page.element);
let phase: 'prerender' | 'prelude' | 'resume' = 'prerender';
let isPostponed = false;

export const settle = (part: Part) => {
  // Between the two renders nobody listens, so the order of data and resume doesn't matter.
  if (phase !== 'prelude' && page.settle(part, 'ready')) page.look();
};

/** Aborts the prerender, or takes what a whole one gives, and sends the prelude. */
export const stop = () => {
  if (phase !== 'prerender') return;
  if (page.render.count('onAllReady') === 0) page.render.abort(new Error('stop'));
  world.settle();
  const {postponed} = page.render;
  isPostponed = postponed !== null;
  page.render.flow();
  page.look();
  phase = 'prelude';
};

export const resume = () => {
  if (phase !== 'prelude' || !isPostponed) return;
  phase = 'resume';
  page.sent = page.render.output;
  page.render = Render.resume(page.element, page.render.postponed);
  page.look();
};

export const run = () => {
  world.runTask();
  page.look();
};

export const pull = () => {
  if (phase !== 'resume' || page.render.isFlowing || page.render.ended !== 'open') return;
  page.render.flow();
  page.look();
};

export const writesWell = () => page.problems.length === 0 && page.render.problems.length === 0;

export const completesOnce = () => countInstructions(page.sent + page.render.output) === 0;

/** Something is postponed exactly if something was left to do. */
export const postponesWhatIsLeft = () =>
  phase !== 'prelude' || isPostponed || parts.every(part => page.data[part] === 'ready');

const whole =
  '<p title="shell">shell<p title="outer">outer<p title="inner">inner</p></p>' +
  '<p title="sibling">sibling</p></p>';
const isDone = (): boolean =>
  phase === 'prerender' ? false : phase === 'prelude' ? !isPostponed : page.render.ended !== 'open';

/** The prelude and what the request adds are the document of a render that never stopped. */
export const endsAsOneRender = () =>
  !isDone() || show(new Browser(page.sent + page.render.output).document) === whole;

export const nothingIsStuck = () =>
  phase !== 'resume' ||
  !world.idle ||
  !page.render.isFlowing ||
  parts.some(part => page.data[part] === 'waiting');

/** @refines ./Stream.tla */
export const refinesStream = () => ({
  ...page.stream,
  calls: {
    shell: page.shown.shell === 'content' || (phase === 'resume' && page.stream.calls.shell),
    all: isDone() || (phase === 'resume' && page.stream.calls.all),
  },
  ended: isDone(),
});
