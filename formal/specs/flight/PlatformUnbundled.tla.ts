// @mutant ../formal/host/ReactFlightClientConfigBundlerNode.js :: asyncModuleCache.set(metadata.specifier, modulePromise); => ;
// @mutant ../formal/host/ReactFlightClientConfigBundlerNode.js :: name = resolvedModuleData.name; => name = metadata[NAME];
// @mutant react-server/src/ReactFlightServer.js :: pingedTasks.push(task); => ;
import {
  createModel,
  failScript,
  follow,
  loadScript,
  replyArguments,
  run as runWorld,
  send,
  webpack,
} from '../../src/flight-platform.ts';
import '../../host/bundlers.js';
import * as Client from '../../.source/flight-unbundled-client-node/packages/react-server-dom-unbundled/src/client/ReactFlightDOMClientNode.js';
import * as Server from '../../.source/flight-unbundled-server-node/packages/react-server-dom-unbundled/src/server/ReactFlightDOMServerNode.js';

/**
 * A round trip through the entries of `react-server-dom-unbundled`, whose modules load
 * with `import()`: each way to render, with a module that is found by the name of the
 * export, by an alias, or as an async module, and a server function in the arguments
 * of another. Each file is imported once. When that fails, the reason is the error of
 * whatever needs the module.
 */
type Way = 'pipe' | 'stream' | 'prerender' | 'prerenderToNodeStream' | 'fetch' | 'action';
let way!: Way;
type Module = 'name' | 'alias' | 'async';
let module!: Module;

const {decodeReply, registerClientReference} = Server as any;
const {createServerReference, encodeReply} = Client as any;
// Node gives an async module as the default export.
Object.assign(webpack.modules, {
  alias: {b: 'the button'},
  async: {default: {Button: 'the button'}},
});
const chunks = ['7', 'seven.js'];
const manifest = {button: {id: 'client', chunks, name: '*', async: module === 'async'}};
const specifier = `/app/${module === 'name' ? 'client' : module}.js`;
const found: Record<string, {specifier: string; name: string}> =
  module === 'alias' ? {Button: {specifier, name: 'b'}} : {'*': {specifier, name: '*'}};
const consumer = {
  moduleMap: {client: found},
  serverModuleMap: null,
  moduleLoading: {prefix: '/static/'},
};

const start = (): PromiseLike<unknown> => {
  if (way === 'action') {
    // The module is imported once for both.
    const give = createServerReference('/app/client.js#give', () => {});
    const other = createServerReference('/app/client.js#Button', () => {});
    return encodeReply([give, other])
      .then((body: unknown) => decodeReply(body, {}))
      .then(([give, button]: Array<any>) => (button === 'the button' ? give() : button));
  }
  return send(way, createModel(registerClientReference(() => {}, 'button', 'Button')), {
    Server,
    Client,
    server: [manifest],
    nodeClient: [consumer],
    webClient: [{serverConsumerManifest: consumer}],
  });
};
const result = follow(start(), way === 'action' ? 'reply' : 'model');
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

export const arrivesUnchanged = () => hasFailed || result.isRight();
export const givesTheReason = () => {
  if (!hasFailed || !result.isSettled()) return true;
  const {state, value}: any = result.seen;
  const reason = state === 'value' ? value.button?.value : value;
  return reason?.message === 'offline';
};
export const importsOnce = () =>
  webpack.requested.length <= 1 &&
  webpack.requested.every(file => file === (way === 'action' ? '/app/client.js' : specifier));
/** @eventuallyAlways */
export const arrives = () => result.isSettled();
