// renderToHTML on a client: the data comes in any order, fails, or
// a signal stops it. "Any error rejects the promise, regardless of where it happened."
// @mutant react-markup/src/ReactMarkupClient.js :: resolve(buffer); => resolve('');
import {world} from '../../src/World.ts';
import * as React from '../../.source/markup-client/packages/react/index.js';
import {experimental_renderToHTML} from '../../.source/markup-client/packages/react-markup/src/ReactMarkupClient.js';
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
