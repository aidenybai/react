// @mutant react-client/src/ReactFlightPerformanceTrack.js :: if (supportsUserTiming && childrenEndTime >= 0 && trackIdx < 10) { => if (supportsUserTiming && trackIdx < 10) {
// @mutant react-client/src/ReactFlightPerformanceTrack.js :: if (l > 0 && l <= descMaxLength) { => if (l > 0) {
import {check} from '../../src/World.ts';
import {calls} from '../../host/dev.js';
import * as Track from '../../.source/flight-client-dev/packages/react-client/src/ReactFlightPerformanceTrack.js';

/**
 * The entries of a response in the profiler, for components, for what they wait for and
 * for requests. No entry has a negative time, which `performance.measure` throws for,
 * and what ended before the page began has none. The name has the environment if it is
 * another one than that of the client, and a description only if it is short.
 *
 * A component that failed or was aborted before one of its children had a time isn't
 * covered: its end can be negative (known: #37561).
 */
type Kind =
  | 'render'
  | 'deduped'
  | 'aborted'
  | 'errored'
  | 'await'
  | 'awaitAborted'
  | 'awaitErrored'
  | 'io'
  | 'ioErrored';
type Time = -1 | 0 | 1 | 600;
const run = (task: () => void) => task();
const descriptions = {
  none: undefined,
  short: 'short',
  url: `https://example.com/${'folder/'.repeat(6)}file?query=1`,
  long: 'long text '.repeat(6),
};
const time = (value: unknown): boolean => typeof value === 'number' && value >= 0;

export const log = (
  kind: Kind,
  start: Time,
  end: Time,
  isOtherEnvironment: boolean,
  hasTask: boolean,
  description: keyof typeof descriptions,
) => {
  if (end < start || ((kind === 'aborted' || kind === 'errored') && end < 0)) return;
  const env = isOtherEnvironment ? 'Edge' : 'Server';
  const debugTask = hasTask ? {run} : null;
  const component: any = {name: 'Page', key: 'k', props: {a: 1}, env, debugTask};
  const io: any = {name: 'fetch', start, end, env, debugTask};
  const wait: any = {awaited: io, env, debugTask};
  const value = descriptions[description];
  const [root, id] = ['Server', 'request'];
  if (kind === 'render') Track.logComponentRender(component, 1, start, end, end, root, id);
  if (kind === 'deduped') Track.logDedupedComponentRender(component, 1, start, end, root);
  if (kind === 'aborted') Track.logComponentAborted(component, 1, start, end, end, root, id);
  if (kind === 'errored') Track.logComponentErrored(component, 1, start, end, end, root, value, id);
  if (kind === 'await') Track.logComponentAwait(wait, 1, start, end, root, value, id);
  if (kind === 'awaitAborted') Track.logComponentAwaitAborted(wait, 1, start, end, root, id);
  if (kind === 'awaitErrored') Track.logComponentAwaitErrored(wait, 1, start, end, root, value, id);
  if (kind === 'io') Track.logIOInfo(io, root, value);
  if (kind === 'ioErrored') Track.logIOInfoErrored(io, root, value);
  // Taken out, so that each case starts from the same state.
  const all = calls.splice(0);
  const isWait = kind.startsWith('await');
  check(all.length === (end > 0 || (end === 0 && !isWait) ? 1 : 0), 'has one entry');
  if (all.length === 0) return;
  const [method, name, second, third] = all[0] as [string, string, any, any];
  const [from, to] = method === 'measure' ? [second.start, second.end] : [second, third];
  check(time(from) && time(to) && from <= to, 'has no negative time');
  const isIO = isWait || kind.startsWith('io');
  check(name.includes(isIO ? 'fetch' : 'Page'), 'has the name');
  check(
    name.endsWith(' [Edge]') === (isOtherEnvironment && kind !== 'deduped'),
    'has the name of another environment',
  );
  // Three characters for a space and the parentheses, and one for each ellipsis.
  if (isIO) check(name.length <= 'await '.length + 30 + 5, 'is short');
};
