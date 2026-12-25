// `<head>` and `<body>` inside of boundaries: a document that waits, fails or stops at any point has each
// of them once, from the content or from the fallback, and is sent once both are known.
// @mutant react-server/src/ReactFizzServer.js :: // The preamble isn't ready yet even though the root is so we omit flushing => flushSegment(request, destination, completedRootSegment, null);
import {Browser, type BrowserNode} from './Browser.ts';
import {Await, Deferred, h, React, Render, world} from './Fizz.ts';

type Part = 'head' | 'body' | 'late';
type Data = 'waiting' | 'ready' | 'failed';
const parts: ReadonlyArray<Part> = ['head', 'body', 'late'];
const waits = {head: new Deferred(), body: new Deferred(), late: new Deferred()};
const data: Record<Part, Data> = {head: 'waiting', body: 'waiting', late: 'waiting'};
let isAborted = false;

const boundary = (part: Part, fallback: any, content: any): any =>
  h(React.Suspense, {fallback}, h(Await, {on: waits[part]}, content));
// A `<title>` in a fallback is left out, since the client may still replace it.
const head = (title: string) => h('head', {title}, h('meta', {itemProp: '', content: title}));

const render = Render.start(
  h(
    'html',
    {lang: 'en'},
    boundary('head', head('no head'), head('head')),
    boundary(
      'body',
      h('body', null, 'no body'),
      h(
        'body',
        {title: 'body'},
        'body',
        boundary('late', h('i', null, 'no late'), h('b', null, 'late')),
      ),
    ),
  ),
);
const problems: Array<string> = [];
let elements: Array<BrowserNode> = [];
let seen = '';
const look = () => {
  if (render.output === seen) return;
  seen = render.output;
  const browser = new Browser(seen, {eager: true});
  // The end tags come with the end of the stream, or not at all.
  problems.push(...browser.problems);
  ({elements} = browser.document);
};

export const settle = (part: Part, result: 'ready' | 'failed') => {
  if (data[part] !== 'waiting' || render.ended !== 'open') return;
  // Data that comes after an abort is the same for each part.
  if (isAborted && part !== 'body') return;
  data[part] = result;
  if (result === 'ready') waits[part].resolve();
  else waits[part].reject(new Error(part));
  look();
};
export const run = () => {
  world.runTask();
  look();
};
export const pull = () => {
  if (render.isFlowing || render.ended !== 'open') return;
  render.flow();
  look();
};
export const abort = () => {
  if (isAborted || render.ended !== 'open') return;
  isAborted = true;
  render.abort(new Error('stop'));
  look();
};

export const writesWell = () => problems.length === 0 && render.problems.length === 0;

const all = (tag: string): Array<BrowserNode> =>
  elements.filter(({tagName}) => tagName === tag.toUpperCase());

/** Each part of the document is there once, in its place. */
export const documentIsOne = () =>
  render.output === '' ||
  (render.output.startsWith('<!DOCTYPE html><html lang="en"><head title=') &&
    ['html', 'head', 'body', 'meta'].every(tag => all(tag).length === 1) &&
    all('meta')[0].parentNode!.tagName === 'HEAD' &&
    all('head')[0].nextSibling === all('body')[0]);

/** Nothing is sent while the head or the body may still change. */
export const waitsForThePreamble = () =>
  render.output === '' || isAborted || (data.head !== 'waiting' && data.body !== 'waiting');

/** What was ready in time is shown, and what failed or was stopped has its fallback. */
export const showsTheRightParts = () => {
  if (render.ended !== 'closed') return true;
  const {title} = all('head')[0].attributes;
  const body = all('body')[0];
  const isContent = body.attributes.title === 'body';
  return (
    (title === 'head' ? data.head === 'ready' : data.head === 'failed' || isAborted) &&
    (isContent ? data.body === 'ready' : data.body === 'failed' || isAborted) &&
    (!isContent ||
      (all('b').length === 1 ? data.late === 'ready' : data.late === 'failed' || isAborted))
  );
};

export const callsOnce = () =>
  ['onShellReady', 'onAllReady'].every(name => render.count(name) <= 1) &&
  render.count('onShellError') + render.count('onFatalError') === 0;

export const nothingIsStuck = () =>
  !world.idle || !render.isFlowing || (!isAborted && parts.some(part => data[part] === 'waiting'));
