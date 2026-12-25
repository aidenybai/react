// @mutant react-client/src/ReactFlightClient.js :: metaData.$$reference = reference; => ;
// @mutant react-server/src/ReactFlightReplyServer.js :: if (typeof value !== 'object' || value === null) { => if (false) {
// @mutant react-client/src/ReactFlightReplyClient.js :: {id: objectReferenceId}, => {id: 'state#other'},
// @mutant react-server/src/ReactFlightReplyServer.js :: wakeChunk(response, resolveListeners, value, initializedChunk); => ;
import {failScript, loadScript, run as runWorld} from '../../src/flight-platform.ts';
import {Reader} from '../../src/flight-reader.ts';
import '../../host/noFinalizationRegistry.js';
import {webpack} from '../../host/webpack.js';
import '../../host/bundlers.js';
import * as Client from '../../.source/flight-turbopack-client-node/packages/react-server-dom-turbopack/src/client/ReactFlightDOMClientNode.js';
import * as Server from '../../.source/flight-turbopack-server-node/packages/react-server-dom-turbopack/src/server/ReactFlightDOMServerNode.js';

/**
 * An object of the server that is registered as a reference goes to the client and
 * back, with the experimental flags. The client gets one opaque handle, however often
 * the object occurs: it can't read or change it, and it isn't a thenable. The server
 * gets the very object back, also when its module still has to load, and refuses an
 * export that isn't an object, and one whose module doesn't load.
 */
type Export = 'object' | 'array' | 'thenable' | 'function' | 'null' | 'text';
let kind!: Export;
/** The client passes the handle as the whole value, or twice within one. */
let isRoot!: boolean;

const {decodeReply, registerServerObjectReference} = Server as any;
const {createFromReadableStream, encodeReply} = Client as any;

const objects = {
  object: {secret: 1},
  array: ['secret'],
  thenable: {then: () => {}},
  function: () => {},
  null: null,
  text: 'text',
};
const isAccepted = kind === 'object' || kind === 'array' || kind === 'thenable';
const exported: unknown = objects[kind];
/** The client can only have a reference to an object. The module can have changed since. */
const registered = registerServerObjectReference(
  isAccepted ? exported : {},
  'state',
  'value',
) as object;
webpack.modules.state = {value: exported, other: {}};
const manifest = {state: {id: 'state', chunks: ['/state.js'], name: '*'}};

const refusals: Array<string> = [];
const refuses = (action: () => unknown): void => {
  try {
    action();
  } catch (error: any) {
    refusals.push(error.message);
  }
};
let handles: Array<any> = [];
const rendered = (Server as any).renderToReadableStream([registered, {again: registered}], {});
/** What the server gets, without what a reader makes of it. */
let result: null | {value?: unknown; again?: unknown; error?: any} = null;
const response = createFromReadableStream(rendered, {
  serverConsumerManifest: {moduleMap: null, serverModuleMap: null, moduleLoading: null},
});
Promise.resolve(response)
  .then(([first, {again}]: [any, any]) => {
    handles = [first, again];
    refuses(() => first.secret);
    refuses(() => (first.secret = 2));
    return encodeReply(isRoot ? first : [first, {again}]);
  })
  .then(
    (body: unknown) =>
      new Promise((resolve, reject) => {
        // A thenable can't be the value of a promise.
        const give = (value: any): void =>
          resolve(isRoot ? {value} : {value: value[0], again: value[1].again});
        decodeReply(body, manifest).then(give, reject);
      }),
  )
  .then(
    (value: any) => void (result = value),
    (error: unknown) => void (result = {error}),
  );
let hasFailed = false;

/** @fair */
export const run = () => runWorld();
/** @fair */
export const load = () => loadScript();
export const fails = () => {
  if (webpack.failing.length === 0) return;
  hasFailed = true;
  failScript();
};

export const givesOneOpaqueHandle = () =>
  handles.length === 0 ||
  (handles[0] === handles[1] &&
    handles[0] !== registered &&
    handles[0].then === undefined &&
    refusals.length === 2 &&
    refusals[0].startsWith('Cannot access secret on the client.') &&
    refusals[1].startsWith('Cannot assign to a Server Reference'));
export const givesTheObjectBack = (): boolean =>
  result === null ||
  (hasFailed
    ? result.error?.message === 'offline'
    : isAccepted
    ? result.value === exported && (isRoot || result.again === exported)
    : String(result.error?.message).startsWith('Expected a Server Reference to an object'));
/** @eventuallyAlways */
export const arrives = () => result !== null;
