// More than one failure in a tree of boundaries, an `<Activity>` and a SuspenseList: each failure is
// left to the client by the boundary around it, and everything else shows.
// No order of the list is `together`: ../../repros/bugs/fizz-list-together-error.ts.
// Each boundary has one component that waits: ../../repros/bugs/fizz-error-after-queued-segment.ts.
// @mutant react-server/src/ReactFizzServer.js :: // We reuse the same queue for errors. => if (request.clientRenderedBoundaries.length > 0) return;
import {REACT_SUSPENSE_LIST_TYPE} from '../../.source/fizz-text/packages/shared/ReactSymbols.js';
import {Browser, type BrowserNode, show} from './Browser.ts';
import {Await, Deferred, h, React, Render, world} from './Fizz.ts';

type Part = 'outer' | 'first' | 'second';
const parts: ReadonlyArray<Part> = ['outer', 'first', 'second'];
const waits = {
  outer: new Deferred(),
  first: new Deferred(),
  second: new Deferred(),
};
const results: Partial<Record<Part, 'ready' | 'failed'>> = {};
let isAborted = false;

const boundary = (part: Part, ...children: Array<any>) =>
  h(
    React.Suspense,
    {key: part, fallback: h('i', null, part)},
    h(Await, {on: waits[part]}, h('p', null, part, ...children)),
  );
const render = Render.start(
  h(
    'main',
    null,
    h(
      React.Activity,
      null,
      boundary(
        'outer',
        h(
          React.Activity,
          null,
          h(REACT_SUSPENSE_LIST_TYPE, {revealOrder: 'forwards', tail: 'visible'}, [
            boundary('first'),
            boundary('second'),
          ]),
        ),
      ),
    ),
    h(React.Activity, {mode: 'hidden'}, h('p', null, 'hidden')),
  ),
);
render.flow();

let text = '';
let comments = '';
const problems: Array<string> = [];
const walk = (node: BrowserNode): string =>
  node.childNodes.map(child => (child.nodeType === 8 ? `${child.data} ` : walk(child))).join('');
const look = () => {
  const browser = new Browser(render.output, {eager: true});
  problems.push(...browser.problems);
  // What is ready early may come in a hidden element first.
  text = show(browser.document).replace(/<div hidden[^]*?<\/div>/g, '');
  comments = walk(browser.document);
};

export const settle = (part: Part, result: 'ready' | 'failed') => {
  if (results[part] !== undefined || render.ended !== 'open') return;
  // Data that comes after an abort is the same for each part.
  if (isAborted && part !== 'outer') return;
  results[part] = result;
  if (result === 'ready') waits[part].resolve();
  else waits[part].reject(new Error(part));
  look();
};
export const run = () => {
  world.settle();
  look();
};
export const abort = () => {
  if (isAborted || render.ended !== 'open') return;
  isAborted = true;
  render.abort(new Error('stop'));
  look();
};

export const writesWell = () => problems.length === 0 && render.problems.length === 0;

/** The start and the end of each `<Activity>` are in the document, but not a hidden one. */
export const activitiesAreClosed = () => {
  let depth = 0;
  for (const comment of comments.split(' ')) {
    if (comment === '&') depth++;
    if (comment === '/&') depth--;
    if (depth < 0) return false;
  }
  return depth === 0 && !text.includes('hidden');
};

export const rowsAreInOrder = () =>
  !text.includes('<p>second</p>') ||
  text.includes('<p>first</p>') ||
  results.first === 'failed' ||
  isAborted;

/** The callbacks: a failure in a boundary never reaches the shell. */
export const callsRight = () =>
  render.count('onShellReady') === 1 &&
  render.count('onAllReady') <= 1 &&
  render.count('onShellError') + render.count('onFatalError') === 0 &&
  parts.every(part => render.count(`onError ${part}`) <= (results[part] === 'failed' ? 1 : 0));

/** The rows are only reached once the boundary around them has its data. */
const isKnown = (part: Part): boolean => results[part] !== undefined || results.outer === 'failed';

export const alwaysEnds = () =>
  !world.idle || !(isAborted || parts.every(isKnown)) || render.ended === 'closed';

export const showsWhatIsReady = () =>
  render.ended !== 'closed' ||
  // No boundary is still marked as one that waits for the server.
  (!comments.includes('$?') &&
    parts.every(part => {
      const isShown = text.includes(`<p>${part}`);
      if (part !== 'outer' && !text.includes('<p>outer')) return !isShown;
      if (isShown === text.includes(`<i>${part}</i>`)) return false;
      return isShown ? results[part] === 'ready' : results[part] === 'failed' || isAborted;
    }));
