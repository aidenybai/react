// @mutant react-server-dom-turbopack/src/client/ReactFlightClientConfigBundlerTurbopackServer.js :: return __turbopack_load_by_url__(filename); => return Promise.resolve();
// @mutant react-server-dom-turbopack/src/client/ReactFlightClientConfigBundlerTurbopackBrowser.js :: return __turbopack_load_by_url__(filename); => return Promise.resolve();
// @mutant react-server/src/ReactFlightServer.js :: pingedTasks.push(task); => ;
import {
  consumer,
  createModel,
  follow,
  loadScript,
  Pipe,
  run as runWorld,
  send,
  webpack,
} from '../../src/flight-platform.ts';
import '../../host/bundlers.js';
import * as Browser from '../../.source/flight-turbopack-client-browser/packages/react-server-dom-turbopack/src/client/ReactFlightDOMClientBrowser.js';
import * as Client from '../../.source/flight-turbopack-client-node/packages/react-server-dom-turbopack/src/client/ReactFlightDOMClientNode.js';
import * as Server from '../../.source/flight-turbopack-server-node/packages/react-server-dom-turbopack/src/server/ReactFlightDOMServerNode.js';

/**
 * A round trip through the entries of `react-server-dom-turbopack`: from the
 * server on Node to its client on Node, by the bytes or by a tee, and to the one
 * in a browser. The chunk of a module is loaded by its address.
 */
type Kind = 'pipe' | 'prerenderToNodeStream' | 'tee' | 'browser';
let way!: Kind;

const manifest = {button: {id: 'client', chunks: ['seven.js'], name: '*'}};
const serverConsumer = {
  ...consumer,
  moduleMap: {client: {'*': {id: 'client', chunks: ['seven.js'], name: '*'}}},
};
const model = createModel((Server.registerClientReference as any)(() => {}, 'button', 'Button'));

const start = (): PromiseLike<unknown> => {
  if (way === 'browser')
    return send('stream', model, {Server, Client: Browser, server: [manifest]});
  if (way === 'tee') {
    const tee = (Client.createTee as any)(serverConsumer);
    (Server.renderToPipeableStream as any)(model, manifest, {tee}).pipe(new Pipe());
    return (Client.createFromTee as any)(tee);
  }
  return send(way, model, {Server, Client, server: [manifest], nodeClient: [serverConsumer]});
};
const result = follow(start());

/** @fair */
export const run = () => runWorld();
/** @fair */
export const load = () => loadScript();

export const arrivesUnchanged = () => result.isRight();
export const loadsTheChunkOnce = () =>
  webpack.requested.length <= 1 && webpack.requested.every(file => file === 'seven.js');
/** @eventuallyAlways */
export const arrives = () => result.isSettled();
