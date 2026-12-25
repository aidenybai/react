// @mutant react/src/ReactTaint.js :: existingEntry.count++; => existingEntry.count = 1;
// @mutant react/src/ReactTaint.js :: requestQueue.push(entryValue); => if (entry.count === 1) requestQueue.push(entryValue);
// @mutant shared/binaryToComparableString.js :: new Uint8Array(view.buffer, view.byteOffset, view.byteLength), => new Uint8Array(view.buffer),
import {garbage} from './Garbage.ts';
import {taintUniqueValue} from '../../.source/isomorphic-experimental/packages/react/src/ReactTaint.js';
import Internals from '../../.source/isomorphic-experimental/packages/react/src/ReactSharedInternalsServer.js';
import binaryToComparableString from '../../.source/isomorphic-experimental/packages/shared/binaryToComparableString.js';

type Value = 'text' | 'bytes';
type RequestName = 'first' | 'second';

const limit = 3;
const {TaintRegistryValues, TaintRegistryPendingRequests} = Internals as any;
const memory = new Uint8Array([9, 1, 2, 9]);
/** Another view of the same bytes: the registry compares what a view has. */
const values = {text: 'secret', bytes: new Uint8Array(memory.buffer, 1, 2)};
const keys = {text: 'secret', bytes: binaryToComparableString(new Uint8Array([1, 2]))};

const taints: Array<{value: Value; lifetime: object; isDead: boolean}> = [];
const requests: Record<RequestName, {queue: Array<string>; state: 'new' | 'open' | 'ended'}> = {
  first: {queue: [], state: 'new'},
  second: {queue: [], state: 'new'},
};
/** The owners that died while a request was open, with that request. */
let heirs: Array<[Value, number, RequestName]> = [];

export const taint = (value: Value) => {
  if (taints.length === limit) return;
  const lifetime = {};
  taints.push({value, lifetime, isDead: false});
  taintUniqueValue('message', lifetime, values[value] as any);
};

export const die = (index: 0 | 1 | 2) => {
  const item = taints[index];
  if (item === undefined || item.isDead) return;
  item.isDead = true;
  for (const name of ['first', 'second'] as const) {
    if (requests[name].state === 'open') heirs.push([item.value, index + 1, name]);
  }
  garbage.collect(item.lifetime);
};

/** As `RequestInstance` of `ReactFlightServer.js` does. */
export const start = (name: RequestName) => {
  const request = requests[name];
  if (request.state !== 'new') return;
  request.state = 'open';
  TaintRegistryPendingRequests.add(request.queue);
};

/** As `cleanupTaintQueue` of `ReactFlightServer.js` does. */
export const end = (name: RequestName) => {
  const request = requests[name];
  if (request.state !== 'open') return;
  request.state = 'ended';
  heirs = heirs.filter(([, , heir]) => heir !== name);
  TaintRegistryPendingRequests.delete(request.queue);
  for (const key of request.queue) {
    const entry = TaintRegistryValues.get(key);
    if (entry === undefined) continue;
    if (entry.count === 1) TaintRegistryValues.delete(key);
    else entry.count--;
  }
  request.queue.length = 0;
};

const inState = (state: 'open' | 'ended') =>
  new Set((['first', 'second'] as const).filter(name => requests[name].state === state));

const count = (value: Value): number => TaintRegistryValues.get(keys[value])?.count ?? 0;

export const endsEmpty = () =>
  taints.some(item => !item.isDead) || heirs.length > 0 || TaintRegistryValues.size === 0;

/** @refines ./Taint.tla */
export const refinesTaint = () => ({
  made: new Set(taints.map((_, index) => index + 1)),
  uses: new Set([
    ...taints.flatMap(({value, isDead}, index) =>
      isDead ? [] : [[value, index + 1, 'nobody'] as [string, number, string]],
    ),
    ...heirs,
  ]),
  open: inState('open'),
  ended: inState('ended'),
  count: {text: count('text'), bytes: count('bytes')},
});
