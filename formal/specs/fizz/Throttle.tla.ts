// The throttle of experimental builds: a fallback stays for a time that a boundary or the page sets, and
// the content of each boundary shows after that, or once it is there. The functions are the ones of the
// two entries with a throttle, or the strings that ship for them. `outer` needs a stylesheet.
// "Each boundary measures the delay from when its own fallback appears":
// https://github.com/react/react/pull/38692.
// @mutant react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInstructionSetShared.js :: nested[j]['_reactFallbackTime'] = time; => nested[j]['_reactFallbackTime'] = 0;
// @mutant react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInstructionSetInlineCodeStrings.js :: (d=a[1],a=a[0]) => (a=a[0])
import './browserGlobals.ts';
import '../../.source/fizz-experimental/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInlineClientRenderBoundary.js';
import '../../.source/fizz-experimental/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInlineCompleteBoundary.js';
import '../../.source/fizz-experimental/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInlineCompleteBoundaryWithThrottle.js';
import '../../.source/fizz-experimental/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInlineCompleteThrottledBoundaryWithStyles.js';
import * as ReactModule from '../../.source/fizz-experimental/packages/react/src/ReactClient.js';
import * as ServerModule from '../../.source/fizz-experimental/packages/react-server/src/ReactFizzServer.js';
import * as ConfigModule from '../../.source/fizz-experimental/packages/react-dom-bindings/src/server/ReactFizzConfigDOM.js';
import {world} from '../../src/World.ts';
import {Browser} from './Browser.ts';
import {Clock} from './Clock.ts';
import {createFizz, Deferred} from './createFizz.ts';
import {see, type Shown} from './Page.ts';
import {clear, execute} from './scripts.ts';

const {React, h, Await, Render} = createFizz(ReactModule, ServerModule, ConfigModule);
type Name = 'outer' | 'inner' | 'sibling';
type Setting = 'default' | 'page' | 'own';
const names: ReadonlyArray<Name> = ['outer', 'inner', 'sibling'];
/** The functions of the entries. */
const {$RC, $RM, $RR, $RV, $RX} = globalThis as any;

/** What a boundary and the page set, and when the document starts. After 2.3 seconds nothing is capped. */
const settings: Record<
  Setting,
  {own: Partial<Record<Name, number>>; page?: number; start: number; times: Record<Name, number>}
> = {
  default: {own: {}, start: 3000, times: {outer: 300, inner: 300, sibling: 300}},
  page: {own: {}, page: 500, start: 2000, times: {outer: 500, inner: 500, sibling: 500}},
  own: {
    own: {outer: 100, inner: 500},
    start: 3000,
    times: {outer: 100, inner: 500, sibling: 300},
  },
};
const CAP = 2300;
/** The time between two moments at which something happens: around each of the settings. */
const TIMES = [100, 300, 300];
/** Reveals that are this close come together. */
const BATCH = 10;

let setting: Setting = 'default';
let browser: Browser | undefined;
let render: InstanceType<typeof Render>;
let clock: Clock;
let written = 0;
let steps = 0;
let isLoaded = false;
const waits = {outer: new Deferred(), inner: new Deferred(), sibling: new Deferred()};
/** When the content of each boundary was there with its stylesheet, and when a fallback and it showed. */
const arrived: Partial<Record<Name, number>> = {};
const waitedSince: Partial<Record<Name, number>> = {};
const shownAt: Partial<Record<Name, number>> = {};

const look = () => {
  // Nothing is seen before the first frame, which sets the time of the shell.
  if (browser === undefined || typeof (globalThis as any).$RT !== 'number') return;
  for (const name of names) {
    const shown: Shown = see(browser, name);
    if (shown === 'fallback') waitedSince[name] ??= clock.now;
    if (shown === 'content') shownAt[name] ??= clock.now;
  }
};
const receive = () => {
  browser!.write(render.output.slice(written));
  written = render.output.length;
};

export const start = (which: Setting, kind: 'source' | 'strings') => {
  if (browser !== undefined) return;
  // Each kind runs with two of the settings, to keep the number of states down.
  if (which === (kind === 'source' ? 'page' : 'default')) return;
  setting = which;
  const {own, page, start: now} = settings[which];
  const boundary = (name: Name, ...children: Array<any>) =>
    h(
      React.Suspense,
      {fallback: h('i', {title: `${name} fallback`}), unstable_throttle: own[name]},
      h(Await, {on: waits[name]}, h('p', {title: name}, ...children)),
    );
  const sheet = h('link', {rel: 'stylesheet', href: 'sheet', precedence: 'low'});
  render = Render.start(
    h(
      'html',
      null,
      h('head'),
      h('body', null, boundary('outer', sheet, boundary('inner')), boundary('sibling')),
    ),
    {suspenseThrottle: page},
  );
  world.settle();
  render.flow();
  clock = new Clock(now, look);
  browser = new Browser('', {
    live: true,
    onScript: code => execute(code, kind === 'source'),
  });
  clear();
  if (kind === 'source') Object.assign(globalThis, {$RC, $RM, $RR, $RV, $RX});
  clock.install();
  receive();
};

/** The data of a boundary comes, and the document gets what the server writes. */
export const settle = (name: Name) => {
  if (browser === undefined || waits[name].isSettled) return;
  if (name === 'sibling' && steps > 0) return;
  waits[name].resolve();
  world.settle();
  receive();
  if (name !== 'outer') arrived[name] = clock.now;
  else if (isLoaded) arrived.outer = clock.now;
  // The server sends an inner boundary with the outer one.
  if (name === 'inner' && !waits.outer.isSettled) arrived.inner = undefined;
  if (name === 'outer' && waits.inner.isSettled) arrived.inner = clock.now;
};
export const load = () => {
  const link = browser?.document.elements.find(({attributes}) => attributes.rel === 'stylesheet');
  if (link === undefined || isLoaded) return;
  isLoaded = true;
  world.event(() => link.onload?.());
  arrived.outer = clock.now;
};
export const pass = () => {
  if (browser === undefined || steps === TIMES.length) return;
  clock.advance(TIMES[steps]);
  steps++;
};

export const nothingGoesWrong = () =>
  browser === undefined || (browser.problems.length === 0 && render.problems.length === 0);

/** A fallback that shows stays for its time, or until the page is 2.3 seconds old. */
export const waitsLongEnough = () =>
  names.every(name => {
    const since = waitedSince[name];
    const at = shownAt[name];
    if (at === undefined || since === undefined) return true;
    const end = since + settings[setting].times[name];
    return at + BATCH >= (arrived[name]! < CAP ? Math.min(end, CAP) : end);
  });

/** Content that is there and has waited for long enough shows, and doesn't wait for others. */
export const doesNotWaitLonger = () =>
  names.every(name => {
    const since = waitedSince[name];
    const from = arrived[name];
    if (shownAt[name] !== undefined || since === undefined || from === undefined) return true;
    return clock.now <= Math.max(from, since + settings[setting].times[name]);
  });
