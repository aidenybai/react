// @mutant react-server-dom-parcel/src/client/ReactFlightClientConfigBundlerParcel.js :: if (metadata[BUNDLES].length === 0) { => if (metadata[BUNDLES].length > 0) {
// @mutant react-server/src/ReactFlightServer.js :: pingedTasks.push(task); => ;
import {
  createModel,
  follow,
  loadScript,
  replyArguments,
  run as runWorld,
  send,
  webpack,
} from '../../src/flight-platform.ts';
import '../../host/bundlers.js';
import * as Client from '../../.source/flight-parcel-client-node/packages/react-server-dom-parcel/src/client/ReactFlightDOMClientNode.js';
import * as Server from '../../.source/flight-parcel-server-node/packages/react-server-dom-parcel/src/server/ReactFlightDOMServerNode.js';

/**
 * A round trip through the entries of `react-server-dom-parcel` for Node: each way to
 * render, the arguments of a server function, and a server
 * function whose bundle has to be loaded.
 */
type Kind =
  | 'pipe'
  | 'stream'
  | 'prerender'
  | 'prerenderToNodeStream'
  | 'fetch'
  | 'reply'
  | 'action';
let way!: Kind;

const {createClientReference, decodeReply, loadServerAction, registerServerActions} = Server as any;
const {encodeReply} = Client as any;
const model = createModel(createClientReference('client', 'Button', ['seven.js']));

const start = (): PromiseLike<unknown> => {
  if (way === 'reply')
    return encodeReply(replyArguments()).then((body: unknown) => decodeReply(body));
  if (way === 'action') {
    // The module of a server function has a bundle to load, too.
    registerServerActions({client: ['seven.js']});
    return loadServerAction('client#give').then((give: () => unknown) => give());
  }
  return send(way, model, {Server, Client});
};
const isReply =
  way !== 'stream' &&
  way !== 'prerender' &&
  way !== 'fetch' &&
  way !== 'pipe' &&
  way !== 'prerenderToNodeStream';
const result = follow(start(), isReply ? 'reply' : 'model');

/** @fair */
export const run = () => runWorld();
/** @fair */
export const load = () => loadScript();

export const arrivesUnchanged = () => result.isRight();
export const loadsTheBundleOnce = () =>
  webpack.requested.length <= 1 && webpack.requested.every(file => file === 'seven.js');
/** @eventuallyAlways */
export const arrives = () => result.isSettled();
