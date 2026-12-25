// @mutant react-server-dom-webpack/src/client/ReactFlightDOMClientNode.js :: processBinaryChunk(response, streamState, chunk); => processStringChunk(response, streamState, String(chunk));
// @mutant react-server/src/ReactFlightServer.js :: pingedTasks.push(task); => ;
import {
  consumer,
  createModel,
  follow,
  loadScript,
  manifest,
  run as runWorld,
  send,
  type Way,
} from '../../src/flight-platform.ts';
import * as Client from '../../.source/flight-client/packages/react-server-dom-webpack/src/client/ReactFlightDOMClientNode.js';
import * as Server from '../../.source/flight-server-node/packages/react-server-dom-webpack/src/server/ReactFlightDOMServerNode.js';

/**
 * A round trip through the entries of `react-server-dom-webpack` for Node, with
 * the writer of bytes that they have: each way to render, into the client that
 * reads a stream of Node or of the web. The client gets the model, with a module
 * whose chunk loads at any time.
 */
let way!: Way;

const model = createModel((Server.registerClientReference as any)(() => {}, 'button', 'Button'));
const result = follow(
  send(way, model, {
    Server,
    Client,
    server: [manifest],
    nodeClient: [consumer],
    webClient: [{serverConsumerManifest: consumer}],
  }),
);

/** @fair */
export const run = () => runWorld();
/** @fair */
export const load = () => loadScript();

export const arrivesUnchanged = () => result.isRight();
/** @eventuallyAlways */
export const arrives = () => result.isSettled();
