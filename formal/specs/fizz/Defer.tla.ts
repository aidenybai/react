// `<Suspense defer>` in experimental builds: the content comes after the shell even if it is ready, so a
// reader sees the fallback first. Data comes in any order, the shell may wait or stop, and the boundary has
// another one in it. In the end the document is the one of plain boundaries.
// @mutant react-server/src/ReactFizzServer.js :: if (trackedPostpones !== null || defer) { => if (trackedPostpones !== null) {
// @mutant react-server/src/ReactFizzServer.js :: boundary.defer) && => false) &&
import * as ReactModule from '../../.source/fizz-experimental/packages/react/src/ReactClient.js';
import * as ServerModule from '../../.source/fizz-experimental/packages/react-server/src/ReactFizzServer.js';
import * as ConfigModule from '../../.source/fizz-experimental/packages/react-dom-bindings/src/server/ReactFizzConfigDOM.js';
import {world} from '../../src/World.ts';
import {Browser, show} from './Browser.ts';
import {createFizz, Deferred} from './createFizz.ts';

const {React, h, Await, Render} = createFizz(ReactModule, ServerModule, ConfigModule);
type Part = 'shell' | 'fallback' | 'outer' | 'inner';
type Which = 'both' | 'outer' | 'inner';
const parts: ReadonlyArray<Part> = ['shell', 'fallback', 'outer', 'inner'];
const waits = {
  shell: new Deferred(),
  fallback: new Deferred(),
  outer: new Deferred(),
  inner: new Deferred(),
};
let deferred: ReadonlyArray<Part> = [];
let render: InstanceType<typeof Render> | undefined;
let isAborted = false;
let isAllReady = false;
/** The order in which the parts rendered. */
const rendered: Array<Part> = [];
const problems: Array<string> = [];
/** The output that `text` is about. */
let seen = '';
/** What each write leaves in the document. */
let text = '';
/** What the first write showed. */
let first = '';

const Part = ({name, children}: {name: Part; children?: any}): any => {
  React.use(waits[name] as any);
  rendered.push(name);
  return h('p', null, name, children);
};

/** The data comes later, or all of it is there from the start. */
export const start = (which: Which, ready: 'none' | 'all') => {
  if (render !== undefined) return;
  isAllReady = ready === 'all';
  deferred = which === 'both' ? ['outer', 'inner'] : [which];
  if (isAllReady) for (const part of parts) waits[part].resolve();
  // Only with `outer` do both the shell and the fallback wait, to keep the number of states down.
  if (which === 'both') waits.shell.resolve();
  if (which === 'inner') waits.fallback.resolve();
  const inner = h(
    React.Suspense,
    {defer: deferred.includes('inner'), fallback: h('i', null, 'inner')},
    h(Part, {name: 'inner'}),
  );
  const outer = h(
    React.Suspense,
    {defer: deferred.includes('outer'), fallback: h('i', null, h(Part, {name: 'fallback'}))},
    h(Part, {name: 'outer'}, inner),
  );
  render = Render.start(h('main', null, outer, h(Await, {on: waits.shell}, 'shell')));
};

const look = () => {
  if (render!.output === seen) return;
  seen = render!.output;
  const browser = new Browser(render!.output, {eager: true});
  problems.push(...browser.problems);
  text = show(browser.document).replace(/<div hidden[^]*?<\/div>/g, '');
  const [shell] = render!.output.split('</main>');
  first ||= show(new Browser(`${shell}</main>`).document);
};

export const settle = (part: Part) => {
  if (render === undefined || waits[part].isSettled || isAborted) return;
  waits[part].resolve();
  look();
};
export const run = () => {
  world.settle();
  if (render !== undefined) look();
};
export const pull = () => {
  if (render === undefined || render.isFlowing || render.ended !== 'open') return;
  render.flow();
  look();
};
export const abort = () => {
  if (render === undefined || isAborted || render.count('onShellReady') === 0) return;
  if (render.ended !== 'open') return;
  isAborted = true;
  render.abort(new Error('stop'));
  look();
};

export const writesWell = () => problems.length === 0 && (render?.problems.length ?? 0) === 0;

/** Nothing of a deferred boundary is in the shell. */
export const shellHasTheFallback = () =>
  first === '' || !deferred.includes('outer') || first.includes('<i><p>fallback</p></i>');

/** The fallback renders before the content, also if nothing waits. */
export const contentComesLater = () =>
  !isAllReady ||
  !deferred.includes('outer') ||
  !rendered.includes('outer') ||
  rendered[0] === 'fallback';

/** What is around a deferred boundary is there before it. */
export const innerComesLater = () =>
  !deferred.includes('inner') ||
  !rendered.includes('inner') ||
  rendered.indexOf('outer') < rendered.indexOf('inner');

/** The shell doesn't wait for what is deferred, but for the fallback that it has in its place. */
export const shellWaitsForTheFallback = () =>
  (render?.count('onShellReady') ?? 0) === 0 ||
  (waits.shell.isSettled && (!deferred.includes('outer') || waits.fallback.isSettled));

export const nothingIsStuck = () =>
  render === undefined ||
  !world.idle ||
  !render.isFlowing ||
  parts.some(part => !waits[part].isSettled) ||
  render.ended === 'closed';

export const endsWithAll = () =>
  render?.ended !== 'closed' || isAborted || text === '<main><p>outer<p>inner</p></p>shell</main>';
