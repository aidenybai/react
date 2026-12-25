// @mutant react-server-dom-esm/src/server/ReactFlightServerConfigESMBundler.js :: const modulePath = fullURL.slice(baseURL.length); => const modulePath = fullURL;
// @mutant ../formal/host/ReactFlightClientConfigBundlerESM.js :: asyncModuleCache.set(metadata.specifier, modulePromise); => ;
// @mutant react-server/src/ReactFlightServer.js :: pingedTasks.push(task); => ;
import {
  createModel,
  follow,
  loadScript,
  replyArguments,
  run as runWorld,
  send,
  toWeb,
  webpack,
} from '../../src/flight-platform.ts';
import '../../host/bundlers.js';
import * as Browser from '../../.source/flight-esm-client-browser/packages/react-server-dom-esm/src/client/ReactFlightDOMClientBrowser.js';
import * as Client from '../../.source/flight-esm-client-node/packages/react-server-dom-esm/src/client/ReactFlightDOMClientNode.js';
import * as Server from '../../.source/flight-esm-server-node/packages/react-server-dom-esm/src/server/ReactFlightDOMServerNode.js';

/**
 * A round trip through the entries of `react-server-dom-esm`: from the server on
 * Node to its client on Node, and to the one in a browser, the arguments of a
 * server function, and a call of one. A module is imported from the address that
 * the client has for the folder that the server hosts.
 */
type Kind = 'pipe' | 'prerenderToNodeStream' | 'browser' | 'browserFetch' | 'reply' | 'call';
let way!: Kind;

const {decodeReply, registerClientReference, registerServerReference, renderToPipeableStream} =
  Server as any;
const {createFromFetch, createFromReadableStream, encodeReply} = Browser as any;
const button = registerClientReference(() => {}, 'file:///app/client.js', 'Button');
const model = createModel(button);

const save = registerServerReference(() => {}, 'file:///app/actions.js', 'save');
/** The host sends the arguments, and gives what the function returns. */
const callServer = (id: string, args: Array<unknown>) =>
  encodeReply(args)
    .then((body: unknown) => decodeReply(body, 'file:///app/'))
    .then((decoded: Array<unknown>) => (id === 'file:///app/actions.js#save' ? decoded : id));

const pipeTo = (value: unknown) =>
  toWeb(destination => renderToPipeableStream(value, 'file:///app/').pipe(destination));
const options = {callServer, moduleBaseURL: '/static/'};

const start = (): PromiseLike<unknown> => {
  if (way === 'reply')
    return encodeReply(replyArguments()).then((body: unknown) => decodeReply(body, 'file:///app/'));
  if (way === 'browser') return createFromReadableStream(pipeTo(model), options);
  if (way === 'browserFetch')
    return createFromFetch(Promise.resolve({body: pipeTo(model)}), options);
  if (way === 'call') {
    const [first, ...others] = replyArguments();
    const root = createFromReadableStream(pipeTo({save: save.bind(null, first)}), options);
    return Promise.resolve(root).then(({save}: any) => save(...others));
  }
  return send(way, model, {
    Server,
    Client,
    server: ['file:///app/'],
    nodeClient: ['/modules/', '/static/'],
  });
};
const result = follow(start(), way === 'reply' || way === 'call' ? 'reply' : 'model');

/** @fair */
export const run = () => runWorld();
/** @fair */
export const load = () => loadScript();

export const arrivesUnchanged = () => result.isRight();
const address = way === 'browser' || way === 'browserFetch' ? '/static/' : '/modules/';
export const importsTheModuleOnce = () =>
  webpack.requested.length <= 1 && webpack.requested.every(file => file === `${address}client.js`);
/** @eventuallyAlways */
export const arrives = () => result.isSettled();
