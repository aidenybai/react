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
import * as Client from '../../.source/flight-parcel-client-browser/packages/react-server-dom-parcel/src/client/ReactFlightDOMClientBrowser.js';
import * as Server from '../../.source/flight-parcel-server-browser/packages/react-server-dom-parcel/src/server/ReactFlightDOMServerBrowser.js';

/**
 * A round trip through the entries of `react-server-dom-parcel` for browsers: each way to
 * render, the arguments of a server function, a call of one from the client, and a server
 * function whose bundle has to be loaded.
 */
type Kind = 'stream' | 'prerender' | 'fetch' | 'reply' | 'call' | 'action';
let way!: Kind;

const {createClientReference, decodeReply, loadServerAction, registerServerActions} = Server as any;
const {encodeReply} = Client as any;
const model = createModel(createClientReference('client', 'Button', ['seven.js']));

const save = (Server.registerServerReference as any)(() => {}, 'actions', 'save');
/** The host sends the arguments, and gives what the function returns. */
(Client.setServerCallback as any)((id: string, args: Array<unknown>) =>
  encodeReply(args)
    .then((body: unknown) => decodeReply(body))
    .then((decoded: Array<unknown>) => (id === 'actions#save' ? decoded : id)),
);

const start = (): PromiseLike<unknown> => {
  if (way === 'reply')
    return encodeReply(replyArguments()).then((body: unknown) => decodeReply(body));
  if (way === 'call') {
    const [first, ...others] = replyArguments();
    const root = send('stream', {save: save.bind(null, first)}, {Server, Client});
    return Promise.resolve(root).then(({save}: any) => save(...others));
  }
  if (way === 'action') {
    // The module of a server function has a bundle to load, too.
    registerServerActions({client: ['seven.js']});
    return loadServerAction('client#give').then((give: () => unknown) => give());
  }
  return send(way, model, {Server, Client});
};
const isReply = way !== 'stream' && way !== 'prerender' && way !== 'fetch';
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
