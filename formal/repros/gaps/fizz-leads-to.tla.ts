// A stream whose data is there ends when tasks run and the reader pulls, and both are `@fair`. tla-ts
// reports that `allIsReady` was violated, with a counterexample such as
// settle("inner"), pull(), run(), settle("outer"), "Stuttering". A task waits there, so the fair `run` may
// not be left out: in Node, calling `run` then ends the stream. The same program with one part to
// settle passes, and so do small programs of the same shape. Not reduced further than this.
import {Render, world} from '../../specs/fizz/Fizz.ts';
import {Page} from '../../specs/fizz/Page.ts';

const page = new Page();
page.render = Render.start(page.element);
page.settle('shell', 'ready');
page.settle('sibling', 'ready');

export const settle = (part: 'outer' | 'inner') => {
  page.settle(part, 'ready');
};
/** @fair */
export const run = () => {
  world.runTask();
};
/** @fair */
export const pull = () => {
  if (page.render.isFlowing || page.render.ended !== 'open') return;
  page.render.flow(1000);
};

const isEnded = () => page.render.ended === 'closed';
/** @leadsTo isEnded */
export const allIsReady = () => page.data.outer === 'ready' && page.data.inner === 'ready';
