// @mutant react-server-dom-webpack/src/client/ReactFlightClientConfigBundlerWebpack.js :: } else if (entry !== null) { => } else if (false) {
import {world} from '../../src/World.ts';
import * as Turbopack from '../../.source/flight-bundlers/packages/react-server-dom-turbopack/src/client/ReactFlightClientConfigBundlerTurbopack.js';
import * as Webpack from '../../.source/flight-client/packages/react-server-dom-webpack/src/client/ReactFlightClientConfigBundlerWebpack.js';

/**
 * Three client modules that share chunks, with webpack and with Turbopack, in
 * every order of the preloads and of the chunks that load or fail.
 */
type Id = 1 | 2 | 3;
type Part = 1 | 2 | 3;
type Load = 'none' | 'waiting' | 'ready' | 'failed' | 'twice';

const ids: Array<Id> = [1, 2, 3];
const parts: Array<Part> = [1, 2, 3];
const needs: Record<Id, Array<Part>> = {1: [1, 2], 2: [2, 3], 3: []};

let chunks: Record<Part, 'new' | 'loading' | 'loaded' | 'failed'> = {1: 'new', 2: 'new', 3: 'new'};
/** How often webpack was asked for a chunk. Turbopack has a cache of its own. */
let requests: Record<Part, number> = {1: 0, 2: 0, 3: 0};
const loading: Partial<
  Record<Part, {promise: Promise<void>; resolve: () => void; reject: (error: Error) => void}>
> = {};
const request = (part: Part): Promise<void> => {
  let entry = loading[part];
  if (entry === undefined) {
    let resolve = () => {};
    let reject: (error: Error) => void = () => {};
    const promise = new Promise<void>((onLoad, onError) => {
      resolve = onLoad;
      reject = onError;
    });
    entry = loading[part] = {promise, resolve, reject};
    chunks[part] = 'loading';
  }
  return entry.promise;
};
Object.assign(globalThis, {
  __webpack_chunk_load__: (part: Part) => {
    requests[part]++;
    return request(part);
  },
  __turbopack_load_by_url__: request,
  __webpack_require__: (id: Id) => ({value: `module ${id}`}),
  __turbopack_require__: (id: Id) => ({value: `module ${id}`}),
});

const bundlers = {
  webpack: {
    config: Webpack as any,
    reference: (id: Id) => [id, needs[id].flatMap(part => [part, `${part}.js`]), 'value'],
  },
  turbopack: {config: Turbopack as any, reference: (id: Id) => [id, needs[id], 'value']},
};
type Name = keyof typeof bundlers;
const names: Array<Name> = ['webpack', 'turbopack'];
let loads: Record<Name, Record<Id, Load>> = {
  webpack: {1: 'none', 2: 'none', 3: 'none'},
  turbopack: {1: 'none', 2: 'none', 3: 'none'},
};

export const preload = (id: Id) => {
  if (loads.webpack[id] !== 'none') return;
  for (const name of names) {
    const {config, reference} = bundlers[name];
    const promise = config.preloadModule(reference(id));
    const settle = (load: Load) => {
      loads[name][id] = loads[name][id] === 'waiting' ? load : 'twice';
    };
    loads[name][id] = promise === null ? 'ready' : 'waiting';
    if (promise !== null)
      promise.then(
        () => settle('ready'),
        () => settle('failed'),
      );
  }
};

export const arrive = (part: Part, outcome: 'loaded' | 'failed') => {
  if (chunks[part] !== 'loading') return;
  chunks[part] = outcome;
  if (outcome === 'loaded') loading[part]?.resolve();
  else loading[part]?.reject(new Error('offline'));
};

export const asksOnce = () => parts.every(part => requests[part] <= 1);
export const bundlersAgree = () => ids.every(id => loads.webpack[id] === loads.turbopack[id]);
export const readyModulesWork = () =>
  names.every(name =>
    ids.every(
      id =>
        loads[name][id] !== 'ready' ||
        bundlers[name].config.requireModule(bundlers[name].reference(id)) === `module ${id}`,
    ),
  );
export const isIdle = () => world.idle;

/** @refines ./ModuleLoad.tla */
export const refinesModuleLoad = () => ({
  needs: new Map(ids.map(id => [id, new Set(needs[id])])),
  chunk: new Map(parts.map(part => [part, chunks[part]])),
  load: new Map(ids.map(id => [id, loads.webpack[id]])),
});
