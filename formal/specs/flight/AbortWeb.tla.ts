// @mutant react-server/src/ReactFlightServer.js :: emitErrorChunk(request, errorId, digest, error, false, null); => ;
// @mutant react-server/src/ReactFlightServer.js :: {signal: request.cacheController.signal}, => {signal: new AbortController().signal},
// @mutant react-client/src/ReactFlightReplyClient.js :: {signal: replyLifetimeController.signal}, => {signal: new AbortController().signal},
import {AbortCheck, type AbortWay} from '../../src/flight-abort.ts';
import {consumer, manifest} from '../../src/flight-platform.ts';
import '../../host/edge.js';
import * as BrowserClient from '../../.source/flight-client-browser/packages/react-server-dom-webpack/src/client/ReactFlightDOMClientBrowser.js';
import * as BrowserServer from '../../.source/flight-server-browser/packages/react-server-dom-webpack/src/server/ReactFlightDOMServerBrowser.js';
import * as EdgeClient from '../../.source/flight-client-edge/packages/react-server-dom-webpack/src/client/ReactFlightDOMClientEdge.js';
import * as EdgeServer from '../../.source/flight-server-edge/packages/react-server-dom-webpack/src/server/ReactFlightDOMServerEdge.js';

/**
 * What `Abort.tla.ts` checks, through the entries of `react-server-dom-webpack` for
 * edge runtimes and for browsers.
 */
type Host = 'edge' | 'browser';
let host!: Host;
let way!: Exclude<AbortWay, 'pipe' | 'prerenderToNodeStream'>;
let isEarly!: boolean;

const hosts: Record<Host, {Client: any; Server: any}> = {
  edge: {Client: EdgeClient, Server: EdgeServer},
  browser: {Client: BrowserClient, Server: BrowserServer},
};
const check = new AbortCheck(
  {
    ...hosts[host],
    server: [manifest],
    webClient: [{serverConsumerManifest: consumer}],
    reply: [{}],
  },
  way,
  isEarly,
);

export const settles = (outcome: 'value' | 'error') => check.settles(outcome);
export const aborts = () => check.aborts();
/** @fair */
export const run = () => check.run();

export const reportsTheReasonOnce = () => check.reportsTheReasonOnce();
export const givesWhatWasThere = () => check.givesWhatWasThere();
export const keepsNoListener = () => check.keepsNoListener();
const isDone = () => check.isDone();
/** @leadsTo isDone */
export const hasNothingToWaitFor = () => check.canEnd();
