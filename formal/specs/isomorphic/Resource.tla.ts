// @mutant react-cache/src/ReactCacheOld.js :: entriesForResource.set(key, newEntry); => if (key === 'a') entriesForResource.set(key, newEntry);
// @mutant react-cache/src/ReactCacheOld.js :: rejectedResult.status = Rejected; => rejectedResult.status = Resolved;
// @mutant react-cache/src/ReactCacheOld.js :: resolvedResult.value = value; => ;
import {check} from '../../src/World.ts';
import {unstable_createResource} from '../../.source/isomorphic-dev/packages/react-cache/src/ReactCacheOld.js';
import InternalsClient from '../../.source/isomorphic-dev/packages/react/src/ReactSharedInternalsClient.js';

type Key = 'a' | 'b';
type Outcome = 'value' | 'error';

const Internals = InternalsClient as any;
const makeState = () => ({
  thenable: null as any,
  outcome: 'pending' as 'pending' | Outcome,
  settle: {value: (_value: unknown) => {}, error: (_error: unknown) => {}},
  loads: 0,
});
/** Two resources with the same keys. */
const states = [
  {a: makeState(), b: makeState()},
  {a: makeState(), b: makeState()},
];
/** The second resource has one key only, for a smaller model. */
const isUsed = (index: 0 | 1, key: Key) => index === 0 || key === 'a';
const resources = states.map((state, index) =>
  (unstable_createResource as any)(
    ({key}: {key: Key}) => {
      const entry = state[key];
      entry.loads++;
      entry.thenable = {
        then(value: () => void, error: () => void) {
          entry.settle = {value, error};
        },
      };
      return entry.thenable;
    },
    ({key}: {key: Key}) => key,
  ),
);

const render = <A>(run: () => A): A => {
  Internals.H = {readContext: () => null};
  try {
    return run();
  } finally {
    Internals.H = null;
  }
};

/** A component that reads suspends with the same promise until it settles. */
export const read = (index: 0 | 1, key: Key) => {
  if (!isUsed(index, key)) return;
  const entry = states[index][key];
  let result: unknown;
  try {
    result = {value: render(() => resources[index].read({key}))};
  } catch (thrown) {
    result = {thrown};
  }
  const {value, thrown}: any = result;
  if (entry.outcome === 'pending') check(thrown === entry.thenable, 'It suspends');
  else if (entry.outcome === 'value') check(value === `value ${key}${index}`, 'The value');
  else check(thrown === `error ${key}${index}`, 'The error');
};

export const preload = (index: 0 | 1, key: Key) => {
  if (!isUsed(index, key)) return;
  render(() => resources[index].preload({key}));
};

/** A thenable that isn't a promise may call both callbacks. The first call counts. */
export const settle = (index: 0 | 1, key: Key, outcome: Outcome) => {
  const entry = states[index][key];
  if (entry.thenable === null) return;
  entry.settle[outcome](`${outcome} ${key}${index}`);
  if (entry.outcome === 'pending') entry.outcome = outcome;
};

export const loadsOnce = () => states.every(({a, b}) => a.loads <= 1 && b.loads <= 1);

export const readsInRenderOnly = (method: 'read' | 'preload') => {
  let message = '';
  try {
    resources[0][method]({key: 'a'});
  } catch (error: any) {
    message = error.message;
  }
  check(message.includes("may only be called from within a component's render"), message);
};
