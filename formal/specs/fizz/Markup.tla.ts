// renderToHTML on a server, where React Server Components render first: the data comes in any order, fails, or
// a signal stops it. "Any error rejects the promise, regardless of where it happened."
// @mutant react-markup/src/ReactMarkupServer.js :: error = stashedErrors.get(id); => stashedErrors.get(id);
import {world} from '../../src/World.ts';
import * as React from '../../.source/markup/packages/react/index.js';
import {experimental_renderToHTML} from '../../.source/markup/packages/react-markup/src/ReactMarkupServer.js';
import {Markup, type Part} from './markup.ts';

const markup = new Markup(React, experimental_renderToHTML);

export const settle = (part: Part, result: 'ready' | 'failed') => {
  markup.settle(part, result);
};
export const abort = () => {
  markup.abort();
};
export const run = () => {
  world.runTask();
};

export const givesTheDocumentOrTheError = () => markup.isWellEnded;

/** With all data there, or after an abort, a call that has no task left has settled. */
export const nothingIsStuck = () =>
  !world.idle || !(markup.hasAll || markup.signal.aborted) || markup.outcomes.length === 1;
