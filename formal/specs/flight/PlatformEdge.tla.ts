// @mutant react-server/src/ReactServerStreamConfigEdge.js :: bytesToWrite = bytesToWrite.subarray(allowableBytes); => bytesToWrite = bytesToWrite.subarray(0, allowableBytes);
// @mutant react-server/src/ReactFlightServer.js :: pingedTasks.push(task); => ;
import {
  consumer,
  createModel,
  follow,
  loadScript,
  manifest,
  replyArguments,
  run as runWorld,
} from '../../src/flight-platform.ts';
import '../../host/edge.js';
import * as Client from '../../.source/flight-client-edge/packages/react-server-dom-webpack/src/client/ReactFlightDOMClientEdge.js';
import * as Server from '../../.source/flight-server-edge/packages/react-server-dom-webpack/src/server/ReactFlightDOMServerEdge.js';

/**
 * A round trip through the entries of `react-server-dom-webpack` for edge
 * runtimes, with the writer of bytes that they have: each way to render, and
 * the arguments of a server function in the other direction.
 */
type Way = 'stream' | 'prerender' | 'fetch' | 'reply' | 'replyFromIterable';
let way!: Way;

const {renderToReadableStream, prerender, decodeReply, decodeReplyFromAsyncIterable} =
  Server as any;
const {createFromReadableStream, createFromFetch, encodeReply} = Client as any;
const model = createModel((Server.registerClientReference as any)(() => {}, 'button', 'Button'));
const options = {serverConsumerManifest: consumer};

const start = (): PromiseLike<unknown> => {
  if (way === 'reply')
    return encodeReply(replyArguments()).then((body: unknown) => decodeReply(body, {}));
  if (way === 'replyFromIterable')
    return encodeReply(replyArguments()).then((body: any) => {
      const entries = [...body.entries()];
      return decodeReplyFromAsyncIterable(
        {
          [Symbol.asyncIterator]: () => ({
            next: () => Promise.resolve({done: entries.length === 0, value: entries.shift()}),
          }),
        },
        {},
      );
    });
  if (way === 'stream')
    return createFromReadableStream(renderToReadableStream(model, manifest), options);
  return way === 'fetch'
    ? createFromFetch(Promise.resolve({body: renderToReadableStream(model, manifest)}), options)
    : prerender(model, manifest).then(({prelude}: any) =>
        createFromReadableStream(prelude, options),
      );
};
const result = follow(start(), way.startsWith('reply') ? 'reply' : 'model');

/** @fair */
export const run = () => runWorld();
/** @fair */
export const load = () => loadScript();

export const arrivesUnchanged = () => result.isRight();
/** @eventuallyAlways */
export const arrives = () => result.isSettled();
