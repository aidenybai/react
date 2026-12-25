// @mutant react-server/src/ReactServerStreamConfigBrowser.js :: bytesToWrite = bytesToWrite.subarray(allowableBytes); => bytesToWrite = bytesToWrite.subarray(0, allowableBytes);
// @mutant react-server/src/ReactFlightServer.js :: pingedTasks.push(task); => ;
import {
  createModel,
  follow,
  loadScript,
  manifest,
  replyArguments,
  run as runWorld,
  webpack,
} from '../../src/flight-platform.ts';
import * as Client from '../../.source/flight-client-browser/packages/react-server-dom-webpack/src/client/ReactFlightDOMClientBrowser.js';
import * as Server from '../../.source/flight-server-browser/packages/react-server-dom-webpack/src/server/ReactFlightDOMServerBrowser.js';

/**
 * A round trip through the entries of `react-server-dom-webpack` for browsers,
 * with the writer of bytes that they have: each way to render, the arguments of
 * a server function, and a call of one from the client. The client loads the
 * chunk of a module by the name that the server gave.
 */
type Way = 'stream' | 'prerender' | 'fetch' | 'reply' | 'call';
let way!: Way;

const {renderToReadableStream, prerender, decodeReply} = Server as any;
const {createFromReadableStream, createFromFetch, encodeReply} = Client as any;
const model = createModel((Server.registerClientReference as any)(() => {}, 'button', 'Button'));

const action = (Server.registerServerReference as any)(() => {}, 'actions', 'save');
/** The host sends the arguments, and gives what the function returns. */
const callServer = (id: string, args: Array<unknown>) =>
  encodeReply(args)
    .then((body: unknown) => decodeReply(body, {}))
    .then((decoded: Array<unknown>) => (id === 'actions#save' ? decoded : id));

const start = (): PromiseLike<unknown> => {
  if (way === 'reply')
    return encodeReply(replyArguments()).then((body: unknown) => decodeReply(body, {}));
  if (way === 'call') {
    const [first, ...others] = replyArguments();
    const root = createFromReadableStream(
      renderToReadableStream({save: action.bind(null, first)}, {}),
      {callServer},
    );
    // Its own `then` doesn't return a promise.
    return Promise.resolve(root).then(({save}: any) => save(...others));
  }
  if (way === 'stream') return createFromReadableStream(renderToReadableStream(model, manifest));
  return way === 'fetch'
    ? createFromFetch(Promise.resolve({body: renderToReadableStream(model, manifest)}))
    : prerender(model, manifest).then(({prelude}: any) => createFromReadableStream(prelude));
};
const result = follow(start(), way === 'reply' || way === 'call' ? 'reply' : 'model');

/** @fair */
export const run = () => runWorld();
/** @fair */
export const load = () => loadScript();

export const arrivesUnchanged = () => result.isRight();
export const loadsTheChunkOnce = () =>
  webpack.requested.length <= 1 && webpack.requested.every(file => file === 'seven.js');
/** @eventuallyAlways */
export const arrives = () => result.isSettled();
