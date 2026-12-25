// The data of the shell, a boundary, a boundary inside of it and one beside it settles in any
// order, while tasks run and the reader pulls. Every write is one that the destination may refuse.
// @mutant react-server/src/ReactFizzServer.js :: const completedBoundaries = request.completedBoundaries; => const completedBoundaries = request.completedBoundaries.slice();
import {Render, world} from './Fizz.ts';
import {countInstructions, Page, type Part, parts} from './Page.ts';
import {Browser, show} from './Browser.ts';

const page = new Page();
page.render = Render.start(page.element);

export const settle = (part: Part) => {
  if (page.settle(part, 'ready')) page.look();
};

export const run = () => {
  world.runTask();
  page.look();
};

export const pull = (room: 1 | 1000) => {
  if (page.render.isFlowing || page.render.ended !== 'open') return;
  page.render.flow(room);
  page.look();
};

export const callsBackOnce = () => page.isCalledRight;

export const writesWell = () => page.problems.length === 0 && page.render.problems.length === 0;

export const completesOnce = () => countInstructions(page.render.output) === 0;

const whole =
  '<p title="shell">shell<p title="outer">outer<p title="inner">inner</p></p>' +
  '<p title="sibling">sibling</p></p>';

/** Whatever the order was, the document is the one of a render in which nothing suspended. */
export const endsAsIfNothingSuspended = () =>
  page.render.ended === 'open' || show(new Browser(page.render.output).document) === whole;

/** With all data there, a stream that has no task left and that is being read has ended. */
export const nothingIsStuck = () =>
  !(world.idle && page.render.isFlowing) || parts.some(part => page.data[part] === 'waiting');

/** @refines ./Stream.tla */
export const refinesStream = () => page.stream;
