// @mutant react-devtools-shared/src/devtools/views/ErrorBoundary/cache.js :: if (didTimeout) { => if (false) {
// @mutant react-devtools-shared/src/devtools/views/ErrorBoundary/cache.js :: map.set(errorMessage, record); => void 0;
// @mutant react-devtools-shared/src/devtools/views/ErrorBoundary/githubAPI.js :: if (data.items.length > 0) { => if (data.items.length > 1) {
import {createRoot, flushSync, React, world} from '../../src/devtools-react.ts';
import '../../src/devtools-globals.ts';
import {findGitHubIssue} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/ErrorBoundary/cache.js';

/** Two errors that differ in the id of an element, and another one. */
type Failure = 'first' | 'first again' | 'second';
type Answer = 'issue' | 'none' | 'offline';

const messages: Record<Failure, string> = {
  first: 'Cannot add node "12"',
  'first again': 'Cannot add node "7"',
  second: 'Unexpected end',
};
const getKind = (failure: Failure) => (failure === 'second' ? 'second' : 'first');

/** The searches that wait for GitHub, by what is in their address, and those that it answered in time. */
let searches: ReadonlyArray<{
  readonly kind: 'first' | 'second';
  readonly found: (response: unknown) => void;
  readonly failed: (error: unknown) => void;
}> = [];
const asked = {first: 0, second: 0};
const answers: {first: Answer | 'late' | null; second: Answer | 'late' | null} = {
  first: null,
  second: null,
};
(globalThis as any).fetch = (address: string) => {
  const kind = address.includes('Unexpected%20end') ? 'second' : 'first';
  asked[kind]++;
  return {
    then: (found: (response: unknown) => void, failed: (error: unknown) => void) => {
      searches = [...searches, {kind, found, failed}];
    },
  };
};

const cache = new Map();
let failure: Failure | null = null;
const Link = () => {
  const issue = failure === null ? null : (findGitHubIssue as any)(cache, messages[failure]);
  return React.createElement('p', {value: issue?.url ?? 'report'});
};
const root = createRoot();
const settle = async () => {
  for (let job = 0; job < 6; job++) await null;
  // React holds back what comes shortly after a fallback.
  world.advance(300);
  world.settle();
};
const render = async () => {
  flushSync(() =>
    root.render(
      React.createElement(
        React.Suspense,
        {fallback: React.createElement('p', {value: 'searches'})},
        React.createElement(Link),
      ),
    ),
  );
  await settle();
};
const getShown = () => root.container.children.find((child: any) => !child.hidden)?.value;

/** React numbers its tasks, so without a bound the states never end. */
const limit = 3;
let steps = 0;
const canStep = () => steps < limit && ++steps > 0;

/**
 * DevTools fails. Not after an issue was found and its time is over, because DevTools then
 * forgets it: see repros/bugs/devtools-github-issue.ts.
 */
export const fail = async (next: Failure) => {
  const kind = getKind(next);
  if (answers[kind] === 'issue' && !world.timers.some(({at}) => at === ends[kind])) return;
  // The errors are alike, so the first one is always the same.
  if (next === 'first again' && failure !== 'first') return;
  if (next === failure || (failure === null && next !== 'first') || !canStep()) return;
  failure = next;
  await render();
  ends[kind] ??= world.now + 2700;
};
/** When the time of each search is over. A render takes 300 of the 3000 milliseconds. */
const ends: {first: number | null; second: number | null} = {first: null, second: null};

export const answer = async (result: Answer) => {
  const [search, ...rest] = searches;
  if (search === undefined || (search.kind === 'second' && result === 'offline')) return;
  searches = rest;
  answers[search.kind] ??= result;
  if (result === 'offline') search.failed('offline');
  else
    search.found({
      json: () =>
        Promise.resolve({
          items: result === 'issue' ? [{title: search.kind, html_url: search.kind}] : [],
        }),
    });
  await settle();
};
/** Three seconds are over for the oldest search. */
export const giveUp = async () => {
  if (world.timers.length === 0) return;
  const at = Math.min(...world.timers.map(timer => timer.at));
  world.runTimer();
  for (const kind of ['first', 'second'] as const) if (ends[kind] === at) answers[kind] ??= 'late';
  await settle();
};

/** Errors that differ in an id only are the same one. */
export const asksOnce = () => asked.first <= 1 && asked.second <= 1;

export const showsAnswer = () => {
  if (failure === null) return true;
  const kind = getKind(failure);
  const known = answers[kind];
  return getShown() === (known === null ? 'searches' : known === 'issue' ? kind : 'report');
};

/** What still searches has a timer that ends it. */
export const endsSometime = () => getShown() !== 'searches' || world.timers.length > 0;

export const neverThrows = () => root.errors.length === 0;
